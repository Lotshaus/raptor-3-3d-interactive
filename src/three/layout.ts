import { CatmullRomCurve3, Vector3 } from 'three'
import type { PartId } from '../types'

/**
 * Single source of engine dimensions (metres, y up). Geometry, flows, thermal data and the
 * camera all read from here, so particles stay inside the ducts when a dimension changes.
 */
export const EXIT_Y = -1.55
/** Top edge of the inlet flange */
const TOP_Y = 1.517
/** Overall height of the engine above the launch pad; the nozzle lip hangs 3 cm above the slab */
export const ENGINE_HEIGHT = 3.1
export const FLOOR_Y = TOP_Y - ENGINE_HEIGHT
export const EXIT_R = 0.65
export const THROAT_Y = 0.05
export const THROAT_R = 0.118
export const CHAMBER_R = 0.2
export const INJECTOR_Y = 0.44
/** Boundary between the nozzle group and the chamber group */
export const SPLIT_Y = -0.07
/** x of the axis of the fuel turbopump unit (z = 0) */
export const SIDE_X = 0.47

/** Azimuth is measured like LatheGeometry: atan2(x, z) */
export const CUT = { phi0: -0.66, phi1: 0.56, y0: -1.27, y1: 0.3 }
export const LINER_T = 0.008
export const RIB_H = 0.02

const smoothstep = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

// Rao-style parabolic bell: 33 deg at the throat, 8 deg at the exit.
const innerTable: { y: number; r: number }[] = (() => {
  const tn = Math.tan((33 * Math.PI) / 180)
  const te = Math.tan((8 * Math.PI) / 180)
  const L = THROAT_Y - EXIT_Y
  const arc = 0.382 * THROAT_R
  const xn = arc * Math.sin((33 * Math.PI) / 180)
  const rn = THROAT_R + arc * (1 - Math.cos((33 * Math.PI) / 180))
  const xq = (EXIT_R - rn - te * L + tn * xn) / (tn - te)
  const rq = rn + tn * (xq - xn)
  const out: { y: number; r: number }[] = []
  for (let i = 60; i >= 0; i--) {
    const t = i / 60
    const u = 1 - t
    out.push({
      y: THROAT_Y - (u * u * xn + 2 * u * t * xq + t * t * L),
      r: u * u * rn + 2 * u * t * rq + t * t * EXIT_R,
    })
  }
  for (let i = 5; i >= 0; i--) {
    const a = (i / 6) * ((33 * Math.PI) / 180)
    out.push({ y: THROAT_Y - arc * Math.sin(a), r: THROAT_R + arc * (1 - Math.cos(a)) })
  }
  for (let i = 1; i <= 30; i++) {
    const y = THROAT_Y + (i / 30) * (INJECTOR_Y - THROAT_Y)
    out.push({ y, r: THROAT_R + (CHAMBER_R - THROAT_R) * smoothstep((y - THROAT_Y) / 0.21) })
  }
  return out
})()

/** Gas-side radius */
export function innerR(y: number): number {
  const t = innerTable
  if (y <= t[0].y) return t[0].r
  if (y >= t[t.length - 1].y) return t[t.length - 1].r
  let lo = 0
  let hi = t.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (t[m].y <= y) lo = m
    else hi = m
  }
  return t[lo].r + ((y - t[lo].y) / (t[hi].y - t[lo].y)) * (t[hi].r - t[lo].r)
}

/** Outer jacket radius: constant wall plus a structural collar around the throat */
export function outerR(y: number): number {
  const wall = innerR(y) + 0.022 + 0.014 * smoothstep((y - EXIT_Y) / 0.35)
  if (y < -0.45) return wall
  const collar = 0.168
  const k = 0.07
  const h = Math.max(k - Math.abs(wall - collar), 0) / k
  return Math.max(wall, collar) + h * h * k * 0.25
}

export interface TubePoint {
  x: number
  y: number
  z: number
  r: number
}

/** Smooth path with interpolated radius; input rows are [x, y, z, radius] */
export function path(rows: [number, number, number, number][], n = 28): TubePoint[] {
  const curve = new CatmullRomCurve3(
    rows.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    'centripetal',
  )
  return curve.getPoints(n).map((p, i) => {
    const t = (i / n) * (rows.length - 1)
    const a = Math.min(rows.length - 2, Math.floor(t))
    return { x: p.x, y: p.y, z: p.z, r: rows[a][3] + smoothstep(t - a) * (rows[a + 1][3] - rows[a][3]) }
  })
}

/** Snail scroll around a vertical axis: tube radius grows with the wrap angle */
function volute(cx: number, y: number, R: number, r0: number, r1: number, phiEnd: number, turn = 1.8 * Math.PI) {
  const pts: TubePoint[] = []
  const n = 80
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const phi = phiEnd - turn * (1 - t)
    const r = r0 + (r1 - r0) * t
    const rad = R + r * 0.55
    pts.push({ x: cx + rad * Math.sin(phi), y, z: rad * Math.cos(phi), r })
  }
  return pts
}

const alongBell = (phi: number, y: number, r: number, lift: number): [number, number, number, number] => {
  const R = outerR(y) + lift
  return [R * Math.sin(phi), y, R * Math.cos(phi), r]
}

/** Exit azimuth of the LOX scroll (towards -x) and of the methane scroll (towards the back) */
export const LOX_VOLUTE = volute(0, 1.04, 0.165, 0.034, 0.078, -0.42 * Math.PI, -1.8 * Math.PI)
export const FUEL_VOLUTE = volute(SIDE_X, 0.8, 0.115, 0.026, 0.06, Math.PI * 0.95)

const loxEnd = LOX_VOLUTE[LOX_VOLUTE.length - 1]
const fuelEnd = FUEL_VOLUTE[FUEL_VOLUTE.length - 1]
const FEED_PHI = 2.62
export const RING_Y = -1.37

export const DUCTS = {
  /** Fuel-rich gas: turbine to main injector */
  hotGas: path([
    [SIDE_X, 0.5, 0, 0.1],
    [0.34, 0.52, 0, 0.098],
    [0.2, 0.535, 0, 0.11],
    [0.06, 0.54, 0, 0.12],
  ], 12),
  /** LOX scroll down to the oxygen preburner */
  loxMain: path([
    [loxEnd.x, loxEnd.y, loxEnd.z, 0.074],
    [loxEnd.x - 0.05, 1.01, loxEnd.z - 0.13, 0.066],
    [-0.315, 0.9, -0.12, 0.062],
    [-0.265, 0.79, -0.09, 0.066],
    [-0.13, 0.75, -0.04, 0.075],
  ]),
  /** Small LOX branch to the fuel preburner, wraps the front of the powerhead */
  loxBranch: path([
    [0.13, 1.03, 0.2, 0.042],
    [0.27, 0.95, 0.235, 0.034],
    [0.37, 0.78, 0.215, 0.031],
    [0.43, 0.55, 0.2, 0.031],
    [0.46, 0.33, 0.17, 0.033],
    [0.47, 0.21, 0.09, 0.04],
  ]),
  /** High-pressure methane: pump, then down the back of the bell to the ring manifold */
  ch4Down: path([
    [fuelEnd.x, fuelEnd.y, fuelEnd.z, 0.058],
    [0.4, 0.72, -0.235, 0.052],
    [0.3, 0.5, -0.27, 0.046],
    [0.2, 0.28, -0.262, 0.042],
    alongBell(FEED_PHI, 0.02, 0.038, 0.02),
    alongBell(FEED_PHI, -0.3, 0.034, 0.014),
    alongBell(FEED_PHI, -0.65, 0.032, 0.012),
    alongBell(FEED_PHI, -1.0, 0.031, 0.011),
    alongBell(FEED_PHI, RING_Y, 0.034, 0.004),
  ], 60),
  /** Warm methane from the upper collector to the fuel preburner */
  ch4Warm: path([
    [0.2, 0.385, 0.14, 0.036],
    [0.29, 0.31, 0.185, 0.034],
    [0.38, 0.18, 0.17, 0.034],
    [0.45, 0.08, 0.08, 0.042],
  ]),
}

export const HOME = { azimuth: 0.4, elevation: -0.02 }

export interface PartView {
  target: [number, number, number]
  /** Half extents to fit into the free area: vertical, horizontal */
  half: [number, number]
  azimuth: number
  elevation: number
  /** Displacement of the isolated part */
  offset: [number, number, number]
  /** Centre azimuth and axis x of the inspection cut that opens when the part is isolated */
  cut?: { phi: number; x: number }
}

export const PART_VIEWS: Record<PartId, PartView> = {
  inlets: { target: [0.2, 1.35, 0], half: [0.32, 0.5], azimuth: 0.35, elevation: 0.45, offset: [0, 0.1, 0] },
  fuelPump: { target: [SIDE_X, 0.93, 0], half: [0.34, 0.3], azimuth: 0.7, elevation: 0.2, offset: [0.12, 0, 0], cut: { phi: 0.75, x: SIDE_X } },
  loxPump: { target: [0, 1.06, 0], half: [0.27, 0.36], azimuth: 0.35, elevation: 0.28, offset: [0, 0.08, 0], cut: { phi: 0.4, x: 0 } },
  fuelPreburner: { target: [SIDE_X, 0.27, 0], half: [0.44, 0.3], azimuth: 0.8, elevation: 0.12, offset: [0.12, 0, 0], cut: { phi: 0.85, x: SIDE_X } },
  oxPreburner: { target: [0, 0.76, 0], half: [0.28, 0.36], azimuth: 0.35, elevation: 0.2, offset: [0, 0, 0.08], cut: { phi: 0.4, x: 0 } },
  mainChamber: { target: [0, 0.26, 0], half: [0.42, 0.38], azimuth: 0.3, elevation: 0.0, offset: [0, 0, 0] },
  cooling: { target: [0, -0.48, 0.3], half: [0.9, 0.5], azimuth: 0.42, elevation: 0.06, offset: [0, 0, 0.12] },
  nozzle: { target: [0, -0.8, 0], half: [0.92, 0.75], azimuth: 0.62, elevation: -0.12, offset: [0, 0, 0] },
  manifolds: { target: [0.06, -0.2, 0], half: [1.45, 0.75], azimuth: 0.95, elevation: 0.16, offset: [0, 0, 0] },
}
