import { BufferAttribute, type BufferGeometry } from 'three'
import { CHAMBER_TEMP_C, EXIT_TEMP_C } from '../physics/engine'
import type { PartId } from '../types'
import { bodyHeat, engineField, occlusion, partBounds, seat } from './field'
import { bladeRow, bolts, curveProfile, filleted, flange, merge, port, revolve, ribbedWall, sector, turned, weld } from './geometry'
import {
  CHAMBER_R, CUT, EXIT_R, EXIT_Y, INJECTOR_Y, LINER_T, RIB_H, RING_Y, SIDE_X, SPLIT_Y, THROAT_R, THROAT_Y,
  innerR, outerR,
} from './layout'
import { meshField, type Dist, type Field } from './sdf'

export type Finish = 'cast' | 'inconel' | 'bell' | 'steel' | 'copper' | 'liner' | 'rotor'

export interface Piece {
  geometry: BufferGeometry
  finish: Finish
  /** Modelled around its own vertical axis, placed at this x and spun */
  spinX?: number
  /** Hidden inside the housing: drawn only in x-ray or when the part is opened */
  internal?: boolean
}

type Heat = (x: number, y: number, z: number, i: number) => { tempC: number; rimC?: number; tint?: number; ao?: number }

const TAU = Math.PI * 2
const whole = engineField().d
const S = SIDE_X
/** Thin overlap of the jacket that stays with the cooling group, so the isolated cutaway shows its sandwich */
const LIP = 0.07
const c0 = CUT.phi0 - LIP
const c1 = CUT.phi1 + LIP

/**
 * Packs per-vertex data for the shader: centre temperature, rim temperature, ambient occlusion
 * and heat tint.
 */
function finish(geometry: BufferGeometry, heat: Heat): BufferGeometry {
  const p = geometry.getAttribute('position')
  const n = geometry.getAttribute('normal')
  const data = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const h = heat(x, y, z, i)
    const ao = h.ao ?? occlusion(x, y, z, n.getX(i), n.getY(i), n.getZ(i))
    data.set([h.tempC, h.rimC ?? h.tempC, ao, h.tint ?? 0], i * 4)
  }
  geometry.setAttribute('aData', new BufferAttribute(data, 4))
  return geometry
}

const fromBodies: Heat = (x, y, z) => bodyHeat(x, y, z)
const inside: Heat = (x, y, z) => ({ ...bodyHeat(x, y, z), ao: 0.8 })

/** Rotors of the side unit are modelled around x = 0 and placed by the part */
const insideSide: Heat = (x, y, z) => ({ ...bodyHeat(x + S, y, z), ao: 0.8 })

const clampMix = (y: number, y0: number, a: number, y1: number, b: number) =>
  a + (b - a) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))

const THROAT_TEMP_C = CHAMBER_TEMP_C - 260

/** Combustion gas temperature along the axis: flat in the chamber, then expansion cooling */
export function gasTempC(y: number): number {
  if (y >= THROAT_Y) return clampMix(y, THROAT_Y, THROAT_TEMP_C, 0.22, CHAMBER_TEMP_C)
  const a = Math.log((innerR(y) / THROAT_R) ** 2) / Math.log((EXIT_R / THROAT_R) ** 2)
  return THROAT_TEMP_C - (THROAT_TEMP_C - EXIT_TEMP_C) * a ** 0.8
}
/** Outside of the regenerative jacket: the coolant enters cold at the bottom */
const jacketTempC = (y: number) => clampMix(y, RING_Y, -90, 0.4, 260)

const hotShell: Heat = (_x, y) => ({
  tempC: gasTempC(y),
  rimC: jacketTempC(y),
  tint: y < -1.2 ? 0 : 0.5 * Math.exp(-(((y - 0.02) / 0.2) ** 2)),
})
const gasSide: Heat = (_x, y) => ({
  tempC: gasTempC(y),
  tint: 0.6 * Math.exp(-(((y - 0.02) / 0.35) ** 2)),
  ao: 0.35 + 0.55 * clampMix(y, -0.2, 0, EXIT_Y, 1),
})

function castBody(part: PartId, cell: number, hollow = 0): BufferGeometry {
  const solid = engineField(part)
  const hollowed = (f: Dist): Dist =>
    hollow
      ? (x, y, z) => {
          const d = f(x, y, z)
          return Math.max(d, -(d + hollow))
        }
      : f
  // The wall thickness is added to the reach, so the inner surface sees the same bodies as the outer one
  const field: Field = { d: hollowed(solid.d), local: (x, y, z, reach) => hollowed(solid.local(x, y, z, reach + hollow)) }
  const { min, max } = partBounds(part)
  return finish(meshField(field, min, max, cell), fromBodies)
}

/** Ports given as [azimuth, y] around an axis; `from` is a radius safely outside the body */
const ports = (x: number, list: [number, number, number?][], from = 0.5) =>
  list.map(([phi, y, size]) =>
    port(whole, [x + from * Math.sin(phi), y, from * Math.cos(phi)], [-Math.sin(phi), 0, -Math.cos(phi)], size),
  )

/** Impeller with backswept blades: `y` is the back plate, `R` the tip radius */
const impeller = (y: number, R: number, h: number, count: number) => [
  revolve(
    filleted(
      [[0, y - 0.012, 0], [R, y - 0.012, 0.002], [R, y, 0.002], [R * 0.55, y + h * 0.16, 0.03], [R * 0.3, y + h, 0.02], [0, y + h, 0]],
      false,
    ),
    { segs: 72 },
  ),
  bladeRow(
    count,
    (s) => R * (0.32 + 0.68 * s),
    // Sunk into the hub, so the chamfer does not leave a gap at the root
    (s) => y - 0.003 + h * 0.75 * (1 - s) ** 2.2,
    (s) => y + h * (1 - 0.62 * s ** 0.8),
    (s) => -1.15 * s ** 1.15,
    (s, v) => R * (0.05 - 0.012 * s) * (1.12 - 0.24 * v),
    R * 0.012,
  ),
]

const inducer = (y0: number, y1: number, R: number, count: number) => [
  revolve(filleted([[R * 0.34, y0, 0], [R * 0.26, y1, 0.02], [0, y1 + R * 0.35, 0]], false), { segs: 40 }),
  bladeRow(count, (s) => R * (0.2 + 0.8 * s), () => y0, (s) => y1 - 0.12 * (y1 - y0) * s, (s, v) => -2.3 * v - 0.35 * s, (s) => R * (0.052 - 0.016 * s), R * 0.012, 8, 24),
]

const turbine = (y: number, rDisk: number, rTip: number, count: number) => [
  revolve(
    filleted([[0, y - 0.022, 0], [rDisk * 0.35, y - 0.022, 0.006], [rDisk * 0.6, y - 0.008, 0.01], [rDisk, y - 0.016, 0.003], [rDisk, y + 0.016, 0.003], [rDisk * 0.6, y + 0.008, 0.01], [rDisk * 0.35, y + 0.022, 0.006], [0, y + 0.022, 0]], false),
    { segs: 72 },
  ),
  // Turbine blades are aerofoils: rounded and thick near the leading edge, thinner towards the trailing one
  bladeRow(
    count,
    (s) => rDisk * 0.95 + (rTip - rDisk * 0.95) * s,
    () => y - 0.02,
    () => y + 0.02,
    (s, v) => 0.2 * Math.sin(v * 2.4) * (1 - 0.25 * s),
    (s, v) => rDisk * (0.045 - 0.008 * s) * (0.4 + 0.6 * Math.sin(Math.PI * v ** 0.75)),
    rDisk * 0.008,
    4,
    12,
  ),
]

const shaft = (y0: number, y1: number, r: number) =>
  revolve(filleted([[0, y0, 0], [r, y0, 0.004], [r, y1, 0.004], [0, y1, 0]], false), { segs: 32 })

/** Perforated plate with coaxial injector tubes; `dir` = side the gas leaves on */
function injectorPlate(x: number, y: number, R: number, pitch: number, dir: 1 | -1) {
  const plate = revolve(filleted([[0, y - 0.008, 0], [R, y - 0.008, 0.002], [R, y + 0.008, 0.002], [0, y + 0.008, 0]], false), { x, segs: 72 })
  const out = [plate]
  for (let ring = 0; ring * pitch < R - pitch * 0.6; ring++) {
    const n = Math.max(1, ring * 6)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU
      const at: [number, number, number] = [x + ring * pitch * Math.sin(a), y - dir * 0.03, ring * pitch * Math.cos(a)]
      const r = pitch * 0.36
      out.push(turned([[r, 0, 0], [r, 0.048, 0.001], [r * 0.6, 0.048, 0.001], [r * 0.6, 0.02, 0], [0, 0.02, 0]], at, [0, dir, 0], 14))
    }
  }
  return merge(out)
}

const jacketIn = (y: number) => innerR(y) + LINER_T + RIB_H
const channelFloor = (y: number) => innerR(y) + LINER_T

function shellWelds(ys: number[]) {
  return ys.map((y) => {
    const cut = y > CUT.y0 && y < CUT.y1
    return weld(whole, 0, 0, y, outerR(y) + 0.02, 0.0055, cut ? c1 : 0, cut ? c0 + TAU : TAU)
  })
}

const builders: Record<PartId, () => Piece[]> = {
  inlets: () => [
    { geometry: castBody('inlets', 0.0072), finish: 'cast' },
    {
      geometry: finish(
        merge([
          flange(0, 0, 1.49, 0.118, 0.19, 0.036, 28, 0.0078),
          flange(S, 0, 1.345, 0.074, 0.128, 0.03, 18, 0.0068),
          weld(whole, 0, 0, 1.195, 0.3),
          weld(whole, S, 0, 1.145, 0.2, 0.005),
          ...[0.25, 0.75, 1.25, 1.75].map((q) =>
            turned(
              [[0.037, 0, 0], [0.037, 0.022, 0.004], [0.026, 0.026, 0.003], [0.026, 0.05, 0.004], [0.013, 0.05, 0.002], [0.013, 0.02, 0], [0, 0.02, 0]],
              [0.232 * Math.sin(q * Math.PI), 1.436, 0.232 * Math.cos(q * Math.PI)],
              [0, 1, 0],
            ),
          ),
          ...ports(0, [[0.35, 1.285, 0.01]]),
          ...ports(S, [[0.5, 1.25, 0.009]]),
        ]),
        fromBodies,
      ),
      finish: 'steel',
    },
  ],

  loxPump: () => [
    { geometry: castBody('loxPump', 0.0072, 0.02), finish: 'cast' },
    {
      geometry: finish(
        merge([
          
          weld(whole, 0, 0, 0.915, 0.3),
          ...ports(0, [[0.15, 1.15], [0.75, 0.965], [-0.55, 0.96, 0.011], [2.6, 1.15]]),
        ]),
        fromBodies,
      ),
      finish: 'steel',
    },
    {
      geometry: finish(merge([...impeller(1.0, 0.132, 0.1, 9), ...inducer(1.105, 1.19, 0.108, 4), shaft(0.86, 1.12, 0.03)]), inside),
      finish: 'rotor',
      spinX: 0,
      internal: true,
    },
  ],

  oxPreburner: () => [
    { geometry: castBody('oxPreburner', 0.0072, 0.02), finish: 'inconel' },
    {
      geometry: finish(
        merge([
          weld(whole, 0, 0, 0.625, 0.32),
          ...ports(0, [[0.05, 0.86, 0.015], [0.62, 0.835], [-0.6, 0.845, 0.011], [2.4, 0.84], [0.3, 0.69, 0.01], [-0.25, 0.69, 0.01]]),
        ]),
        fromBodies,
      ),
      finish: 'steel',
    },
    { geometry: finish(injectorPlate(0, 0.862, 0.165, 0.024, -1), inside), finish: 'copper', internal: true },
    { geometry: finish(merge([...turbine(0.705, 0.1, 0.158, 34), shaft(0.655, 0.86, 0.03)]), inside), finish: 'rotor', spinX: 0, internal: true },
  ],

  fuelPump: () => [
    { geometry: castBody('fuelPump', 0.007, 0.016), finish: 'cast' },
    {
      geometry: finish(
        merge([
          
          weld(whole, S, 0, 0.885, 0.2, 0.005),
          ...ports(S, [[0.3, 1.065, 0.011], [1.2, 0.89, 0.011], [2.2, 1.065, 0.011], [1.6, 0.71, 0.01]]),
        ]),
        fromBodies,
      ),
      finish: 'steel',
    },
    {
      geometry: finish(
        merge([...impeller(0.775, 0.094, 0.07, 9), ...impeller(0.945, 0.094, 0.07, 9), ...inducer(1.045, 1.12, 0.07, 4), shaft(0.69, 1.05, 0.02)]),
        insideSide,
      ),
      finish: 'rotor',
      spinX: S,
      internal: true,
    },
  ],

  fuelPreburner: () => [
    { geometry: castBody('fuelPreburner', 0.007, 0.016), finish: 'inconel' },
    {
      geometry: finish(
        merge([
          flange(S, 0, 0.385, 0.1, 0.164, 0.026, 28, 0.0058),
          weld(whole, S, 0, 0.675, 0.25, 0.005),
          weld(whole, S, 0, 0.085, 0.25, 0.005),
          ...ports(S, [[0.2, 0.3, 0.012], [1.1, 0.29, 0.011], [1.9, 0.3, 0.011], [0.95, 0.605, 0.01], [1.5, 0.03, 0.012]]),
          turned([[0.04, 0, 0], [0.034, 0.02, 0.006], [0.026, 0.024, 0.003], [0.026, 0.055, 0.005], [0, 0.055, 0]], [S, -0.07, 0], [0, -1, 0]),
          bolts(S, 0, -0.088, 0.032, 8, 0.0045, -1),
        ]),
        fromBodies,
      ),
      finish: 'steel',
    },
    { geometry: finish(injectorPlate(S, 0.02, 0.085, 0.019, 1), inside), finish: 'copper', internal: true },
    {
      geometry: finish(merge([...turbine(0.5, 0.068, 0.108, 30), shaft(0.44, 0.68, 0.02)]), insideSide),
      finish: 'rotor',
      spinX: S,
      internal: true,
    },
  ],

  mainChamber: () => [
    { geometry: castBody('mainChamber', 0.0075), finish: 'inconel' },
    {
      geometry: finish(
        merge([
          sector(channelFloor, outerR, CUT.y1, 0.455, 0, TAU, 14, 160, true),
          sector(jacketIn, outerR, SPLIT_Y, CUT.y1, c1, c0 + TAU, 60, 128),
        ]),
        hotShell,
      ),
      finish: 'cast',
    },
    {
      geometry: finish(
        merge([
          revolve(curveProfile(innerR, SPLIT_Y, CUT.y1, 60, true), { phi0: c1, phi1: c0 + TAU, segs: 128 }),
          revolve(curveProfile(innerR, CUT.y1, INJECTOR_Y, 14, true), { segs: 160 }),
        ]),
        gasSide,
      ),
      finish: 'liner',
    },
    { geometry: finish(injectorPlate(0, INJECTOR_Y - 0.012, CHAMBER_R - 0.002, 0.026, -1), () => ({ tempC: 900, ao: 0.75 })), finish: 'copper' },
    {
      geometry: finish(
        merge([...shellWelds([0.335, SPLIT_Y]), ...ports(0, [[0.1, 0.475, 0.012], [-0.5, 0.475, 0.012], [-1.3, 0.475, 0.012], [-2.2, 0.475, 0.012]])]),
        (x, y, z, i) => (y > 0.4 ? fromBodies(x, y, z, i) : hotShell(x, y, z, i)),
      ),
      finish: 'steel',
    },
  ],

  cooling: () => {
    const base = (x: number, y: number, z: number) => {
      const h = Math.min(1, Math.max(0, (Math.hypot(x, z) - channelFloor(y)) / RIB_H))
      // Hot liner at the channel floor, coolant temperature at the rib crown
      const cold = jacketTempC(y)
      return { tempC: cold + (1 - h) * (180 + 420 * Math.exp(-(((y - 0.05) / 0.4) ** 2))), ao: 0.42 + 0.55 * h }
    }
    return [
      { geometry: finish(ribbedWall(channelFloor, RIB_H, CUT.y0, CUT.y1, c0, c1, 40, 150), base), finish: 'copper' },
      {
        geometry: finish(revolve(curveProfile(innerR, CUT.y0, CUT.y1, 130, true), { phi0: c0, phi1: c1, segs: 60 }), gasSide),
        finish: 'liner',
      },
      {
        geometry: finish(
          merge([
            sector(jacketIn, outerR, CUT.y0, CUT.y1, c0, CUT.phi0, 130, 4),
            sector(jacketIn, outerR, CUT.y0, CUT.y1, CUT.phi1, c1, 130, 4),
          ]),
          (x, y, z, i) => ({ ...hotShell(x, y, z, i), tempC: jacketTempC(y), ao: 1 }),
        ),
        finish: 'steel',
      },
    ]
  },

  nozzle: () => {
    const lip = Array.from({ length: 21 }, (_, i) => {
      const a = -2.2 + (i / 20) * 4.6
      return { r: EXIT_R + 0.012 + 0.015 * Math.cos(a), y: EXIT_Y + 0.012 + 0.015 * Math.sin(a), nr: Math.cos(a), ny: Math.sin(a) }
    })
    return [
      {
        geometry: finish(
          merge([
            sector(jacketIn, outerR, CUT.y0, SPLIT_Y, c1, c0 + TAU, 120, 200),
            sector(channelFloor, outerR, EXIT_Y, CUT.y0, 0, TAU, 30, 256, true),
          ]),
          hotShell,
        ),
        finish: 'bell',
      },
      {
        geometry: finish(
          merge([
            revolve(curveProfile(innerR, CUT.y0, SPLIT_Y, 90, true), { phi0: c1, phi1: c0 + TAU, segs: 160 }),
            revolve(curveProfile(innerR, EXIT_Y, CUT.y0, 24, true), { segs: 200 }),
          ]),
          gasSide,
        ),
        finish: 'liner',
      },
      { geometry: finish(merge([revolve(lip, { segs: 256 }), ...shellWelds([-0.52, -0.98, -1.29])]), hotShell), finish: 'steel' },
    ]
  },

  manifolds: () => [
    { geometry: castBody('manifolds', 0.0078), finish: 'cast' },
    {
      geometry: finish(
        revolve(curveProfile((y) => seat(whole, [0, y, 0.8], [0, 0, -1])[2] + 0.0006, RING_Y - 0.075, RING_Y + 0.075, 48), { segs: 256 }),
        () => ({ tempC: -105 }),
      ),
      finish: 'cast',
    },
    {
      geometry: finish(
        merge([
          // Valve actuator caps
          turned([[0.054, 0, 0], [0.054, 0.018, 0.004], [0.04, 0.022, 0.003], [0.036, 0.075, 0.012], [0, 0.075, 0]], [-0.425, 0.935, -0.115], [-0.97, 0.26, 0]),
          turned([[0.04, 0, 0], [0.04, 0.013, 0.003], [0.029, 0.016, 0.003], [0.026, 0.052, 0.009], [0, 0.052, 0]], [0.38, 0.224, 0.28], [0.17, 0.11, 0.97]),
          turned([[0.039, 0, 0], [0.039, 0.013, 0.003], [0.028, 0.016, 0.003], [0.025, 0.052, 0.009], [0, 0.052, 0]], [0.42, 0.744, 0.31], [0.32, 0.13, 0.94]),
          ...ports(0, [[-1.1, 0.385, 0.011], [-2.0, 0.385, 0.011]]),
          ...ports(0, [[1.2, RING_Y, 0.012], [-1.3, RING_Y, 0.012], [0.0, RING_Y, 0.012]], 0.9),
        ]),
        fromBodies,
      ),
      finish: 'steel',
    },
  ],
}

export const buildPart = (id: PartId): Piece[] => builders[id]()
