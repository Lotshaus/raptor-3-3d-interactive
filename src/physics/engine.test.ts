import { describe, expect, it } from 'vitest'
import { computeEngine } from './engine'

const sweep = Array.from({ length: 81 }, (_, i) => computeEngine((20 + i) / 100))

describe('computeEngine', () => {
  it('matches the nominal values at full throttle', () => {
    const s = computeEngine(1)
    expect(s.thrustTf).toBe(250)
    expect(s.thrustKN).toBeCloseTo(2451.7, 1)
    expect(s.chamberBar).toBe(350)
    expect(s.massFlowKgS).toBeCloseTo(714.3, 1)
    expect(s.exhaustVelocityMS).toBeCloseTo(3432.3, 1)
    expect(s.exitPressureBar).toBeGreaterThan(0.6)
    expect(s.exitPressureBar).toBeLessThan(1.4)
  })

  it('grows with throttle', () => {
    const keys = [
      'thrustKN', 'chamberBar', 'massFlowKgS', 'exitPressureBar',
      'flowSpeed', 'machSpacingM', 'plumeLengthM', 'plumeIntensity',
    ] as const
    for (const key of keys)
      for (let i = 1; i < sweep.length; i++) expect(sweep[i]![key]).toBeGreaterThan(sweep[i - 1]![key])
  })

  it('clamps throttle to 20-100 %', () => {
    expect(computeEngine(0)).toEqual(computeEngine(0.2))
    expect(computeEngine(5)).toEqual(computeEngine(1))
  })

  it('splits the flow without losing mass and at the right ratio', () => {
    for (const s of sweep) {
      expect(s.loxFlowKgS + s.ch4FlowKgS).toBeCloseTo(s.massFlowKgS, 9)
      expect(s.loxFlowKgS / s.ch4FlowKgS).toBeCloseTo(3.6, 9)
    }
  })

  it('stays finite and positive, with several diamonds in the plume', () => {
    for (const s of sweep) {
      for (const value of Object.values(s)) {
        expect(Number.isFinite(value)).toBe(true)
        expect(value).toBeGreaterThan(0)
      }
      expect(s.plumeLengthM / s.machSpacingM).toBeGreaterThan(3)
    }
  })
})
