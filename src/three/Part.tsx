import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, type Group, type Mesh } from 'three'
import { useApp } from '../store'
import type { PartId } from '../types'
import { PART_VIEWS } from './layout'
import { createLookUniforms, metal, outlineMaterial, resolveLook, type Look } from './materials'
import { reducedMotion, rotorSpeed } from './motion'
import { buildPart, type Finish } from './parts'

/** A drag that ends over a part is not a click */
const MAX_CLICK_DRAG = 5
const LOOK_KEYS: (keyof Look)[] = ['solid', 'xray', 'thermal', 'glass', 'hover', 'cut']
const noRaycast = () => null

export function Part({ id }: { id: PartId }) {
  const pieces = useMemo(() => buildPart(id), [id])
  const look = useMemo(createLookUniforms, [])
  const group = useRef<Group>(null)
  const meshes = useRef<(Mesh | null)[]>([])
  const canvas = useThree((s) => s.gl.domElement)
  const outlined = useApp((s) => s.hovered === id && s.selected === null && s.viewMode !== 'xray')

  useEffect(() => () => pieces.forEach((p) => p.geometry.dispose()), [pieces])

  useFrame((_, delta) => {
    const s = useApp.getState()
    const target = resolveLook(s.viewMode, id, s.selected, s.hovered)
    const dt = Math.min(delta, 0.05)
    const still = reducedMotion()
    for (const k of LOOK_KEYS) {
      const u = look[k]
      u.value = still ? target[k] : MathUtils.damp(u.value, target[k], k === 'hover' ? 14 : 6, dt)
      if (Math.abs(u.value - target[k]) < 0.002) u.value = target[k]
    }
    const [ox, oy, oz] = PART_VIEWS[id].offset
    const out = s.selected === id ? 1 : 0
    const g = group.current
    if (g) {
      const f = still ? 1 : 1 - Math.exp(-5 * dt)
      g.position.x += (ox * out - g.position.x) * f
      g.position.y += (oy * out - g.position.y) * f
      g.position.z += (oz * out - g.position.z) * f
    }
    const spin = still ? 0 : rotorSpeed(s) * 14 * dt
    pieces.forEach((piece, i) => {
      const mesh = meshes.current[i]
      if (!mesh) return
      if (piece.spinX !== undefined) mesh.rotation.y += spin
      if (piece.internal) mesh.visible = look.solid.value > 0.02 && (look.xray.value > 0.02 || look.cut.value > 0.02)
      const cover = look.solid.value * (piece.finish === 'rotor' ? 1 : 1 - look.xray.value)
      const m = metal(id, piece.finish, look)
      m.transparent = cover < 0.999
      m.depthWrite = cover > 0.5
    })
  })

  const active = () => {
    const { selected } = useApp.getState()
    return selected === null || selected === id
  }
  const onPointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!active()) return
    e.stopPropagation()
    if (useApp.getState().selected === id) return
    useApp.getState().hover(id)
    canvas.style.cursor = 'pointer'
  }
  const onPointerOut = () => {
    if (useApp.getState().hovered === id) useApp.getState().hover(null)
    canvas.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!active()) return
    e.stopPropagation()
    if (e.delta > MAX_CLICK_DRAG || useApp.getState().selected === id) return
    useApp.getState().select(id)
    canvas.style.cursor = ''
  }

  return (
    <group ref={group} onPointerOver={onPointerOver} onPointerOut={onPointerOut} onClick={onClick}>
      {pieces.map((piece, i) => (
        <group key={i} position-x={piece.spinX ?? 0}>
          <mesh
            ref={(m) => { meshes.current[i] = m }}
            geometry={piece.geometry}
            material={metal(id, piece.finish as Finish, look)}
          />
          {!piece.internal && piece.finish !== 'liner' && (
            <mesh geometry={piece.geometry} material={outlineMaterial} visible={outlined} raycast={noRaycast} />
          )}
        </group>
      ))}
    </group>
  )
}
