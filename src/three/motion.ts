const query = window.matchMedia('(prefers-reduced-motion: reduce)')
export const reducedMotion = () => query.matches

/** Turbopump speed and combustion level: the test firing overrides the values derived from throttle */
export const rotorSpeed = (s: { turbo: number | null; throttle: number }) => s.turbo ?? 0.35 + 0.65 * s.throttle
