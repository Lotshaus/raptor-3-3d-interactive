import { describe, expect, it } from 'vitest'
import { T_END, T_START, eventAt, formatClock, sampleAt } from './sequence'

describe('test firing sequence', () => {
  it('is dark before ignition and after shutdown', () => {
    expect(sampleAt(T_START)).toEqual({ throttle: 0.2, burn: 0, turbo: 0 })
    expect(sampleAt(T_END)).toEqual({ throttle: 0.2, burn: 0, turbo: 0 })
  })
  it('spins the pumps before anything burns', () => {
    const s = sampleAt(-1)
    expect(s.turbo).toBeGreaterThan(0)
    expect(s.burn).toBe(0)
  })
  it('holds full thrust, then throttles to half', () => {
    expect(sampleAt(3)).toEqual({ throttle: 1, burn: 1, turbo: 1 })
    expect(sampleAt(8).throttle).toBe(0.5)
  })
  it('stays inside limits', () => {
    for (let t = T_START; t <= T_END; t += 0.05) {
      const s = sampleAt(t)
      expect(s.throttle).toBeGreaterThanOrEqual(0.2)
      expect(s.throttle).toBeLessThanOrEqual(1)
      expect(s.burn).toBeGreaterThanOrEqual(0)
      expect(s.burn).toBeLessThanOrEqual(1)
    }
  })
  it('formats the clock and names events', () => {
    expect(formatClock(-9.5)).toBe('T-10')
    expect(formatClock(0)).toBe('T+00')
    expect(eventAt(-10)).toContain('Předchlazení')
    expect(eventAt(3)).toBe('Plný tah')
  })
})
