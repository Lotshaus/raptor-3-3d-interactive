import { Bvh, Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useState } from 'react'
import { useApp } from '../store'
import type { PartId } from '../types'
import { CameraRig } from './CameraRig'
import { Flows } from './Flows'
import { outlineMaterial } from './materials'
import { Pad } from './Pad'
import { Part } from './Part'
import { Plume } from './Plume'

/** Dark studio: long strip boxes give the metal its highlights, a dim fill keeps it from going black */
function Studio() {
  return (
    <Environment resolution={512} frames={1}>
      <color attach="background" args={['#0b0d11']} />
      <Lightformer form="rect" intensity={5} color="#ffffff" position={[-6, 1, 5]} scale={[1.6, 14, 1]} />
      <Lightformer form="rect" intensity={1.1} color="#cfdcf2" position={[-7, 0, -1]} scale={[6, 14, 1]} />
      <Lightformer form="rect" intensity={3.2} color="#fff2e2" position={[7, 2, 2.5]} scale={[1.1, 12, 1]} />
      <Lightformer form="rect" intensity={0.55} color="#dfe6f2" position={[2.5, 1, 8]} scale={[5, 9, 1]} />
      <Lightformer form="rect" intensity={6} color="#dce8ff" position={[5, 1, -6]} scale={[1, 14, 1]} />
      <Lightformer form="rect" intensity={4} color="#dce8ff" position={[-4, 1, -7]} scale={[0.8, 14, 1]} />
      <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 8, 1]} rotation-x={Math.PI / 2} scale={[7, 3, 1]} />
      <Lightformer form="circle" intensity={0.8} color="#ff8a5c" position={[0, -7, 0]} rotation-x={-Math.PI / 2} scale={4} />
    </Environment>
  )
}

function Effects() {
  const thermal = useApp((s) => s.viewMode === 'thermal')
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1.9} luminanceSmoothing={0.4} intensity={0.85} radius={0.72} />
      {/* The thermal view must match the legend in the HUD, so it bypasses the filmic curve */}
      <ToneMapping mode={thermal ? ToneMappingMode.LINEAR : ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

function OutlineSize() {
  const size = useThree((s) => s.size)
  useEffect(() => {
    outlineMaterial.uniforms.uResolution.value.set(size.width, size.height)
  }, [size])
  return null
}

const BUILD_ORDER: PartId[] = ['nozzle', 'cooling', 'mainChamber', 'oxPreburner', 'loxPump', 'inlets', 'fuelPreburner', 'fuelPump', 'manifolds']

/** Parts are meshed one per frame, so the page stays responsive while the engine assembles itself */
function Engine() {
  const [built, setBuilt] = useState(1)
  useFrame(() => {
    if (built < BUILD_ORDER.length) setBuilt(built + 1)
  })
  return (
    <Bvh firstHitOnly enabled={built === BUILD_ORDER.length}>
      {BUILD_ORDER.slice(0, built).map((id) => (
        <Part key={id} id={id} />
      ))}
    </Bvh>
  )
}

export function Scene() {
  return (
    <Canvas
      style={{ position: 'fixed', inset: 0, background: '#030405' }}
      dpr={[1, 2]}
      camera={{ fov: 26, near: 0.1, far: 80, position: [3.5, 0, 9] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      fallback={<p>Prohlížeč nepodporuje WebGL, 3D model proto nelze zobrazit.</p>}
    >
      <color attach="background" args={['#030405']} />
      <Studio />
      <directionalLight position={[-3, 5, 6]} intensity={0.7} />
      <Engine />
      <Flows />
      <Plume />
      <Pad />
      <CameraRig />
      <OutlineSize />
      <Effects />
    </Canvas>
  )
}
