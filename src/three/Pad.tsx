import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  LineBasicMaterial,
  MathUtils,
  MeshStandardMaterial,
  RepeatWrapping,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  type Group,
  type Material,
} from 'three'
import { useApp } from '../store'
import { bolts, filleted, merge, revolve } from './geometry'
import { ENGINE_HEIGHT, FLOOR_Y, HOME } from './layout'
import { reducedMotion } from './motion'
import { meshField, smin, tube, type Dist } from './sdf'

/** Opening of the flame duct under the nozzle; the exhaust leaves through it */
const DUCT_R = 0.86
const FLOOR_R = 15
const HUMAN = 1.75
const HUMAN_X = -1.3
/** The scale stands in the plane of the engine axis, so perspective does not falsify the readings */
const GRID = { x0: -2.2, x1: 1.55, top: 3.5, step: 0.5 }
const noRaycast = () => null

/** Mannequin of average height with feet at y = 0, facing +z. Built from the same field as the engine castings. */
function humanGeometry() {
  const p = (x: number, y: number, z: number, r: number) => ({ x, y, z, r })
  // Modelled for one side and mirrored through |x|
  const leg = tube([p(0.082, 0.9, 0, 0.09), p(0.09, 0.72, 0.006, 0.075), p(0.097, 0.5, 0.012, 0.054), p(0.102, 0.36, -0.012, 0.053), p(0.106, 0.1, -0.012, 0.037)]).d
  const foot = tube([p(0.112, 0.045, -0.035, 0.045), p(0.13, 0.034, 0.15, 0.034)]).d
  const arm = tube([p(0.172, 1.385, -0.005, 0.05), p(0.205, 1.24, -0.012, 0.044), p(0.226, 1.12, -0.014, 0.037), p(0.238, 0.99, 0.014, 0.036), p(0.243, 0.88, 0.04, 0.026)]).d
  const hand = tube([p(0.243, 0.85, 0.046, 0.03), p(0.236, 0.77, 0.062, 0.02)]).d
  const torso = tube([p(0, 1.31, 0, 0.15), p(0, 1.22, 0, 0.142), p(0, 1.14, 0, 0.13), p(0, 1.07, 0, 0.127), p(0, 1.0, 0, 0.138), p(0, 0.94, 0, 0.15)]).d
  const chest = tube([p(0, 1.39, 0, 0.1), p(0.135, 1.375, 0, 0.066)]).d
  const neck = tube([p(0, 1.42, -0.012, 0.08), p(0, 1.49, -0.006, 0.054), p(0, 1.58, 0.004, 0.05)]).d
  const FLAT = 0.66
  const d: Dist = (x0, y, z) => {
    const x = Math.abs(x0)
    let v = smin(torso(x, y, z / FLAT), chest(x, y, z / FLAT), 0.12) * FLAT
    v = smin(v, leg(x, y, z), 0.09)
    v = smin(v, arm(x, y, z), 0.05)
    v = smin(v, neck(x, y, z), 0.07)
    v = smin(v, smin(foot(x, y, z), leg(x, y, z), 0.03), 0.005)
    v = Math.min(v, smin(hand(x, y, z), arm(x, y, z), 0.02))
    // Head: ellipsoid whose crown is exactly at the nominal height
    const q = Math.hypot(x / 0.077, (y - (HUMAN - 0.118)) / 0.118, (z - 0.012) / 0.096)
    return smin(v, (q - 1) * 0.077, 0.03)
  }
  return meshField({ d, local: () => d }, [-0.36, -0.02, -0.2], [0.36, HUMAN + 0.03, 0.26], 0.011)
}

/** Concrete slab with panel joints; one tile covers 3 x 3 m */
function concrete() {
  const S = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const c = canvas.getContext('2d')!
  c.fillStyle = '#8b8e92'
  c.fillRect(0, 0, S, S)
  // Large soft stains drawn on all sides of the tile, so that it repeats without seams
  for (let i = 0; i < 70; i++) {
    const [x, y, r] = [Math.random() * S, Math.random() * S, 50 + Math.random() * 170]
    const tone = Math.random() < 0.5 ? '40,43,48' : '190,192,196'
    for (const dx of [-S, 0, S])
      for (const dy of [-S, 0, S]) {
        const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        g.addColorStop(0, `rgba(${tone},0.1)`)
        g.addColorStop(1, `rgba(${tone},0)`)
        c.fillStyle = g
        c.fillRect(0, 0, S, S)
      }
  }
  const px = c.getImageData(0, 0, S, S)
  for (let i = 0; i < px.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26 - (Math.random() < 0.004 ? 50 : 0)
    for (let k = 0; k < 3; k++) px.data[i + k] += n
  }
  c.putImageData(px, 0, 0)
  c.fillStyle = '#26282c'
  c.fillRect(0, 0, S, 4)
  c.fillRect(0, 0, 4, S)
  const t = new CanvasTexture(canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

function floorGeometry() {
  const g = new RingGeometry(DUCT_R + 0.02, FLOOR_R, 96, 40).rotateX(-Math.PI / 2)
  const p = g.getAttribute('position')
  const color = new Float32Array(p.count * 4)
  const uv = g.getAttribute('uv')
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    const r = Math.hypot(x, z)
    // Soot around the duct, and the slab fades into the dark studio
    const shade = 0.35 + 0.65 * MathUtils.smoothstep(r, DUCT_R, 2.6)
    color.set([shade, shade, shade, 1 - MathUtils.smoothstep(r, 3, FLOOR_R)], i * 4)
    uv.setXY(i, x / 3 + 0.5, z / 3 + 0.5)
  }
  g.setAttribute('color', new BufferAttribute(color, 4))
  return g
}

/** Steel frame of the duct with its inner wall */
const collarGeometry = () =>
  merge([
    revolve(filleted([[DUCT_R, -1.4, 0], [DUCT_R, 0.014, 0.004], [1.1, 0.014, 0.004], [1.1, -0.03, 0]], false), { segs: 96 }),
    bolts(0, 0, 0.014, 0.98, 32, 0.016),
  ])

const segments = (points: number[]) =>
  new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))

/** Dimension line with end ticks and extension lines */
function dimension(x: number, height: number, from: number) {
  const t = 0.045
  const out: number[] = [x, 0, 0, x, height, 0, from, height, 0, x + Math.sign(x - from) * 0.06, height, 0]
  for (const y of [0, height]) out.push(x - t, y - t, 0, x + t, y + t, 0)
  return out
}

const metres = (v: number, digits: number) => `${v.toFixed(digits).replace('.', ',')} m`

/** Text that always faces the camera, `h` metres tall */
function label(text: string, x: number, y: number, h: number, color: string, plate = false) {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')!
  const font = "500 88px 'Barlow Condensed', sans-serif"
  c.font = font
  canvas.width = Math.ceil(c.measureText(text).width) + 40
  canvas.height = 112
  c.font = font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (plate) {
    c.fillStyle = '#030405'
    c.fillRect(0, 0, canvas.width, canvas.height)
  }
  c.fillStyle = color
  c.fillText(text, canvas.width / 2, 60)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const sprite = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false }))
  sprite.scale.set((h * canvas.width) / canvas.height, h, 1)
  sprite.position.set(x, y, 0)
  sprite.renderOrder = 4
  sprite.raycast = noRaycast
  return sprite
}

function PadScene() {
  const group = useRef<Group>(null)
  const pad = useMemo(() => {
    const map = concrete()
    const base = { transparent: true, opacity: 0 }
    const floor = new MeshStandardMaterial({ ...base, map, bumpMap: map, bumpScale: 0.6, roughness: 0.82, metalness: 0, vertexColors: true, envMapIntensity: 0.55 })
    const steel = new MeshStandardMaterial({ ...base, color: '#5b626c', roughness: 0.42, metalness: 0.9, side: DoubleSide })
    const human = new MeshStandardMaterial({ ...base, color: '#c3cad3', roughness: 0.55, metalness: 0.05, envMapIntensity: 0.75 })
    const minor = new LineBasicMaterial({ ...base, color: '#4a5568' })
    const accent = new LineBasicMaterial({ ...base, color: '#38bdf8' })

    const grid: number[] = []
    for (let y = 0; y <= GRID.top + 1e-6; y += GRID.step) grid.push(GRID.x0, y, 0, GRID.x1, y, 0)
    for (const x of [GRID.x0, GRID.x1]) grid.push(x, 0, 0, x, GRID.top, 0)
    const labels = [
      label(metres(HUMAN, 2), HUMAN_X - 0.45, HUMAN + 0.13, 0.17, '#ffffff', true),
      label(metres(ENGINE_HEIGHT, 2), 1.15, ENGINE_HEIGHT + 0.16, 0.2, '#ffffff', true),
    ]
    for (let y = GRID.step; y <= GRID.top + 1e-6; y += GRID.step) labels.push(label(metres(y, 1), GRID.x0 - 0.17, y, 0.13, '#d5dae2'))

    return {
      labels,
      map,
      floor: { geometry: floorGeometry(), material: floor },
      collar: { geometry: collarGeometry(), material: steel },
      human: { geometry: humanGeometry(), material: human },
      grid: { geometry: segments(grid), material: minor },
      dims: { geometry: segments([...dimension(HUMAN_X - 0.45, HUMAN, HUMAN_X), ...dimension(1.15, ENGINE_HEIGHT, 0)]), material: accent },
    }
  }, [])
  const items = useMemo(() => [pad.floor, pad.collar, pad.human, pad.grid, pad.dims], [pad])
  const materials = useMemo<Material[]>(() => [...items.map((i) => i.material), ...pad.labels.map((l) => l.material)], [items, pad])

  useEffect(
    () => () => {
      items.forEach((i) => i.geometry.dispose())
      pad.labels.forEach((l) => l.material.map?.dispose())
      pad.map.dispose()
      materials.forEach((m) => m.dispose())
    },
    [items, pad, materials],
  )

  const shown = useRef(0)
  useFrame((_, delta) => {
    const s = useApp.getState()
    const target = s.pad && s.selected === null ? 1 : 0
    shown.current = reducedMotion() ? target : MathUtils.damp(shown.current, target, 4, Math.min(delta, 0.05))
    if (Math.abs(shown.current - target) < 0.005) shown.current = target
    if (group.current) group.current.visible = shown.current > 0
    for (const m of materials) m.opacity = shown.current
  })

  return (
    <group ref={group} position-y={FLOOR_Y} rotation-y={HOME.azimuth} visible={false}>
      <mesh {...pad.floor} raycast={noRaycast} renderOrder={-2} />
      <mesh {...pad.collar} raycast={noRaycast} renderOrder={-1} />
      <mesh {...pad.human} position-x={HUMAN_X} rotation-y={0.45} raycast={noRaycast} />
      <lineSegments {...pad.grid} raycast={noRaycast} />
      <lineSegments {...pad.dims} raycast={noRaycast} />
      {pad.labels.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </group>
  )
}

/** Launch pad with a 1:1 scale; built the first time it is needed */
export function Pad() {
  const used = useRef(false)
  const pad = useApp((s) => s.pad)
  used.current ||= pad
  return used.current ? <PadScene /> : null
}
