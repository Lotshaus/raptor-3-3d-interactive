import { useEffect, useMemo, useRef, useState } from 'react'
import { computeEngine } from '../physics/engine'
import { useApp } from '../store'
import { startEngineSound, type EngineSound } from './engineSound'
import { T_END, T_START, eventAt, formatClock, sampleAt } from './sequence'
import './firing.css'

const UPDATE_MS = 40
const AMBIENT_C = 20
const W = 260
const H = 44
const x = (t: number) => ((t - T_START) / (T_END - T_START)) * W

interface Series {
  label: string
  unit: string
  max: number
  value: (t: number) => number
}

const SERIES: Series[] = [
  {
    label: 'Tah',
    unit: 'kN',
    max: 2600,
    value: (t) => {
      const s = sampleAt(t)
      return computeEngine(s.throttle).thrustKN * s.burn
    },
  },
  { label: 'Otáčky turbočerpadel', unit: '%', max: 106, value: (t) => sampleAt(t).turbo * 100 },
  {
    label: 'Teplota v komoře',
    unit: '°C',
    max: 3600,
    value: (t) => {
      const s = sampleAt(t)
      return AMBIENT_C + (computeEngine(s.throttle).chamberTempC - AMBIENT_C) * s.burn
    },
  },
]

function Chart({ series, t }: { series: Series; t: number }) {
  const points = useMemo(() => {
    const out: [number, number][] = []
    for (let s = T_START; s <= T_END + 1e-6; s += 0.1) out.push([s, H - (series.value(s) / series.max) * (H - 2)])
    return out
  }, [series])
  const y = H - (series.value(t) / series.max) * (H - 2)
  const drawn = points.filter(([s]) => s <= t).map(([s, v]) => `${x(s).toFixed(1)},${v.toFixed(1)}`)
  drawn.push(`${x(t).toFixed(1)},${y.toFixed(1)}`)
  return (
    <div className="fire-chart">
      <div className="fire-chart-head">
        <span>{series.label}</span>
        <span className="fire-value">
          {Math.round(series.value(t)).toLocaleString('cs-CZ')} {series.unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} className="fire-axis" />
        <line x1={x(0)} x2={x(0)} y1="0" y2={H} className="fire-zero" />
        <polyline points={drawn.join(' ')} className="fire-line" />
      </svg>
    </div>
  )
}

export function TestFire() {
  const t = useApp((s) => s.firingT)
  const [muted, setMuted] = useState(false)
  const sound = useRef<EngineSound | null>(null)
  const frame = useRef(0)
  const throttleBefore = useRef(1)

  const stop = () => {
    cancelAnimationFrame(frame.current)
    sound.current?.stop()
    sound.current = null
    if (useApp.getState().firingT !== null)
      useApp.setState({ firingT: null, burn: 1, turbo: null, throttle: throttleBefore.current })
  }

  useEffect(() => stop, [])

  const start = () => {
    throttleBefore.current = useApp.getState().throttle
    useApp.getState().reset()
    try {
      sound.current = startEngineSound(muted)
    } catch {
      sound.current = null // The firing works without audio too
    }
    const began = performance.now()
    let last = -Infinity
    const tick = (now: number) => {
      const time = T_START + Math.max(0, now - began) / 1000
      if (time >= T_END) return stop()
      if (now - last >= UPDATE_MS) {
        last = now
        const s = sampleAt(time)
        useApp.setState({ firingT: time, ...s })
        sound.current?.update(s.throttle, s.burn, s.turbo)
      }
      frame.current = requestAnimationFrame(tick)
    }
    useApp.setState({ firingT: T_START, ...sampleAt(T_START) })
    frame.current = requestAnimationFrame(tick)
  }

  const toggleMute = () => {
    sound.current?.setMuted(!muted)
    setMuted(!muted)
  }

  if (t === null)
    return (
      <button type="button" className="fire-start" onClick={start}>
        Testovací zážeh
      </button>
    )

  return (
    <section className="fire-panel" aria-label="Testovací zážeh">
      <div className="fire-clock">{formatClock(t)}</div>
      <p className="fire-event" role="status">
        {eventAt(t)}
      </p>
      {SERIES.map((s) => (
        <Chart key={s.label} series={s} t={t} />
      ))}
      <p className="fire-note">Ilustrativní průběh, přesné časování SpaceX nezveřejňuje.</p>
      <div className="fire-actions">
        <button type="button" onClick={toggleMute} aria-pressed={!muted}>
          {muted ? 'Zapnout zvuk' : 'Vypnout zvuk'}
        </button>
        <button type="button" onClick={stop}>
          Ukončit zážeh
        </button>
      </div>
    </section>
  )
}
