// Shared contract between the 3D scene, the physics model and the HUD.

export const PART_IDS = [
  'inlets',
  'fuelPump',
  'loxPump',
  'fuelPreburner',
  'oxPreburner',
  'mainChamber',
  'cooling',
  'nozzle',
  'manifolds',
] as const

export type PartId = (typeof PART_IDS)[number]

export type ViewMode = 'pbr' | 'xray' | 'thermal'

export interface EngineState {
  /** 0.2 to 1 */
  throttle: number
  thrustKN: number
  thrustTf: number
  chamberBar: number
  /** Sea-level-to-vacuum reference value used by the model, seconds */
  ispS: number
  massFlowKgS: number
  loxFlowKgS: number
  ch4FlowKgS: number
  exhaustVelocityMS: number
  chamberTempC: number
  /** Static pressure at the nozzle exit, bar */
  exitPressureBar: number
  /** 0..1 multiplier for the speed of the flow particles */
  flowSpeed: number
  /** Distance between Mach diamonds, in scene units (metres) */
  machSpacingM: number
  /** Visible plume length, in scene units (metres) */
  plumeLengthM: number
  /** 0..1 brightness of plume and diamonds */
  plumeIntensity: number
}
