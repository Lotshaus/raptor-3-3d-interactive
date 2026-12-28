import { Color, DataTexture, LinearFilter, RGBAFormat, HalfFloatType, DataUtils } from 'three'

/** Colour stops of the thermal view, ordered. The HUD legend and the shader LUT both read this. */
export const THERMAL_STOPS: { tempC: number; color: string }[] = [
  { tempC: -180, color: '#1a35ff' },
  { tempC: 0, color: '#12a5f0' },
  { tempC: 350, color: '#17c98a' },
  { tempC: 900, color: '#d9e021' },
  { tempC: 1700, color: '#ff9a1a' },
  { tempC: 2600, color: '#ff4a1f' },
  { tempC: 3100, color: '#ffc79e' },
  { tempC: 3400, color: '#ffffff' },
]

export const THERMAL_MIN = THERMAL_STOPS[0].tempC
export const THERMAL_MAX = THERMAL_STOPS[THERMAL_STOPS.length - 1].tempC

/** 1D lookup texture, linear in temperature. Interpolated in sRGB so it matches a CSS gradient. */
export function createThermalLut(): DataTexture {
  const size = 256
  const data = new Uint16Array(size * 4)
  const stops = THERMAL_STOPS.map((s) => ({ t: s.tempC, c: new Color(s.color).convertLinearToSRGB() }))
  const out = new Color()
  for (let i = 0; i < size; i++) {
    const t = THERMAL_MIN + (i / (size - 1)) * (THERMAL_MAX - THERMAL_MIN)
    let k = 0
    while (k < stops.length - 2 && t > stops[k + 1].t) k++
    const a = stops[k]
    const b = stops[k + 1]
    out.lerpColors(a.c, b.c, Math.min(1, (t - a.t) / (b.t - a.t))).convertSRGBToLinear()
    data.set([out.r, out.g, out.b, 1].map(DataUtils.toHalfFloat), i * 4)
  }
  const tex = new DataTexture(data, size, 1, RGBAFormat, HalfFloatType)
  tex.minFilter = tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}
