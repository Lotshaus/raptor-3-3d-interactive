import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DataTexture, FloatType, NearestFilter,
  RGBAFormat, ShaderMaterial, Vector3, type Points,
} from 'three'
import { computeEngine } from '../physics/engine'
import { useApp } from '../store'
import type { PartId } from '../types'
import {
  CUT, DUCTS, EXIT_Y, FUEL_VOLUTE, INJECTOR_Y, LINER_T, LOX_VOLUTE, PART_VIEWS, RIB_H, RING_Y, SIDE_X, THROAT_Y,
  innerR, type TubePoint,
} from './layout'
import { reducedMotion } from './motion'

const SAMPLES = 64
type Row = [number, number, number, number]

interface Flow {
  /** path: x, y, z, tube radius. revolved: radius, y, 0, radial spread */
  rows: Row[]
  revolved?: 'fill' | 'channel'
  color: string
  size: number
  count: number
  speed: number
  alpha: number
  /** Combustion product: disappears when the engine is off */
  hot?: boolean
  parts: PartId[]
}

const S = SIDE_X
const pick = (pts: TubePoint[], k = 0.62): Row[] => pts.map((p) => [p.x, p.y, p.z, p.r * k])

/** Resample a polyline so that particles move at constant speed */
function even(rows: Row[]): Row[] {
  const curve = new CatmullRomCurve3(rows.map(([x, y, z]) => new Vector3(x, y, z)), false, 'centripetal')
  curve.arcLengthDivisions = 400
  return Array.from({ length: SAMPLES }, (_, i) => {
    const u = i / (SAMPLES - 1)
    const p = curve.getPointAt(u)
    const t = curve.getUtoTmapping(u, 0) * (rows.length - 1)
    const a = Math.min(rows.length - 2, Math.floor(t))
    return [p.x, p.y, p.z, rows[a][3] + (t - a) * (rows[a + 1][3] - rows[a][3])]
  })
}

/** Combustion gas sampled at equal time steps, so the spacing itself shows the acceleration */
function combustion(): Row[] {
  const speed = (y: number) =>
    y > THROAT_Y ? 0.16 + 0.44 * ((0.118 / innerR(y)) ** 2 - 0.34) / 0.66 : 0.6 + 0.9 * Math.min(1, (THROAT_Y - y) / 0.7)
  const ys = [INJECTOR_Y - 0.02]
  while (ys[ys.length - 1] > EXIT_Y) ys.push(ys[ys.length - 1] - speed(ys[ys.length - 1]) * 0.004)
  return Array.from({ length: SAMPLES }, (_, i) => {
    const y = Math.max(EXIT_Y, ys[Math.round((i / (SAMPLES - 1)) * (ys.length - 1))])
    return [innerR(y) * 0.93, y, 0, 1]
  })
}

const LOX = '#2f7dff'
const CH4 = '#a45cff'
const FLOWS: Flow[] = [
  {
    rows: even([[0, 1.52, 0, 0.09], [0, 1.3, 0, 0.09], [0, 1.12, 0, 0.07], ...pick(LOX_VOLUTE).slice(4), ...pick(DUCTS.loxMain).slice(2)]),
    color: LOX, size: 0.02, count: 900, speed: 0.2, alpha: 0.85, parts: ['inlets', 'loxPump', 'manifolds'],
  },
  { rows: even(pick(DUCTS.loxBranch)), color: LOX, size: 0.015, count: 220, speed: 0.3, alpha: 0.8, parts: ['manifolds', 'fuelPreburner'] },
  {
    rows: even([[S, 1.36, 0, 0.055], [S, 1.18, 0, 0.055], [S, 1.0, 0, 0.06], [S, 0.86, 0, 0.055], ...pick(FUEL_VOLUTE).slice(4), ...pick(DUCTS.ch4Down).slice(2)]),
    color: CH4, size: 0.017, count: 900, speed: 0.12, alpha: 0.9, parts: ['inlets', 'fuelPump', 'manifolds'],
  },
  {
    rows: Array.from({ length: SAMPLES }, (_, i): Row => {
      const y = RING_Y + (i / (SAMPLES - 1)) * (0.385 - RING_Y)
      return [innerR(y) + LINER_T + RIB_H * 0.55, y, 0, RIB_H * 0.35]
    }),
    revolved: 'channel', color: '#4fe3d0', size: 0.0125, count: 3400, speed: 0.22, alpha: 0.8, parts: ['cooling', 'manifolds'],
  },
  { rows: even(pick(DUCTS.ch4Warm)), color: '#4fe3d0', size: 0.014, count: 160, speed: 0.6, alpha: 0.8, parts: ['manifolds', 'fuelPreburner'] },
  {
    rows: even([[S, 0.03, 0, 0.06], [S, 0.2, 0, 0.1], [S, 0.38, 0, 0.08], [S - 0.02, 0.49, 0, 0.08], ...pick(DUCTS.hotGas, 0.75).slice(3), [0, 0.5, 0, 0.17]]),
    color: '#ff6a1c', size: 0.02, count: 900, speed: 0.45, alpha: 0.75, hot: true, parts: ['fuelPreburner', 'manifolds'],
  },
  {
    rows: even([[0, 0.85, 0, 0.14], [0, 0.76, 0, 0.19], [0, 0.66, 0, 0.14], [0, 0.56, 0, 0.17], [0, 0.48, 0, 0.18]]),
    color: '#ffd9a0', size: 0.02, count: 800, speed: 0.7, alpha: 0.55, hot: true, parts: ['oxPreburner', 'loxPump'],
  },
  { rows: combustion(), revolved: 'fill', color: '#ffb27a', size: 0.02, count: 2600, speed: 1.1, alpha: 0.5, hot: true, parts: ['mainChamber', 'nozzle'] },
]

const PITCH = (CUT.phi1 - CUT.phi0 + 0.14) / 40
const ROWS = FLOWS.length

export function Flows() {
  const points = useRef<Points>(null)
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)

  const { geometry, material, table } = useMemo(() => {
    const data = new Float32Array(SAMPLES * ROWS * 4)
    FLOWS.forEach((f, r) => f.rows.forEach((row, i) => data.set(row, (r * SAMPLES + i) * 4)))
    const table = new DataTexture(data, SAMPLES, ROWS, RGBAFormat, FloatType)
    table.magFilter = table.minFilter = NearestFilter
    table.needsUpdate = true

    const total = FLOWS.reduce((n, f) => n + f.count, 0)
    // x: row, y: phase, z: kind (0 path, 1 filled revolution, 2 cooling channel), w: brightness
    const info = new Float32Array(total * 4)
    const rand = new Float32Array(total * 3)
    let o = 0
    FLOWS.forEach((f, r) => {
      for (let i = 0; i < f.count; i++, o++) {
        info.set([r, Math.random(), f.revolved === 'fill' ? 1 : f.revolved === 'channel' ? 2 : 0, 0.5 + 0.5 * Math.random()], o * 4)
        if (f.revolved) {
          const phi = Math.random() * Math.PI * 2 - Math.PI
          const channel = CUT.phi0 - 0.07 + (Math.floor((phi - CUT.phi0) / PITCH) + 0.68) * PITCH
          rand.set([f.revolved === 'channel' ? channel : phi, Math.sqrt(Math.random()), Math.random() - 0.5], o * 3)
        } else {
          const v = new Vector3().randomDirection().multiplyScalar(Math.cbrt(Math.random()))
          rand.set([v.x, v.y, v.z], o * 3)
        }
      }
    })
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(rand, 3))
    geometry.setAttribute('info', new BufferAttribute(info, 4))

    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uTable: { value: table },
        uPhase: { value: new Array(ROWS).fill(0) },
        uAlpha: { value: new Array(ROWS).fill(0) },
        uSize: { value: FLOWS.map((f) => f.size) },
        uColor: { value: FLOWS.map((f) => new Color(f.color)) },
        uScale: { value: 1 },
        uDpr: { value: 1 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 info;
        uniform sampler2D uTable;
        uniform float uPhase[${ROWS}], uAlpha[${ROWS}], uSize[${ROWS}];
        uniform vec3 uColor[${ROWS}];
        uniform float uScale, uDpr;
        varying vec4 vColor;
        varying vec4 vShape; // xy: half axis of the streak, z: radius, w: sprite size, all in pixels
        vec3 place(vec4 q) {
          if (info.z < 0.5) return q.xyz + position * q.w;
          float r = info.z < 1.5 ? q.x * position.y : q.x + position.z * q.w;
          return vec3(r * sin(position.x), q.y, r * cos(position.x));
        }
        void main() {
          int row = int(info.x + 0.5);
          float t = fract(info.y + uPhase[row]);
          float s = t * ${(SAMPLES - 1).toFixed(1)};
          int i = int(floor(s));
          vec4 a = texelFetch(uTable, ivec2(i, row), 0);
          vec4 b = texelFetch(uTable, ivec2(min(i + 1, ${SAMPLES - 1}), row), 0);
          vec4 q = mix(a, b, s - float(i));
          vec4 mv = modelViewMatrix * vec4(place(q), 1.0);
          gl_Position = projectionMatrix * mv;
          float alpha = uAlpha[row] * info.w * smoothstep(0.0, 0.04, t) * smoothstep(1.0, 0.95, t);
          // Real size from afar, but never more than a few pixels, so close-ups stay sharp
          float px = uSize[row] * uScale * projectionMatrix[1][1] / -mv.z;
          float radius = clamp(px * 0.2, 0.75 * uDpr, 2.2 * uDpr);
          vec4 ahead = projectionMatrix * modelViewMatrix * vec4(place(q + (b - a)), 1.0);
          vec2 along = (ahead.xy / ahead.w - gl_Position.xy / gl_Position.w) * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], -1.0);
          float l = length(along);
          vShape = vec4(l > 1e-6 ? along / l * radius * 1.6 : vec2(0.0), radius, radius * 5.2 + 2.0);
          gl_PointSize = alpha < 0.004 ? 0.0 : vShape.w;
          if (alpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vColor = vec4(uColor[row], alpha);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 vColor;
        varying vec4 vShape;
        void main() {
          // Signed distance to a capsule lying along the flow, with a one pixel wide edge
          vec2 p = (gl_PointCoord - 0.5) * vShape.w;
          float k = clamp(dot(p, vShape.xy) / max(dot(vShape.xy, vShape.xy), 1e-6), -1.0, 1.0);
          float d = length(p - vShape.xy * k) - vShape.z;
          float a = clamp(0.5 - d, 0.0, 1.0);
          if (a <= 0.0) discard;
          float core = 0.7 + 0.5 * clamp(-d / vShape.z, 0.0, 1.0);
          gl_FragColor = vec4(vColor.rgb * a * vColor.a * core, 1.0);
        }`,
    })
    return { geometry, material, table }
  }, [])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      table.dispose()
    },
    [geometry, material, table],
  )

  useFrame((_, delta) => {
    const s = useApp.getState()
    const engine = computeEngine(s.throttle)
    const dt = Math.min(delta, 0.05)
    const u = material.uniforms
    const still = reducedMotion()
    u.uScale.value = (height * dpr) / 2
    u.uDpr.value = dpr
    const rate = s.turbo ?? engine.flowSpeed
    FLOWS.forEach((f, i) => {
      if (!still) u.uPhase.value[i] = (u.uPhase.value[i] + dt * f.speed * (0.15 + 0.85 * rate) * Math.min(1, rate * 8)) % 1
      const relevant = s.selected !== null && f.parts.includes(s.selected)
      let target = f.alpha
      if (s.viewMode === 'xray') target *= s.selected === null || relevant ? 1 : 0.12
      // In the full view the coolant is only a hint, otherwise it reads as noise on the copper
      else if (s.selected === null && f.revolved === 'channel') target *= 0.35
      else if (!relevant) target = 0
      const hot = f.hot ? s.burn : 1
      const key = u.uAlpha.value as number[]
      // Combustion level is applied after the fade so that ignition and cut-off stay in step with the plume
      fade[i] = still ? target : fade[i] + (target - fade[i]) * (1 - Math.exp(-6 * dt))
      key[i] = fade[i] * hot
    })
    if (points.current && s.selected) {
      const [x, y, z] = PART_VIEWS[s.selected].offset
      points.current.position.set(x, y, z)
    } else points.current?.position.set(0, 0, 0)
  })

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} raycast={() => null} renderOrder={2} />
}

const fade = new Float32Array(ROWS)
