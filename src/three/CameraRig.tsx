import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three'
import type { OrbitControls as Controls } from 'three-stdlib'
import { useApp } from '../store'
import type { PartId } from '../types'
import { FLOOR_Y, HOME, PART_VIEWS } from './layout'
import { reducedMotion } from './motion'

interface Layout {
  part: PartId | null
  /** The test firing panel is open */
  firing: boolean
  /** The flight list is open */
  flights: boolean
  thermal: boolean
  /** Launch pad view */
  pad: boolean
}

const FOV = 26
/** Wide enough to stand a few metres from the engine and still see it whole */
const PAD_FOV = 58
const EYE_Y = FLOOR_Y + 1.65
const PAD_TILT = 0.075
/** Height of the scale including its top label */
const PAD_TOP = 3.6

/** Screen area left free by the HUD, in CSS pixels */
function freeArea(w: number, h: number, { part, firing, flights, thermal }: Layout) {
  const legend = thermal && !firing ? 56 : 0
  if (w < 768) return { left: 0, right: 0, top: 194, bottom: part || flights ? h * 0.55 : firing ? h * 0.5 : 260 + legend }
  return { left: w < 1000 ? 200 : 240, right: part || firing || flights ? Math.min(410, w * 0.4) : 0, top: 64, bottom: 170 + legend }
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

function goal(layout: Layout, w: number, h: number) {
  const { part, firing, pad } = layout
  const v = part
    ? PART_VIEWS[part]
    : pad
      ? { target: [-0.35 * Math.cos(HOME.azimuth), 0, 0.35 * Math.sin(HOME.azimuth)], half: [2, 2.3], offset: [0, 0, 0], ...HOME }
      : { target: [0.08, firing ? -0.75 : -0.36, 0], half: [firing ? 2.4 : 1.98, 0.82], offset: [0, 0, 0], ...HOME }
  const free = freeArea(w, h, layout)
  const freeW = Math.max(120, w - free.left - free.right)
  const freeH = Math.max(120, h - free.top - free.bottom)
  const fov = pad ? PAD_FOV : FOV
  const tan = Math.tan(MathUtils.degToRad(fov) / 2)
  let radius = Math.max((v.half[0] * h) / (tan * freeH), (v.half[1] * h) / (tan * freeW))
  let lift = 0
  if (pad) {
    // Step back until both the duct at the feet and the top of the scale fit, then centre them
    const focal = h / 2 / tan
    const below = (r: number) => focal * Math.tan(Math.atan(1.65 / (r - 0.9)) + PAD_TILT)
    const above = (r: number) => focal * Math.tan(Math.atan((PAD_TOP - 1.65) / r) - PAD_TILT)
    radius = Math.max(2.5, (v.half[1] * h) / (tan * freeW))
    while (radius < 12 && below(radius) + above(radius) > freeH) radius += 0.05
    lift = (below(radius) - above(radius)) / 2
  }
  // On the pad the camera stays at eye level at any distance and looks slightly up
  const targetY = pad ? EYE_Y + radius * Math.sin(PAD_TILT) : v.target[1] + v.offset[1]
  return {
    fov,
    target: new Vector3(v.target[0] + v.offset[0], targetY, v.target[2] + v.offset[2]),
    radius: MathUtils.clamp(radius, 1.2, 40),
    theta: v.azimuth,
    phi: Math.PI / 2 + (pad ? PAD_TILT : -v.elevation),
    // setViewOffset shifts the image without moving the orbit pivot off the part
    shiftX: w / 2 - (free.left + freeW / 2),
    shiftY: h / 2 - (free.top + freeH / 2) + lift,
  }
}

const offset = new Vector3()
const sph = new Spherical()

export function CameraRig() {
  const controls = useRef<Controls>(null)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const selected = useApp((s) => s.selected)
  const firing = useApp((s) => s.firingT !== null)
  const flights = useApp((s) => s.flightsOpen)
  const thermal = useApp((s) => s.viewMode === 'thermal')
  const pad = useApp((s) => s.pad && s.selected === null)
  const resetCount = useApp((s) => s.resetCount)
  const flight = useRef({ active: true, first: true, grabbed: false, x: 0, y: 0 })

  useEffect(() => {
    flight.current.active = true
    flight.current.grabbed = false
  }, [selected, firing, flights, pad, resetCount])

  useEffect(() => {
    if (!flight.current.grabbed) flight.current.active = true
  }, [size, thermal])

  useFrame((_, delta) => {
    const c = controls.current
    if (!c) return
    const f = flight.current
    const g = goal({ part: selected, firing, flights, thermal, pad }, size.width, size.height)
    const jump = f.first || reducedMotion()
    const k = jump ? 1 : 1 - Math.exp(-3.6 * Math.min(delta, 0.05))
    f.first = false

    f.x += (g.shiftX - f.x) * k
    f.y += (g.shiftY - f.y) * k
    camera.fov += (g.fov - camera.fov) * k
    camera.setViewOffset(size.width, size.height, f.x, f.y, size.width, size.height)

    // Nobody can look from under the slab
    c.maxPolarAngle = pad && !f.active ? Math.acos(MathUtils.clamp((FLOOR_Y + 0.2 - c.target.y) / c.getDistance(), -1, 1)) : Math.PI
    if (!f.active) return
    c.target.lerp(g.target, k)
    sph.setFromVector3(offset.copy(camera.position).sub(c.target))
    const dTheta = wrap(g.theta - sph.theta)
    const dPhi = g.phi - sph.phi
    const dR = g.radius - sph.radius
    sph.set(sph.radius + dR * k, sph.phi + dPhi * k, sph.theta + dTheta * k)
    camera.position.copy(c.target).add(offset.setFromSpherical(sph))
    c.update()
    if (Math.abs(dTheta) + Math.abs(dPhi) + Math.abs(dR) + c.target.distanceTo(g.target) < 0.004) f.active = false
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={!reducedMotion()}
      dampingFactor={0.08}
      enablePan={false}
      minDistance={0.9}
      maxDistance={pad ? 12 : 40}
      rotateSpeed={0.7}
      onStart={() => {
        flight.current.active = false
        flight.current.grabbed = true
      }}
    />
  )
}
