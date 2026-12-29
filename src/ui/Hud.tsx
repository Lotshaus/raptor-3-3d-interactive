import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { TestFire } from '../firing/TestFire'
import { computeEngine } from '../physics/engine'
import { useApp } from '../store'
import { THERMAL_STOPS } from '../three/thermal'
import { PART_IDS } from '../types'
import type { EngineState, PartId, ViewMode } from '../types'
import { FLIGHTS, FLIGHTS_AS_OF } from './flights'
import { fmt } from './format'
import { PARTS, SOURCES } from './parts'
import type { Source } from './parts'
import { SpaceXLogo } from './SpaceXLogo'

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: 'pbr', label: 'PBR kov' },
  { id: 'xray', label: 'Rentgen' },
  { id: 'thermal', label: 'Teplotní mapa' },
]

export function Hud() {
  const selected = useApp((s) => s.selected)
  const viewMode = useApp((s) => s.viewMode)
  const throttle = useApp((s) => s.throttle)
  const firing = useApp((s) => s.firingT !== null)
  const reset = useApp((s) => s.reset)
  const engine = computeEngine(throttle)
  const flightsOpen = useApp((s) => s.flightsOpen)
  const setFlightsOpen = useApp((s) => s.setFlightsOpen)
  // One panel slot: a test firing wins, then a selected part, then the flight list.
  const part = firing ? null : selected
  const showFlights = flightsOpen && !selected && !firing

  useEffect(() => {
    if (selected || firing) setFlightsOpen(false)
  }, [selected, firing, setFlightsOpen])

  // Starting and ending the firing swaps the focused button for another one; do not lose the keyboard user.
  const wasFiring = useRef(false)
  useEffect(() => {
    if (firing !== wasFiring.current && document.activeElement === document.body)
      document.querySelector<HTMLElement>(firing ? '.fire-actions button' : '.fire-start')?.focus({ preventScroll: true })
    wasFiring.current = firing
  }, [firing])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      reset()
      setFlightsOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reset, setFlightsOpen])

  return (
    <div className="hud" data-panel={firing ? 'firing' : part || showFlights ? 'open' : 'closed'}>
      <Header
        flightsOpen={showFlights}
        firing={firing}
        onToggleFlights={() => {
          if (selected) reset()
          setFlightsOpen(!showFlights)
        }}
      />
      <PartList />
      {viewMode === 'thermal' && <ThermalLegend />}
      {part && <DetailPanel id={part} engine={engine} />}
      {showFlights && <FlightsPanel onClose={() => setFlightsOpen(false)} />}
      <Telemetry engine={engine} firing={firing} />
      <TestFire />
      <footer className="disclaimer">
        Neoficiální fanouškovský a edukační projekt – není spojeno se společností SpaceX. Všechny 3D modely,
        fyzikální zjednodušení a kód této aplikace byly vytvořeny pomocí umělé inteligence (AI).
      </footer>
    </div>
  )
}

interface HeaderProps {
  flightsOpen: boolean
  firing: boolean
  onToggleFlights: () => void
}

function Header({ flightsOpen, firing, onToggleFlights }: HeaderProps) {
  const viewMode = useApp((s) => s.viewMode)
  const setViewMode = useApp((s) => s.setViewMode)
  const pad = useApp((s) => s.pad)
  const setPad = useApp((s) => s.setPad)
  return (
    <header className="topbar">
      <SpaceXLogo />
      <div className="title">
        <h1>Raptor 3</h1>
        <p>Neoficiální fanouškovský projekt</p>
      </div>
      <button
        type="button"
        id="flights-button"
        className="flights-button"
        aria-label="Lety: Raptor 3 na Starshipu"
        aria-expanded={flightsOpen}
        disabled={firing}
        onClick={onToggleFlights}
      >
        Lety
      </button>
      <fieldset className="modes">
        <legend className="sr-only">Režim zobrazení</legend>
        {VIEW_MODES.map(({ id, label }) => (
          <label key={id}>
            <input
              type="radio"
              name="view-mode"
              className="sr-only"
              checked={viewMode === id}
              onChange={() => setViewMode(id)}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>
      <button type="button" className="pad-button" aria-label="Pohled z rampy (1:1)" aria-pressed={pad} onClick={() => setPad(!pad)}>
        <span className="wide">Pohled z rampy</span>
        <span className="narrow">Z rampy</span> (1:1)
      </button>
    </header>
  )
}

function PartList() {
  const selected = useApp((s) => s.selected)
  const hovered = useApp((s) => s.hovered)
  const select = useApp((s) => s.select)
  const hover = useApp((s) => s.hover)
  const buttons = useRef(new Map<PartId, HTMLButtonElement>())
  const previous = useRef<PartId | null>(null)

  useEffect(() => {
    if (selected) buttons.current.get(selected)?.scrollIntoView({ block: 'nearest', inline: 'center' })
    else if (previous.current) buttons.current.get(previous.current)?.focus()
    previous.current = selected
  }, [selected])

  return (
    <nav className="parts" aria-label="Části motoru">
      <ul>
        {PART_IDS.map((id) => (
          <li key={id}>
            <button
              type="button"
              ref={(el) => {
                if (el) buttons.current.set(id, el)
                else buttons.current.delete(id)
              }}
              aria-pressed={selected === id}
              data-hovered={hovered === id || undefined}
              onClick={() => select(id)}
              // Touch also fires pointerenter and would leave the part highlighted.
              onPointerEnter={(e) => e.pointerType === 'mouse' && hover(id)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && hover(null)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && hover(id)}
              onBlur={() => hover(null)}
            >
              {PARTS[id].name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function DetailPanel({ id, engine }: { id: PartId; engine: EngineState }) {
  const reset = useApp((s) => s.reset)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const part = PARTS[id]
  const usedSources = (Object.keys(SOURCES) as Source[]).filter((s) => part.facts.some((f) => f.source === s))

  useEffect(() => {
    body.current?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [id])

  return (
    <aside className="panel" aria-labelledby="panel-title">
      <div className="panel-head">
        <h2 id="panel-title" ref={heading} tabIndex={-1}>
          {part.name}
        </h2>
        <p lang="en">{part.en}</p>
      </div>
      {/* Focusable so the text can be scrolled with the keyboard. */}
      <div className="panel-body" ref={body} tabIndex={0} role="group" aria-label="Popis dílu">
        <h3>Co to je</h3>
        <p>{part.what}</p>
        <h3>Jaká fyzika tu probíhá</h3>
        {part.physics.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <h3>Hodnoty pro Raptor 3</h3>
        <dl>
          {part.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>
                {typeof fact.value === 'string' ? fact.value : fact.value(engine)}
                <small>{SOURCES[fact.source].short}</small>
              </dd>
            </div>
          ))}
        </dl>
        <p className="sources">
          {usedSources.map((s) => (
            <span key={s}>
              <b>{SOURCES[s].short}</b>: {SOURCES[s].long}
            </span>
          ))}
        </p>
        <h3>Co se zjednodušilo oproti Raptoru 2</h3>
        <p>{part.vsRaptor2}</p>
      </div>
      <button type="button" className="back" onClick={reset}>
        Zpět na celý motor
      </button>
    </aside>
  )
}

function FlightsPanel({ onClose }: { onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    return () => {
      // After closing, focus falls to body; if a part was selected instead, its panel already has it.
      setTimeout(() => {
        if (document.activeElement === document.body) document.getElementById('flights-button')?.focus()
      })
    }
  }, [])

  return (
    <aside className="panel" aria-labelledby="flights-title">
      <div className="panel-head">
        <h2 id="flights-title" ref={heading} tabIndex={-1}>
          Raptor 3 na Starshipu
        </h2>
        <p>{FLIGHTS_AS_OF}</p>
      </div>
      <div className="panel-body" tabIndex={0} role="group" aria-label="Přehled letů">
        <p className="lead">
          Starship generace V3 pohání 39 motorů Raptor: 33 v prvním stupni Super Heavy a 6 v lodi.
        </p>
        <ul className="flights">
          {FLIGHTS.map((f) => (
            <li key={f.name}>
              <h3>
                {f.name} <span>{f.date}</span>
              </h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="back" onClick={onClose}>
        Zavřít přehled letů
      </button>
    </aside>
  )
}

function Telemetry({ engine, firing }: { engine: EngineState; firing: boolean }) {
  const burn = useApp((s) => s.burn)
  const setThrottle = useApp((s) => s.setThrottle)
  const percent = Math.round(engine.throttle * 100)
  return (
    <section className="telemetry" aria-label="Telemetrie">
      <Gauge label="Tah motoru" value={engine.thrustKN * burn} max={FULL.thrustKN} unit="kN" extra={`${fmt(engine.thrustTf * burn)} tf`} />
      <Gauge label="Tlak v komoře" value={engine.chamberBar * burn} max={FULL.chamberBar} unit="bar" />
      <div className="throttle">
        <label htmlFor="throttle">Tah</label>
        <output htmlFor="throttle">{burn > 0 ? percent : 0} %</output>
        <input
          id="throttle"
          type="range"
          min={20}
          max={100}
          step={1}
          value={percent}
          disabled={firing}
          aria-valuetext={`${percent} procent, ${fmt(engine.thrustKN * burn)} kilonewtonů`}
          style={{ '--fill': `${((percent - 20) / 80) * 100}%` } as CSSProperties}
          onChange={(e) => setThrottle(Number(e.target.value) / 100)}
        />
        <div className="ticks" aria-hidden="true">
          {[20, 40, 60, 80, 100].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
      <Gauge label="Průtok" value={engine.massFlowKgS * burn} max={FULL.massFlowKgS} unit="kg/s" />
      <Gauge
        label="Rychlost výtoku"
        value={engine.exhaustVelocityMS * burn}
        max={4000}
        unit="m/s"
        title="V tomto zjednodušeném modelu na tahu nezávisí"
      />
    </section>
  )
}

const FULL = computeEngine(1)

interface GaugeProps {
  label: string
  value: number
  max: number
  unit: string
  extra?: string
  title?: string
}

function Gauge({ label, value, max, unit, extra, title }: GaugeProps) {
  // 260 degree arc, open at the bottom like the launch webcast dials
  const arc = 'M 15.27 87.51 A 54 54 0 1 1 98.73 87.51'
  return (
    <div className="gauge" title={title}>
      <svg viewBox="-1 -4 116 96" aria-hidden="true">
        <path d={arc} className="track" />
        <path d={arc} className="fill" pathLength={100} strokeDasharray={`${(value / max) * 100} 200`} />
      </svg>
      <p className="reading">
        <strong>{fmt(value)}</strong>
        <span>{unit}</span>
        {extra && <span>{extra}</span>}
      </p>
      <p className="gauge-label">{label}</p>
    </div>
  )
}

function ThermalLegend() {
  const min = THERMAL_STOPS[0]!.tempC
  const max = THERMAL_STOPS[THERMAL_STOPS.length - 1]!.tempC
  const at = (t: number) => ((t - min) / (max - min)) * 100
  const stops = THERMAL_STOPS.map((s) => `${s.color} ${at(s.tempC)}%`).join(', ')
  return (
    <div className="thermal" role="img" aria-label={`Barevná stupnice teplot od ${fmt(min)} do ${fmt(max)} stupňů Celsia a více`}>
      <div className="thermal-bar" style={{ background: `linear-gradient(to right, ${stops})` }} />
      <div className="thermal-scale">
        {[1000, 2000].map((t) => (
          <span key={t} className="mid" style={{ left: `${at(t)}%` }}>
            {fmt(t)}
          </span>
        ))}
        <span className="first">{fmt(min)} °C</span>
        <span className="last">{fmt(max)}+ °C</span>
      </div>
    </div>
  )
}
