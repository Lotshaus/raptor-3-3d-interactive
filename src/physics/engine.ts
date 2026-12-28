import type { EngineState } from '../types'

// Simplified steady-state model of a Raptor-class engine. What is left out on purpose:
// - Isp (and so exhaust velocity) is constant; a real engine loses some when throttled at sea level.
// - Chamber temperature and mixture ratio do not change with throttle.
// - The gas is ideal with one constant gamma; no reacting flow, no boundary layer.
// - Flow separation in the nozzle at low throttle is ignored.

export const G0 = 9.80665
/** Sea-level thrust published by SpaceX in May 2026. The older card from August 2024 said 280 tf. */
export const NOMINAL_TF = 250
/** Reached in a test in May 2023 (Musk); third parties estimate about 330 bar at 250 tf. */
export const NOMINAL_CHAMBER_BAR = 350
/**
 * SpaceX card, August 2024, which does not say sea level or vacuum. Third parties estimate about
 * 330 s at sea level; with that value the mass flow for 250 tf would be about 6 % higher.
 */
export const ISP_S = 350
/** Oxidiser to fuel mass ratio; general Raptor figure, not specific to Raptor 3 */
export const MIXTURE_RATIO = 3.6
export const CHAMBER_TEMP_C = 3300
export const GAMMA = 1.17
/** General figure for the sea-level Raptor, not specific to Raptor 3 */
export const AREA_RATIO = 34
export const EXIT_DIAMETER_M = 1.3
export const AMBIENT_BAR = 1.01325
export const MIN_THROTTLE = 0.2

// Prandtl-Pack was derived for modest Mach numbers and overshoots for a hot Mach 4 jet.
// Tuned by eye so that several diamonds fit into the visible plume; not a physical constant.
const DIAMOND_VISUAL_SCALE = 0.25

const areaRatioAt = (mach: number) =>
  ((2 / (GAMMA + 1)) * (1 + ((GAMMA - 1) / 2) * mach ** 2)) ** ((GAMMA + 1) / (2 * (GAMMA - 1))) / mach

/** Stagnation to static pressure ratio */
const pressureRatioAt = (mach: number) =>
  (1 + ((GAMMA - 1) / 2) * mach ** 2) ** (GAMMA / (GAMMA - 1))

/** Bisection on the supersonic branch, where the area ratio grows with Mach number. */
function solveSupersonicMach(areaRatio: number): number {
  let low = 1
  let high = 20
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2
    if (areaRatioAt(mid) < areaRatio) low = mid
    else high = mid
  }
  return (low + high) / 2
}

export const EXIT_MACH = solveSupersonicMach(AREA_RATIO)
export const EXIT_TEMP_C = (CHAMBER_TEMP_C + 273.15) / (1 + ((GAMMA - 1) / 2) * EXIT_MACH ** 2) - 273.15
export const THROAT_DIAMETER_M = EXIT_DIAMETER_M / Math.sqrt(AREA_RATIO)

/**
 * Prandtl-Pack shock cell length. It uses the jet Mach number after full expansion to ambient
 * pressure, not sqrt(pe/pa - 1), which is imaginary for the overexpanded jet at low throttle.
 */
function machSpacing(chamberBar: number): number {
  const jetMach = Math.sqrt(
    (2 / (GAMMA - 1)) * ((chamberBar / AMBIENT_BAR) ** ((GAMMA - 1) / GAMMA) - 1),
  )
  const jetDiameter = EXIT_DIAMETER_M * Math.sqrt(areaRatioAt(jetMach) / AREA_RATIO)
  return DIAMOND_VISUAL_SCALE * 1.306 * jetDiameter * Math.sqrt(jetMach ** 2 - 1)
}

export function computeEngine(requestedThrottle: number): EngineState {
  const throttle = Math.min(1, Math.max(MIN_THROTTLE, requestedThrottle))
  const thrustTf = NOMINAL_TF * throttle
  const thrustKN = thrustTf * G0
  const exhaustVelocityMS = ISP_S * G0
  const massFlowKgS = (thrustKN * 1000) / exhaustVelocityMS
  const ch4FlowKgS = massFlowKgS / (1 + MIXTURE_RATIO)
  // With a fixed throat, chamber pressure is proportional to mass flow and, at constant Isp, to throttle.
  const chamberBar = NOMINAL_CHAMBER_BAR * throttle

  return {
    throttle,
    thrustKN,
    thrustTf,
    chamberBar,
    ispS: ISP_S,
    massFlowKgS,
    loxFlowKgS: massFlowKgS - ch4FlowKgS,
    ch4FlowKgS,
    exhaustVelocityMS,
    chamberTempC: CHAMBER_TEMP_C,
    exitPressureBar: chamberBar / pressureRatioAt(EXIT_MACH),
    // Liquid speed in fixed pipes is proportional to mass flow.
    flowSpeed: throttle,
    machSpacingM: machSpacing(chamberBar),
    // Plume length and brightness are visual choices, not calculations.
    plumeLengthM: 3 + 6 * throttle,
    plumeIntensity: 0.25 + 0.75 * throttle,
  }
}
