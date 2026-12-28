import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seat } from './field'
import { gradient, type Dist } from './sdf'

export interface ProfilePoint {
  r: number
  y: number
  nr: number
  ny: number
}

const TAU = Math.PI * 2

function build(pos: number[], nor: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setIndex(index)
  return g
}

/**
 * LatheGeometry with explicit normals (three averages them along the profile, which smears
 * flat faces next to a fillet). Walk the outside upwards, i.e. material on the left of travel.
 */
export function revolve(pts: ProfilePoint[], opts: { x?: number; z?: number; phi0?: number; phi1?: number; segs?: number } = {}) {
  const { x = 0, z = 0, phi0 = 0, phi1 = TAU, segs = 96 } = opts
  const pos: number[] = []
  const nor: number[] = []
  const index: number[] = []
  const n = pts.length
  for (let i = 0; i <= segs; i++) {
    const a = phi0 + ((phi1 - phi0) * i) / segs
    const s = Math.sin(a)
    const c = Math.cos(a)
    for (const p of pts) {
      pos.push(x + p.r * s, p.y, z + p.r * c)
      nor.push(p.nr * s, p.ny, p.nr * c)
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j
      const b = a + n
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  return build(pos, nor, index)
}

/** Closed polygon [r, y, fillet] to a profile with rounded corners and correct face normals */
export function filleted(poly: [number, number, number][], closed = true): ProfilePoint[] {
  const out: ProfilePoint[] = []
  const n = poly.length
  const edge = (a: number, b: number) => {
    const dr = poly[b][0] - poly[a][0]
    const dy = poly[b][1] - poly[a][1]
    const l = Math.hypot(dr, dy) || 1
    return { r: dr / l, y: dy / l, l }
  }
  for (let i = 0; i < n; i++) {
    const [r, y, f] = poly[i]
    if (!closed && (i === 0 || i === n - 1)) {
      const e = i === 0 ? edge(0, 1) : edge(n - 2, n - 1)
      out.push({ r, y, nr: e.y, ny: -e.r })
      continue
    }
    const u = edge((i + n - 1) % n, i)
    const v = edge(i, (i + 1) % n)
    const t = Math.min(f, u.l * 0.49, v.l * 0.49)
    const steps = 5
    for (let s = 0; s <= steps; s++) {
      const q = s / steps
      const a = (1 - q) * (1 - q) * t
      const b = q * q * t
      let nr = u.y * (1 - q) + v.y * q
      let ny = -u.r * (1 - q) - v.r * q
      const l = Math.hypot(nr, ny) || 1
      nr /= l
      ny /= l
      out.push({ r: r - u.r * a + v.r * b, y: y - u.y * a + v.y * b, nr, ny })
    }
  }
  if (closed) out.push(out[0])
  return out
}

/** Smooth profile r(y), sampled upwards; `inside` flips it to face the axis */
export function curveProfile(r: (y: number) => number, y0: number, y1: number, n: number, inside = false): ProfilePoint[] {
  const out: ProfilePoint[] = []
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n
    const e = 0.002
    const a = Math.max(y0, y - e)
    const b = Math.min(y1, y + e)
    const s = (r(b) - r(a)) / (b - a)
    const l = Math.hypot(1, s)
    out.push({ r: r(y), y, nr: 1 / l, ny: -s / l })
  }
  return inside ? out.reverse().map((p) => ({ ...p, nr: -p.nr, ny: -p.ny })) : out
}

/** Closed solid of revolution between two radii, optionally only a sector (with flat cut faces) */
export function sector(
  rin: (y: number) => number,
  rout: (y: number) => number,
  y0: number,
  y1: number,
  phi0: number,
  phi1: number,
  n: number,
  segs: number,
  skipInner = false,
): BufferGeometry {
  const parts: BufferGeometry[] = [revolve(curveProfile(rout, y0, y1, n), { phi0, phi1, segs })]
  if (!skipInner) parts.push(revolve(curveProfile(rin, y0, y1, n, true), { phi0, phi1, segs }))
  parts.push(
    revolve([{ r: rout(y1), y: y1, nr: 0, ny: 1 }, { r: rin(y1), y: y1, nr: 0, ny: 1 }], { phi0, phi1, segs }),
    revolve([{ r: rin(y0), y: y0, nr: 0, ny: -1 }, { r: rout(y0), y: y0, nr: 0, ny: -1 }], { phi0, phi1, segs }),
  )
  if (phi1 - phi0 < TAU - 1e-4)
    for (const [phi, sign] of [[phi0, -1], [phi1, 1]] as const) {
      const pos: number[] = []
      const nor: number[] = []
      const index: number[] = []
      const s = Math.sin(phi)
      const c = Math.cos(phi)
      for (let i = 0; i <= n; i++) {
        const y = y0 + ((y1 - y0) * i) / n
        for (const r of [rin(y), rout(y)]) {
          pos.push(r * s, y, r * c)
          nor.push(sign * c, 0, -sign * s)
        }
        if (i < n) {
          const a = i * 2
          if (sign < 0) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
          else index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
        }
      }
      parts.push(build(pos, nor, index))
    }
  return merge(parts)
}

/** Milled channels: a square-wave cross-section swept along the wall */
export function ribbedWall(
  floor: (y: number) => number,
  height: number,
  y0: number,
  y1: number,
  phi0: number,
  phi1: number,
  ribs: number,
  n: number,
): BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const index: number[] = []
  const pitch = (phi1 - phi0) / ribs
  const slope = (y: number) => (floor(Math.min(y1, y + 0.002)) - floor(Math.max(y0, y - 0.002))) / 0.004
  const strip = (pa: number, ha: number, pb: number, hb: number) => {
    const base = pos.length / 3
    const side = Math.sign(hb - ha)
    for (let i = 0; i <= n; i++) {
      const y = y0 + ((y1 - y0) * i) / n
      const f = floor(y)
      const sl = slope(y)
      const l = Math.hypot(1, sl)
      for (const [p, h] of [[pa, ha], [pb, hb]]) {
        const s = Math.sin(p)
        const c = Math.cos(p)
        pos.push((f + h) * s, y, (f + h) * c)
        if (side === 0) nor.push(s / l, -sl / l, c / l)
        else nor.push(-side * c, 0, side * s)
      }
      if (i < n) {
        const a = base + i * 2
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
  }
  for (let i = 0; i < ribs; i++) {
    const p = phi0 + i * pitch
    const w = pitch * 0.36
    const b = pitch * 0.05
    strip(p, height, p + w, height)
    strip(p + w, height, p + w + b, 0)
    strip(p + w + b, 0, p + pitch - b, 0)
    strip(p + pitch - b, 0, p + pitch, height)
  }
  return build(pos, nor, index)
}

/** Merge that tolerates the only difference our builders have: extra attributes */
export function merge(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts)
  if (!g) throw new Error('Raptor geometry: incompatible attributes in merge')
  parts.forEach((p) => p.dispose())
  return g
}

const UP = new Vector3(0, 1, 0)

function placed(g: BufferGeometry, at: [number, number, number], dir: [number, number, number], scale = 1) {
  const q = new Quaternion().setFromUnitVectors(UP, new Vector3(...dir).normalize())
  return g.clone().applyMatrix4(new Matrix4().compose(new Vector3(...at), q, new Vector3(scale, scale, scale)))
}

/** Hex head on a washer, unit = across-corner radius 1 */
function boltGeometry() {
  const washer = revolve(filleted([[0, 0, 0], [1.35, 0, 0], [1.35, 0.25, 0.08], [0, 0.25, 0]], false), { segs: 14 })
  const pos: number[] = []
  const nor: number[] = []
  const index: number[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    const b = a + TAU / 6
    const m = (a + b) / 2
    const o = pos.length / 3
    const row = (r: number, y: number) => pos.push(r * Math.sin(a), y, r * Math.cos(a), r * Math.sin(b), y, r * Math.cos(b))
    row(1, 0.2)
    row(1, 0.95)
    for (let k = 0; k < 4; k++) nor.push(Math.sin(m), 0, Math.cos(m))
    row(1, 0.95)
    row(0.78, 1.15)
    for (let k = 0; k < 4; k++) nor.push(Math.sin(m) * 0.6, 0.8, Math.cos(m) * 0.6)
    row(0.78, 1.15)
    row(0, 1.15)
    for (let k = 0; k < 4; k++) nor.push(0, 1, 0)
    for (let k = 0; k < 12; k += 4) index.push(o + k, o + k + 1, o + k + 2, o + k + 1, o + k + 3, o + k + 2)
  }
  return merge([washer, build(pos, nor, index)])
}

const bolt = boltGeometry()

/** Bolt circle on a horizontal face */
export function bolts(x: number, z: number, y: number, R: number, count: number, size: number, up = 1, phase = 0) {
  const out: BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const a = phase + (i * TAU) / count
    out.push(placed(bolt, [x + R * Math.sin(a), y, z + R * Math.cos(a)], [0, up, 0], size))
  }
  return merge(out)
}

/** Bolted flange pair with a parting groove */
export function flange(x: number, z: number, y: number, rIn: number, rOut: number, h: number, count: number, size = 0.0075) {
  const f = 0.004
  const half = h / 2
  const ring = (a: number, b: number) =>
    revolve(filleted([[rIn, a, 0], [rOut, a, f], [rOut, b, f], [rIn, b, 0]]), { x, z, segs: 128 })
  const R = rOut - size * 1.9
  return merge([
    ring(y - half, y - 0.0012),
    ring(y + 0.0012, y + half),
    bolts(x, z, y + half, R, count, size),
    bolts(x, z, y - half, R, count, size, -1),
  ])
}

/** Low weld bead around a vertical axis, seated on the surface */
export function weld(f: Dist, x: number, z: number, y: number, rStart: number, w = 0.006, phi0 = 0, phi1 = TAU) {
  const segs = 220
  const n = 6
  const pos: number[] = []
  const nor: number[] = []
  const index: number[] = []
  const g: [number, number, number] = [0, 0, 0]
  for (let i = 0; i <= segs; i++) {
    const a = phi0 + (i * (phi1 - phi0)) / segs
    const s = Math.sin(a)
    const c = Math.cos(a)
    const p = seat(f, [x + rStart * s, y, z + rStart * c], [-s, 0, -c], rStart)
    gradient(f, ...p, g)
    // Stacked-dime ripple
    const lift = 1 + 0.18 * Math.sin(i * 2.4)
    const t = new Vector3(c, 0, -s)
    const N = new Vector3(...g).addScaledVector(t, -new Vector3(...g).dot(t)).normalize()
    const v = new Vector3().crossVectors(N, t)
    for (let j = 0; j <= n; j++) {
      const q = -1.45 + (2.9 * j) / n
      const cu = Math.cos(q)
      const su = Math.sin(q)
      const up = cu * w * 0.55 * lift - 0.0008
      pos.push(p[0] + N.x * up + v.x * su * w, p[1] + N.y * up + v.y * su * w, p[2] + N.z * up + v.z * su * w)
      nor.push(N.x * cu + v.x * su, N.y * cu + v.y * su, N.z * cu + v.z * su)
    }
  }
  const m = n + 1
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < n; j++) {
      const a = i * m + j
      index.push(a, a + m, a + 1, a + m, a + m + 1, a + 1)
    }
  return build(pos, nor, index)
}

/** Sensor port: collar, hex body, capped tip; seated along the local surface normal */
export function port(f: Dist, from: [number, number, number], dir: [number, number, number], size = 0.013) {
  const l = Math.hypot(...dir)
  const p = seat(f, from, [dir[0] / l, dir[1] / l, dir[2] / l])
  const g: [number, number, number] = [0, 0, 0]
  gradient(f, ...p, g)
  const base = p.map((v, i) => v - g[i] * size * 0.4) as [number, number, number]
  const collar = revolve(
    filleted([[1.7, 0, 0], [1.25, 0.8, 0.5], [1.15, 1.5, 0.1], [0.62, 1.5, 0.05], [0.62, 3.1, 0.15], [0, 3.1, 0]], false),
    { segs: 28 },
  )
  const hex = bolt.clone().applyMatrix4(new Matrix4().makeTranslation(0, 1.35, 0))
  const out = placed(merge([collar, hex]), base, g, size)
  return out
}

/** Free-standing solid of revolution placed along any direction */
export function turned(poly: [number, number, number][], at: [number, number, number], dir: [number, number, number], segs = 48) {
  return placed(revolve(filleted(poly, false), { segs }), at, dir)
}

/**
 * Row of twisted solid blades about the local y axis. `lean(s, v)` is the wrap angle and `lo/hi(s)`
 * the heights at radius r(s), s and v = 0..1. `thick(s, v)` is half the thickness, measured along the
 * true surface normal. Faces, chamfers and edges keep separate vertices, so the edges stay crisp.
 */
export function bladeRow(
  count: number,
  r: (s: number) => number,
  lo: (s: number) => number,
  hi: (s: number) => number,
  lean: (s: number, v: number) => number,
  thick: (s: number, v: number) => number,
  bevel: number,
  ns = 14,
  nv = 6,
) {
  const camber = (s: number, v: number) => {
    const a = lean(s, v)
    return new Vector3(r(s) * Math.sin(a), lo(s) + (hi(s) - lo(s)) * v, r(s) * Math.cos(a))
  }
  const E = 1e-3
  const inside = (x: number) => Math.min(1 - E, Math.max(E, x))
  const ds = (s: number, v: number) => camber(inside(s) + E, v).sub(camber(inside(s) - E, v))
  const dv = (s: number, v: number) => camber(s, inside(v) + E).sub(camber(s, inside(v) - E))
  /** Point `h` away from the camber surface */
  const at = (s: number, v: number, h: number) => camber(s, v).addScaledVector(ds(s, v).cross(dv(s, v)).normalize(), h)

  // Chamfer width converted to blade parameters
  const es = Math.min(0.2, (bevel * 2 * E) / ds(0.5, 0.5).length())
  const ev = Math.min(0.2, (bevel * 2 * E) / dv(0.5, 0.5).length())
  const S = (k: number, inset: number) => inset * es + (1 - 2 * inset * es) * k
  const V = (k: number, inset: number) => inset * ev + (1 - 2 * inset * ev) * k
  const core = camber(0.5, 0.5)

  const sheets: BufferGeometry[] = []
  /** Grid of points, wound so that it faces the direction `out` at its middle */
  const sheet = (nu: number, nw: number, point: (i: number, j: number) => Vector3, out: Vector3) => {
    const pos: number[] = []
    const index: number[] = []
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) pos.push(...point(i, j).toArray())
    const m = nw + 1
    const i0 = nu >> 1
    const j0 = nw >> 1
    const o = point(i0, j0)
    const flip = point(i0 + 1, j0).sub(o).cross(point(i0, j0 + 1).sub(o)).dot(out) < 0
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nw; j++) {
        const a = i * m + j
        const [b, c] = flip ? [a + 1, a + m] : [a + m, a + 1]
        index.push(a, b, c, b, a + m + 1, c)
      }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setIndex(index)
    g.computeVertexNormals()
    sheets.push(g)
  }

  for (const side of [1, -1]) {
    const face = (i: number, j: number) => {
      const s = S(i / ns, 1)
      const v = V(j / nv, 1)
      return at(s, v, side * thick(s, v))
    }
    sheet(ns, nv, face, at(0.5, 0.5, side).sub(core))
  }
  for (const alongS of [true, false])
    for (const end of [0, 1]) {
      const n = alongS ? ns : nv
      const edge = (i: number, inset: number, side: number) => {
        const s = S(alongS ? i / n : end, inset)
        const v = V(alongS ? end : i / n, inset)
        const t = thick(s, v)
        return at(s, v, side * (inset ? t : Math.max(t - bevel, t * 0.4)))
      }
      const out = (alongS ? dv(0.5, end) : ds(end, 0.5)).normalize().multiplyScalar(end ? 1 : -1)
      const normal = (alongS ? at(0.5, end, 1).sub(camber(0.5, end)) : at(end, 0.5, 1).sub(camber(end, 0.5)))
      sheet(n, 1, (i, j) => edge(i, 0, j ? 1 : -1), out)
      for (const side of [1, -1]) sheet(n, 1, (i, j) => edge(i, j, side), out.clone().addScaledVector(normal, side))
    }

  const blade = merge(sheets)
  return merge(Array.from({ length: count }, (_, b) => blade.clone().rotateY((b * TAU) / count)))
}
