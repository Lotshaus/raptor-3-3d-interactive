// Illustrative start-up and shutdown sequence. SpaceX does not publish Raptor 3 timing;
// only the order of events follows the full-flow staged combustion cycle.

export const T_START = -10
export const T_END = 16

export interface FiringSample {
  throttle: number
  burn: number
  turbo: number
}

export const EVENTS: { t: number; label: string }[] = [
  { t: -10, label: 'Předchlazení motoru kryogenními pohonnými látkami' },
  { t: -3, label: 'Roztočení turbočerpadel' },
  { t: -1.6, label: 'Zážeh předspalovačů' },
  { t: -0.7, label: 'Zážeh hlavní komory' },
  { t: 0, label: 'Náběh na plný tah' },
  { t: 1, label: 'Plný tah' },
  { t: 6, label: 'Snížení tahu na 50 %' },
  { t: 9, label: 'Návrat na plný tah' },
  { t: 13, label: 'Vypnutí motoru' },
  { t: 14.5, label: 'Doběh turbočerpadel' },
]

type Key = readonly [t: number, value: number]

const THROTTLE: Key[] = [[-0.7, 0.2], [1, 1], [6, 1], [7.2, 0.5], [9, 0.5], [10.2, 1], [13, 1], [13.6, 0.2]]
const BURN: Key[] = [[-0.7, 0], [-0.2, 0.7], [0.4, 1], [13, 1], [13.9, 0]]
const TURBO: Key[] = [[-3, 0], [-1.6, 0.3], [0.8, 1], [6, 1], [7.2, 0.71], [9, 0.71], [10.2, 1], [13, 1], [16, 0]]

function interpolate(keys: Key[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i]
    if (t > t1) continue
    const [t0, v0] = keys[i - 1]
    const k = (t - t0) / (t1 - t0)
    return v0 + (v1 - v0) * k * k * (3 - 2 * k)
  }
  return keys[keys.length - 1][1]
}

export function sampleAt(t: number): FiringSample {
  return { throttle: interpolate(THROTTLE, t), burn: interpolate(BURN, t), turbo: interpolate(TURBO, t) }
}

export function eventAt(t: number): string {
  return (EVENTS.findLast((e) => t >= e.t) ?? EVENTS[0]).label
}

export function formatClock(t: number): string {
  const s = t < 0 ? Math.ceil(-t) : Math.floor(t)
  return `T${t < 0 ? '-' : '+'}${String(s).padStart(2, '0')}`
}
