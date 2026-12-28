import type { PartId } from '../types'
import { CHAMBER_R, DUCTS, EXIT_Y, FUEL_VOLUTE, LOX_VOLUTE, RING_Y, SIDE_X, outerR } from './layout'
import { BLEND_REACH, roundCyl, smin, torus, tube, type Dist, type Field, type Prim } from './sdf'

type Temp = number | ((x: number, y: number, z: number) => number)

/** Coaxial assemblies. Parts of one assembly are separated by planes, assemblies by their mid-surface. */
type Stack = 'shell' | 'core' | 'side' | 'pipes'
const STACKS: Stack[] = ['shell', 'core', 'side', 'pipes']

interface Body extends Prim {
  /** 'shell' is the lathed bell and chamber: it takes part in the blends but is meshed elsewhere */
  stack: Stack
  /** null: takes the temperature of its neighbours */
  tempC: Temp | null
  /** 0..1 heat discoloration of the metal */
  tint: number
}

const JOINT = { pumpOx: 0.915, oxChamber: 0.625, inletLox: 1.195, pumpFuel: 0.675, inletFuel: 1.145 }

/** Which slice of which assembly a part owns */
const SLABS: Partial<Record<PartId, { stack: Stack; y0: number; y1: number }[]>> = {
  inlets: [{ stack: 'core', y0: JOINT.inletLox, y1: 9 }, { stack: 'side', y0: JOINT.inletFuel, y1: 9 }],
  loxPump: [{ stack: 'core', y0: JOINT.pumpOx, y1: JOINT.inletLox }],
  oxPreburner: [{ stack: 'core', y0: JOINT.oxChamber, y1: JOINT.pumpOx }],
  mainChamber: [{ stack: 'core', y0: -9, y1: JOINT.oxChamber }],
  fuelPump: [{ stack: 'side', y0: JOINT.pumpFuel, y1: JOINT.inletFuel }],
  fuelPreburner: [{ stack: 'side', y0: -9, y1: JOINT.pumpFuel }],
  manifolds: [{ stack: 'pipes', y0: -9, y1: 9 }],
}

const body = (stack: Stack, prim: Prim, tempC: Temp | null, tint = 0): Body => ({ ...prim, stack, tempC, tint })
/** Raised spine with an internal channel, printed into the housing */
const spine = (cx: number, phi: number, rows: [number, number, number][]) =>
  tube(rows.map(([y, R, r]) => ({ x: cx + R * Math.sin(phi), y, z: R * Math.cos(phi), r })), 0.022)
const ramp = (y0: number, t0: number, y1: number, t1: number) => (_x: number, y: number) =>
  t0 + (t1 - t0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))

const N = 512
const shellR = new Float32Array(N + 1)
const shellCos = new Float32Array(N + 1)
const SHELL_TOP = 0.46
for (let i = 0; i <= N; i++) {
  const y = EXIT_Y + (i / N) * (SHELL_TOP - EXIT_Y)
  shellR[i] = outerR(y)
  const s = (outerR(y + 0.004) - outerR(y - 0.004)) / 0.008
  shellCos[i] = 1 / Math.sqrt(1 + s * s)
}
const shell: Prim = {
  d: (x, y, z) => {
    const t = Math.min(N, Math.max(0, ((y - EXIT_Y) / (SHELL_TOP - EXIT_Y)) * N)) | 0
    return Math.max((Math.sqrt(x * x + z * z) - shellR[t]) * shellCos[t], y - SHELL_TOP, EXIT_Y - y)
  },
  c: [0, -0.55, 0],
  R: 1.25,
  k: 0.045,
}

const Z = 0
const S = SIDE_X
export const BODIES: Body[] = [
  body('shell', shell, 150),
  // Lower ring manifold: lathed with the bell so that its fillets run out cleanly
  body('shell', torus(0, RING_Y, 0, outerR(RING_Y), 0.031, 0.05, 0.8), null),

  body('core', roundCyl(0, Z, 0.4, 0.63, 0.256, 0.045, 0.06), 420, 0.2),
  body('core', torus(0, 0.53, Z, 0.2, 0.072, 0.05), 430, 0.25),

  body('core', roundCyl(0, Z, 0.6, 0.93, 0.218, 0.06, 0.06), ramp(0.68, 400, 0.92, 120), 0.35),
  body('core', torus(0, 0.755, Z, 0.175, 0.066, 0.06), 410, 0.45),

  body('core', roundCyl(0, Z, 0.9, 1.2, 0.186, 0.05, 0.06), ramp(0.9, 0, 1.0, -165)),
  body('core', tube(LOX_VOLUTE, 0.05), -170),
  ...[-0.75, 0.42, 2.3, 3.7].map((phi) =>
    body('core', spine(0, phi, [[1.0, 0.175, 0.02], [0.89, 0.212, 0.018], [0.76, 0.232, 0.018], [0.63, 0.24, 0.018], [0.52, 0.262, 0.018], [0.44, 0.245, 0.012]]), null),
  ),

  body('core', roundCyl(0, Z, 1.18, 1.49, 0.142, 0.012, 0.05), -183),
  body('core', torus(0, 1.33, Z, 0.218, 0.021, 0.03, 0.62), -150),
  ...[0.25, 0.75, 1.25, 1.75].map((q) => {
    const s = Math.sin(q * Math.PI)
    const c = Math.cos(q * Math.PI)
    return body(
      'core',
      tube(
        [
          { x: 0.15 * s, y: 1.215, z: 0.15 * c, r: 0.034 },
          { x: 0.22 * s, y: 1.33, z: 0.22 * c, r: 0.028 },
          { x: 0.232 * s, y: 1.42, z: 0.232 * c, r: 0.026 },
        ],
        0.05,
      ),
      -140,
    )
  }),

  body('side', roundCyl(S, Z, 1.12, 1.35, 0.094, 0.012, 0.05), -161),
  body('side', roundCyl(S, Z, 0.65, 1.16, 0.129, 0.05, 0.05), ramp(0.66, 60, 0.78, -130)),
  body('side', tube(FUEL_VOLUTE, 0.045), -125),
  body('side', torus(S, 0.975, Z, 0.1, 0.044, 0.05), -145),
  body('side', roundCyl(S, Z, -0.08, 0.42, 0.139, 0.11, 0.05), ramp(-0.08, 120, 0.12, 500), 0.35),
  body('side', torus(S, 0.2, Z, 0.092, 0.056, 0.06), 510, 0.4),
  body('side', roundCyl(S, Z, 0.4, 0.69, 0.141, 0.05, 0.05), ramp(0.5, 480, 0.68, 60), 0.3),
  body('side', torus(S, 0.505, Z, 0.1, 0.058, 0.05), 480, 0.35),
  ...[0.25, 1.75, 2.9].map((phi) =>
    body('side', spine(S, phi, [[0.75, 0.126, 0.014], [0.62, 0.142, 0.012], [0.5, 0.155, 0.012], [0.42, 0.135, 0.012]]), null),
  ),

  body('pipes', tube(DUCTS.hotGas, 0.06), 500, 0.65),
  body('pipes', tube(DUCTS.loxMain, 0.045), -155),
  body('pipes', tube(DUCTS.loxBranch, 0.035), -150),
  body('pipes', tube(DUCTS.ch4Down, 0.04), -115),
  body('pipes', tube(DUCTS.ch4Warm, 0.035), 230, 0.15),
  body('pipes', torus(0, 0.385, 0, CHAMBER_R + 0.036, 0.034, 0.035), 240, 0.15),
  // Integrated valve bodies
  body('pipes', tube([{ x: -0.3, y: 0.9, z: -0.115, r: 0.05 }, { x: -0.39, y: 0.925, z: -0.115, r: 0.05 }], 0.03), -140),
  body('pipes', tube([{ x: 0.36, y: 0.21, z: 0.17, r: 0.036 }, { x: 0.375, y: 0.22, z: 0.255, r: 0.036 }], 0.025), 180),
  body('pipes', tube([{ x: 0.385, y: 0.73, z: 0.21, r: 0.035 }, { x: 0.41, y: 0.74, z: 0.285, r: 0.035 }], 0.025), -130),
]

/** Open bores of the two propellant inlets */
const BORES = [roundCyl(0, 0, 1.17, 1.8, 0.118, 0.01), roundCyl(S, 0, 1.13, 1.8, 0.074, 0.01)]

function compose(bodies: Body[], part?: PartId): Dist {
  const count = bodies.length
  const cx = Float64Array.from(bodies, (b) => b.c[0])
  const cy = Float64Array.from(bodies, (b) => b.c[1])
  const cz = Float64Array.from(bodies, (b) => b.c[2])
  const bound = Float64Array.from(bodies, (b) => b.R)
  const slot = Uint8Array.from(bodies, (b) => STACKS.indexOf(b.stack))
  const slabs = part ? SLABS[part]?.map((s) => ({ ...s, slot: STACKS.indexOf(s.stack) })) : undefined
  const dist = new Float64Array(STACKS.length)
  return (x, y, z) => {
    let f = 1e3
    dist.fill(1e3)
    for (let i = 0; i < count; i++) {
      const dx = x - cx[i]
      const dy = y - cy[i]
      const dz = z - cz[i]
      const b = bodies[i]
      const near = Math.sqrt(dx * dx + dy * dy + dz * dz) - bound[i]
      // Too far to touch the union or its blend: the bounding sphere is a good enough distance.
      const d = near > f + BLEND_REACH && near > BLEND_REACH ? near : b.d(x, y, z)
      f = smin(f, d, b.k)
      const q = slot[i]
      // The shell is meshed separately, so its fillets belong to whatever grows out of it
      const e = q === 0 ? d + b.k * 0.55 : d
      if (e < dist[q]) dist[q] = e
    }
    if (slabs) {
      let cut = 1e3
      for (const s of slabs) {
        let other = 1e3
        for (let q = 0; q < dist.length; q++) if (q !== s.slot && dist[q] < other) other = dist[q]
        cut = Math.min(cut, Math.max((dist[s.slot] - other) * 0.5, y - s.y1, s.y0 - y))
      }
      f = Math.max(f, cut)
    }
    for (const bore of BORES) f = Math.max(f, -bore.d(x, y, z))
    return f
  }
}

const around = (x: number, y: number, z: number, reach: number) =>
  BODIES.filter((b) => b.d(x, y, z) < reach + BLEND_REACH).map((b) => (b.local ? { ...b, d: b.local(x, y, z, reach) } : b))

/** Union of every body. With `part`, the piece of that union that belongs to it: a closed solid cut along the seams. */
export function engineField(part?: PartId): Field {
  return { d: compose(BODIES, part), local: (x, y, z, reach) => compose(around(x, y, z, reach), part) }
}

/** Box around everything a part can own */
export function partBounds(part: PartId): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [9, 9, 9]
  const max: [number, number, number] = [-9, -9, -9]
  for (const { stack, y0, y1 } of SLABS[part] ?? [])
    for (const b of BODIES) {
      const lo = Math.max(y0, b.c[1] - b.R)
      const hi = Math.min(y1, b.c[1] + b.R)
      if (b.stack !== stack || lo > hi) continue
      min[0] = Math.min(min[0], b.c[0] - b.R)
      max[0] = Math.max(max[0], b.c[0] + b.R)
      min[1] = Math.min(min[1], lo)
      max[1] = Math.max(max[1], hi)
      min[2] = Math.min(min[2], b.c[2] - b.R)
      max[2] = Math.max(max[2], b.c[2] + b.R)
    }
  return { min: min.map((v) => v - 0.03) as typeof min, max: max.map((v) => v + 0.03) as typeof max }
}

const CELL = 0.05
const cells = new Map<number, Body[]>()

/** Temperature and heat tint at a point, blended between neighbouring bodies */
export function bodyHeat(x: number, y: number, z: number): { tempC: number; tint: number } {
  const i = Math.floor(x / CELL)
  const j = Math.floor(y / CELL)
  const k = Math.floor(z / CELL)
  const key = i + 200 + 400 * (j + 200 + 400 * (k + 200))
  let near = cells.get(key)
  if (!near) {
    near = around((i + 0.5) * CELL, (j + 0.5) * CELL, (k + 0.5) * CELL, CELL).filter((b) => b.stack !== 'shell' && b.tempC !== null)
    if (near.length === 0) near = BODIES.filter((b) => b.stack !== 'shell' && b.tempC !== null)
    cells.set(key, near)
  }
  let w = 1e-9
  let t = 0
  let q = 0
  for (const b of near) {
    const a = Math.exp(-Math.max(b.d(x, y, z), -0.02) / 0.018) + 1e-12
    w += a
    t += a * (typeof b.tempC === 'function' ? b.tempC(x, y, z) : (b.tempC ?? 0))
    q += a * b.tint
  }
  return { tempC: t / w, tint: q / w }
}

// Coarse copy of the whole field: occlusion is a low-frequency effect, interpolation is enough.
const G = 0.05
const G0 = [-0.95, -1.75, -0.95]
const GN = [40, 74, 40]
let grid: Float32Array | undefined

function coarse(x: number, y: number, z: number): number {
  if (!grid) {
    const f = engineField().d
    grid = new Float32Array(GN[0] * GN[1] * GN[2])
    let o = 0
    for (let k = 0; k < GN[2]; k++)
      for (let j = 0; j < GN[1]; j++) for (let i = 0; i < GN[0]; i++) grid[o++] = f(G0[0] + i * G, G0[1] + j * G, G0[2] + k * G)
  }
  const u = (x - G0[0]) / G
  const v = (y - G0[1]) / G
  const w = (z - G0[2]) / G
  const i = Math.floor(u)
  const j = Math.floor(v)
  const k = Math.floor(w)
  if (i < 0 || j < 0 || k < 0 || i >= GN[0] - 1 || j >= GN[1] - 1 || k >= GN[2] - 1) return 1
  const a = u - i
  const b = v - j
  const c = w - k
  const o = i + GN[0] * (j + GN[1] * k)
  const X = 1
  const Y = GN[0]
  const Z1 = GN[0] * GN[1]
  const p = (q: number) => grid![q] * (1 - a) + grid![q + X] * a
  return (p(o) * (1 - b) + p(o + Y) * b) * (1 - c) + (p(o + Z1) * (1 - b) + p(o + Z1 + Y) * b) * c
}

/** Ambient occlusion traced along the normal, 1 = open */
export function occlusion(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  let occ = 0
  for (let i = 0; i < 3; i++) {
    const d = i === 0 ? 0.05 : i === 1 ? 0.12 : 0.26
    const f = coarse(x + nx * d, y + ny * d, z + nz * d)
    occ += ((i === 0 ? 0.42 : 0.32) * Math.max(0, d - Math.max(f, 0))) / d
  }
  return Math.max(0.05, 1 - occ)
}

/** Walk from a point towards the engine until the surface; used to seat ports, welds and bolts */
export function seat(f: Dist, p: [number, number, number], dir: [number, number, number], maxDist = 0.6) {
  let t = 0
  for (let i = 0; i < 80 && t < maxDist; i++) {
    const d = f(p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t)
    if (d < 0.0005) break
    t += d * 0.9
  }
  return [p[0] + dir[0] * t, p[1] + dir[1] * t, p[2] + dir[2] * t] as [number, number, number]
}
