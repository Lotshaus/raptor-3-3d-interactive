import { BufferAttribute, BufferGeometry } from 'three'
import type { TubePoint } from './layout'

/**
 * The cast bodies are modelled as a signed distance field with smooth unions, then meshed with
 * surface nets. That is what gives real fillets where ducts and housings flow into each other.
 */
export type Dist = (x: number, y: number, z: number) => number

export interface Prim {
  d: Dist
  /** Bounding sphere, used to skip far primitives */
  c: [number, number, number]
  R: number
  /** Blend radius */
  k: number
  /** Cheaper equivalent that is valid within `reach` of a point (used per meshing block) */
  local?: (x: number, y: number, z: number, reach: number) => Dist
}

/** Bodies farther than this from a block cannot influence the surface inside it */
export const BLEND_REACH = 0.08

/** A field that can be narrowed to the bodies around a block */
export interface Field {
  d: Dist
  local: (x: number, y: number, z: number, reach: number) => Dist
}

export function roundCyl(cx: number, cz: number, y0: number, y1: number, r: number, round: number, k = 0.05): Prim {
  const cy = (y0 + y1) / 2
  const h = (y1 - y0) / 2 - round
  const rr = r - round
  return {
    d: (x, y, z) => {
      const dr = Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)) - rr
      const dy = Math.abs(y - cy) - h
      const a = dr > 0 ? dr : 0
      const b = dy > 0 ? dy : 0
      return Math.min(Math.max(dr, dy), 0) + Math.sqrt(a * a + b * b) - round
    },
    c: [cx, cy, cz],
    R: Math.hypot(r, (y1 - y0) / 2),
    k,
  }
}

export function torus(cx: number, cy: number, cz: number, R: number, r: number, k = 0.05, squash = 1): Prim {
  return {
    d: (x, y, z) => {
      const q = Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)) - R
      const w = (y - cy) * squash
      return (Math.sqrt(q * q + w * w) - r) / Math.max(1, squash)
    },
    c: [cx, cy, cz],
    R: R + r,
    k,
  }
}

/** Tube of varying radius along a polyline */
export function tube(pts: TubePoint[], k = 0.04): Prim {
  let cx = 0
  let cy = 0
  let cz = 0
  for (const p of pts) {
    cx += p.x / pts.length
    cy += p.y / pts.length
    cz += p.z / pts.length
  }
  const R = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.y - cy, p.z - cz) + p.r))
  const n = pts.length - 1
  const seg = new Float64Array(n * 9)
  for (let i = 0; i < n; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dz = b.z - a.z
    seg.set([a.x, a.y, a.z, dx, dy, dz, 1 / (dx * dx + dy * dy + dz * dz), a.r, b.r - a.r], i * 9)
  }
  return { d: segmentDistance(seg), c: [cx, cy, cz], R, k, local: (x, y, z, reach) => {
    const near: number[] = []
    for (let o = 0; o < seg.length; o += 9) if (Math.hypot(x - seg[o] - seg[o + 3] / 2, y - seg[o + 1] - seg[o + 4] / 2, z - seg[o + 2] - seg[o + 5] / 2) < reach + BLEND_REACH + Math.max(seg[o + 7], seg[o + 7] + seg[o + 8]) + Math.hypot(seg[o + 3], seg[o + 4], seg[o + 5]) / 2)
        near.push(...seg.subarray(o, o + 9))
    return segmentDistance(near.length ? Float64Array.from(near) : seg)
  } }
}

/** Distance to a chain of round cones; runs of segments are skipped by bounding sphere */
function segmentDistance(seg: Float64Array): Dist {
  const RUN = 6 * 9
  const runs: number[] = []
  for (let o = 0; o < seg.length; o += RUN) {
    const end = Math.min(seg.length, o + RUN)
    let x = 0
    let y = 0
    let z = 0
    const n = (end - o) / 9
    for (let q = o; q < end; q += 9) {
      x += (seg[q] + seg[q + 3] / 2) / n
      y += (seg[q + 1] + seg[q + 4] / 2) / n
      z += (seg[q + 2] + seg[q + 5] / 2) / n
    }
    let R = 0
    for (let q = o; q < end; q += 9)
      for (const t of [0, 1])
        R = Math.max(R, Math.hypot(seg[q] + seg[q + 3] * t - x, seg[q + 1] + seg[q + 4] * t - y, seg[q + 2] + seg[q + 5] * t - z) + seg[q + 7] + seg[q + 8] * t)
    runs.push(x, y, z, R)
  }
  const S = Float64Array.from(runs)
  return (x, y, z) => {
    let best = 1e9
    for (let r = 0; r < S.length; r += 4) {
      if (S.length > 4) {
        const ax = x - S[r]
        const ay = y - S[r + 1]
        const az = z - S[r + 2]
        if (Math.sqrt(ax * ax + ay * ay + az * az) - S[r + 3] > best) continue
      }
      const from = (r / 4) * RUN
      const end = Math.min(seg.length, from + RUN)
      for (let o = from; o < end; o += 9) {
        const px = x - seg[o]
        const py = y - seg[o + 1]
        const pz = z - seg[o + 2]
        let t = (px * seg[o + 3] + py * seg[o + 4] + pz * seg[o + 5]) * seg[o + 6]
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const ex = px - seg[o + 3] * t
        const ey = py - seg[o + 4] * t
        const ez = pz - seg[o + 5] * t
        const d = Math.sqrt(ex * ex + ey * ey + ez * ez) - seg[o + 7] - seg[o + 8] * t
        if (d < best) best = d
      }
    }
    return best
  }
}

export function smin(a: number, b: number, k: number): number {
  const h = k - Math.abs(a - b)
  return h > 0 ? Math.min(a, b) - (h * h) / (4 * k) : Math.min(a, b)
}

export function gradient(f: Dist, x: number, y: number, z: number, out: [number, number, number]) {
  const e = 0.0015
  const a = f(x + e, y - e, z - e)
  const b = f(x - e, y - e, z + e)
  const c = f(x - e, y + e, z - e)
  const d = f(x + e, y + e, z + e)
  const gx = a - b - c + d
  const gy = -a - b + c + d
  const gz = -a + b - c + d
  const l = Math.hypot(gx, gy, gz) || 1
  out[0] = gx / l
  out[1] = gy / l
  out[2] = gz / l
  return l / (4 * e)
}

const B = 6

/** Sparse surface nets: only blocks the surface can cross are sampled. */
export function meshField(field: Field, min: [number, number, number], max: [number, number, number], cell: number): BufferGeometry {
  const nb = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / (cell * B)))
  const NX = nb[0] * B + 1
  const NY = nb[1] * B + 1
  const S = B + 1
  const reach = (cell * B * Math.sqrt(3)) / 2
  const blocks: { bx: number; by: number; bz: number; v: Float32Array; f: Dist }[] = []
  // Coarse pass over groups of blocks first; most of the box is empty
  const Q = 4
  const big = Q * B * cell
  const near = new Set<number>()
  const groupOf = (x: number, y: number, z: number) => (x >> 2) + 1024 * ((y >> 2) + 1024 * (z >> 2))
  for (let z = 0; z < nb[2]; z += Q)
    for (let y = 0; y < nb[1]; y += Q)
      for (let x = 0; x < nb[0]; x += Q) {
        const d = field.d(min[0] + x * B * cell + big / 2, min[1] + y * B * cell + big / 2, min[2] + z * B * cell + big / 2)
        if (Math.abs(d) <= reach * Q * 1.15) near.add(groupOf(x, y, z))
      }
  for (let bz = 0; bz < nb[2]; bz++)
    for (let by = 0; by < nb[1]; by++)
      for (let bx = 0; bx < nb[0]; bx++) {
        if (!near.has(groupOf(bx, by, bz))) continue
        const x0 = min[0] + bx * B * cell
        const y0 = min[1] + by * B * cell
        const z0 = min[2] + bz * B * cell
        const h = (B * cell) / 2
        if (Math.abs(field.d(x0 + h, y0 + h, z0 + h)) > reach * 1.15) continue
        const f = field.local(x0 + h, y0 + h, z0 + h, reach + cell)
        const v = new Float32Array(S * S * S)
        let o = 0
        for (let k = 0; k < S; k++)
          for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) v[o++] = f(x0 + i * cell, y0 + j * cell, z0 + k * cell)
        blocks.push({ bx, by, bz, v, f })
      }

  const ids = new Map<number, number>()
  const pos: number[] = []
  const nor: number[] = []
  const g: [number, number, number] = [0, 0, 0]
  const c = new Float64Array(8)
  for (const { bx, by, bz, v, f } of blocks)
    for (let k = 0; k < B; k++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          const o = i + S * (j + S * k)
          let mask = 0
          for (let q = 0; q < 8; q++) {
            c[q] = v[o + (q & 1) + S * ((q >> 1) & 1) + S * S * (q >> 2)]
            if (c[q] < 0) mask |= 1 << q
          }
          if (mask === 0 || mask === 255) continue
          let n = 0
          let sx = 0
          let sy = 0
          let sz = 0
          for (let a = 0; a < 8; a++)
            for (let axis = 1; axis < 8; axis <<= 1) {
              if (a & axis) continue
              const b = a | axis
              if (c[a] < 0 === c[b] < 0) continue
              const t = c[a] / (c[a] - c[b])
              sx += (a & 1) + (axis === 1 ? t : 0)
              sy += ((a >> 1) & 1) + (axis === 2 ? t : 0)
              sz += (a >> 2) + (axis === 4 ? t : 0)
              n++
            }
          const gx = bx * B + i
          const gy = by * B + j
          const gz = bz * B + k
          let x = min[0] + (gx + sx / n) * cell
          let y = min[1] + (gy + sy / n) * cell
          let z = min[2] + (gz + sz / n) * cell
          const slope = gradient(f, x, y, z, g)
          const step = Math.max(-0.5 * cell, Math.min(0.5 * cell, f(x, y, z) / Math.max(0.5, slope)))
          x -= g[0] * step
          y -= g[1] * step
          z -= g[2] * step
          gradient(f, x, y, z, g)
          ids.set(gx + NX * (gy + NY * gz), pos.length / 3)
          pos.push(x, y, z)
          nor.push(g[0], g[1], g[2])
        }

  const index: number[] = []
  const dx = 1
  const dy = NX
  const dz = NX * NY
  const quad = (key: number, u: number, w: number, flip: boolean) => {
    const a = ids.get(key)
    const b = ids.get(key - u)
    const e = ids.get(key - u - w)
    const d = ids.get(key - w)
    if (a === undefined || b === undefined || e === undefined || d === undefined) return
    if (flip) index.push(a, d, e, a, e, b)
    else index.push(a, b, e, a, e, d)
  }
  for (const { bx, by, bz, v } of blocks)
    for (let k = 0; k < B; k++)
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          const o = i + S * (j + S * k)
          const s = v[o] < 0
          const key = bx * B + i + NX * (by * B + j + NY * (bz * B + k))
          if (s !== v[o + 1] < 0) quad(key, dy, dz, !s)
          if (s !== v[o + S] < 0) quad(key, dz, dx, !s)
          if (s !== v[o + S * S] < 0) quad(key, dx, dy, !s)
        }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  geo.setIndex(index)
  return geo
}
