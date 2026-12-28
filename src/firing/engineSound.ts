// Rocket sound synthesised with Web Audio: filtered noise for the jet, a sub-bass
// oscillator for the rumble and a quiet whine that follows the turbopumps.

export interface EngineSound {
  update: (throttle: number, burn: number, turbo: number) => void
  setMuted: (muted: boolean) => void
  stop: () => void
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let brown = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    brown = (brown + 0.02 * white) / 1.02
    // Sparse sharp peaks give the crackle of a supersonic jet
    const crackle = Math.random() < 0.0006 ? white * 0.8 : 0
    data[i] = brown * 3 + white * 0.08 + crackle
  }
  return buffer
}

/** Must be called from a user gesture, otherwise browsers keep the context suspended. */
export function startEngineSound(muted: boolean): EngineSound {
  const ctx = new AudioContext()
  void ctx.resume()

  const master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.5
  const limiter = ctx.createDynamicsCompressor()
  master.connect(limiter).connect(ctx.destination)

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer(ctx)
  noise.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 120
  const jet = ctx.createGain()
  jet.gain.value = 0
  noise.connect(filter).connect(jet).connect(master)

  const sub = ctx.createOscillator()
  sub.frequency.value = 38
  const subGain = ctx.createGain()
  subGain.gain.value = 0
  sub.connect(subGain).connect(master)

  const whine = ctx.createOscillator()
  whine.type = 'triangle'
  whine.frequency.value = 90
  const whineGain = ctx.createGain()
  whineGain.gain.value = 0
  whine.connect(whineGain).connect(master)

  noise.start()
  sub.start()
  whine.start()

  let stopped = false
  const glide = (param: AudioParam, value: number) => param.setTargetAtTime(value, ctx.currentTime, 0.06)

  return {
    update(throttle, burn, turbo) {
      if (stopped) return
      const power = burn * (0.35 + 0.65 * throttle)
      glide(jet.gain, power * 0.9)
      glide(filter.frequency, 120 + power * 1500)
      glide(subGain.gain, power * 0.35)
      glide(whine.frequency, 90 + turbo * 1300)
      glide(whineGain.gain, turbo * 0.03)
    },
    setMuted(value) {
      if (!stopped) glide(master.gain, value ? 0 : 0.5)
    },
    stop() {
      if (stopped) return
      stopped = true
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
      window.setTimeout(() => void ctx.close(), 500)
    },
  }
}
