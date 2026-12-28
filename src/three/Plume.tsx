import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BackSide, CylinderGeometry, DoubleSide, MathUtils, ShaderMaterial, type Mesh, type PointLight } from 'three'
import { computeEngine } from '../physics/engine'
import { useApp } from '../store'
import { revolve } from './geometry'
import { EXIT_R, EXIT_Y, INJECTOR_Y, innerR } from './layout'
import { fire } from './materials'
import { reducedMotion } from './motion'

const VOLUME_R = 0.95
const noRaycast = () => null

const gasProfile = () =>
  Array.from({ length: 91 }, (_, i) => {
    const y = EXIT_Y + (i / 90) * (INJECTOR_Y - 0.02 - EXIT_Y)
    return { r: innerR(y) * 0.95, y, nr: 1, ny: 0 }
  })

/** Exhaust plume, ray-marched through a bounding cylinder, plus the glowing gas inside the engine */
export function Plume() {
  const volume = useRef<Mesh>(null)
  const light = useRef<PointLight>(null)

  const { plume, gas, cylinder, gasGeometry } = useMemo(() => {
    const uniforms = { uTime: { value: 0 }, uLength: { value: 9 }, uSpacing: { value: 1.5 }, uPower: { value: 1 } }
    const plume = new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: BackSide,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vWorld;
        uniform float uTime, uLength, uSpacing, uPower;
        const int STEPS = 30;

        float wobble(vec3 p) {
          return sin(p.x * 9.0 + p.y * 5.0 + uTime * 23.0) * sin(p.z * 8.0 - p.y * 7.0 - uTime * 19.0)
               + 0.5 * sin(p.x * 17.0 - p.z * 13.0 + p.y * 14.0 + uTime * 41.0);
        }

        vec3 emission(vec3 p) {
          float d = ${EXIT_Y.toFixed(3)} - p.y;
          float z = d / uLength;
          float rr = length(p.xz);
          rr += wobble(p) * (0.006 + 0.05 * z);
          // The overexpanded jet is squeezed by the atmosphere, then mixes and widens
          float R = ${(EXIT_R - 0.02).toFixed(3)} - 0.14 * (1.0 - exp(-1.6 * d)) + 0.28 * z * z;
          float q = rr / R;
          float body = 1.0 - smoothstep(0.55, 1.05, q);
          float edge = exp(-pow((q - 0.86) / 0.15, 2.0));
          float fade = pow(max(0.0, 1.0 - z), 1.6);

          float cell = d / uSpacing;
          float n = floor(cell);
          float f = fract(cell);
          float decay = exp(-0.3 * n) * fade;
          // Rhombus where the oblique shocks cross, with a flat Mach disk in the first cells
          float rhomb = q / 0.52 + abs(f - 0.5) / 0.24;
          float diamond = (1.0 - smoothstep(0.1, 1.0, rhomb)) * decay;
          float shock = exp(-pow((q - 1.7 * abs(f - 0.5)) / 0.07, 2.0)) * body * decay;

          vec3 c = vec3(0.16, 0.20, 1.0) * edge * 0.95 * fade;
          c += mix(vec3(0.62, 0.34, 0.95), vec3(1.0, 0.44, 0.26), smoothstep(0.1, 0.6, z)) * body * 0.5 * fade;
          c += vec3(1.0, 0.62, 0.62) * shock * 0.9;
          c += vec3(1.0, 0.78, 0.66) * diamond * 7.0;
          c += vec3(1.0, 0.66, 0.5) * body * exp(-d * 5.0) * 1.6;
          return c;
        }

        void main() {
          vec3 rd = normalize(vWorld - cameraPosition);
          vec3 ro = cameraPosition;
          float top = ${EXIT_Y.toFixed(3)};
          // Entry point into the cylinder; the exit point is the back face being drawn
          float a = dot(rd.xz, rd.xz) + 1e-6;
          float b = dot(ro.xz, rd.xz);
          float c = dot(ro.xz, ro.xz) - ${(VOLUME_R * VOLUME_R).toFixed(4)};
          float h = sqrt(max(0.0, b * b - a * c));
          float t0 = (-b - h) / a;
          float iy = 1.0 / (abs(rd.y) < 1e-5 ? 1e-5 : rd.y);
          float ya = (top - ro.y) * iy;
          float yb = (top - uLength - ro.y) * iy;
          t0 = max(max(t0, min(ya, yb)), 0.0);
          float t1 = distance(vWorld, ro);
          float dt = max(0.0, t1 - t0) / float(STEPS);
          float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          vec3 sum = vec3(0.0);
          for (int i = 0; i < STEPS; i++) sum += emission(ro + rd * (t0 + (float(i) + jitter) * dt)) * dt;
          gl_FragColor = vec4(sum * uPower, 1.0);
        }`,
    })
    const gas = new ShaderMaterial({
      uniforms: { uPower: { value: 1 } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vN, vV;
        varying float vY;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalMatrix * normal; vV = -mv.xyz; vY = position.y;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN, vV;
        varying float vY;
        uniform float uPower;
        void main() {
          float ndv = abs(dot(normalize(vN), normalize(vV)));
          float x = clamp((0.05 - vY) / 1.6, 0.0, 1.0);
          vec3 c = mix(vec3(1.0, 0.72, 0.5) * 0.8, vec3(0.85, 0.3, 0.22) * 0.2, pow(x, 0.45));
          gl_FragColor = vec4(c * pow(ndv, 1.6) * uPower, 1.0);
        }`,
    })
    const cylinder = new CylinderGeometry(VOLUME_R, VOLUME_R, 1, 40, 1).translate(0, -0.5, 0)
    return { plume, gas, cylinder, gasGeometry: revolve(gasProfile(), { segs: 64 }) }
  }, [])

  useEffect(() => () => [plume, gas, cylinder, gasGeometry].forEach((r) => r.dispose()), [plume, gas, cylinder, gasGeometry])

  const dim = useRef({ plume: 1, gas: 0.3 })
  useFrame((_, delta) => {
    const s = useApp.getState()
    const e = computeEngine(s.throttle)
    const dt = Math.min(delta, 0.05)
    const still = reducedMotion()
    const isolated = s.selected === null ? 1 : s.selected === 'nozzle' ? 0.12 : 0.03
    const targets = {
      plume: isolated * (s.viewMode === 'thermal' ? 0.3 : 1),
      gas: (s.selected === null || s.selected === 'nozzle' || s.selected === 'mainChamber' ? 1 : 0.06) * (s.viewMode === 'xray' ? 0.42 : s.viewMode === 'thermal' ? 0.05 : 0.14),
    }
    for (const k of ['plume', 'gas'] as const)
      dim.current[k] = still ? targets[k] : MathUtils.damp(dim.current[k], targets[k], 5, dt)

    const u = plume.uniforms
    if (!still) u.uTime.value += dt
    const flicker = still ? 1 : 1 + 0.035 * Math.sin(u.uTime.value * 47) * Math.sin(u.uTime.value * 31)
    const power = e.plumeIntensity * s.burn * flicker
    u.uLength.value = Math.max(0.05, e.plumeLengthM * (0.25 + 0.75 * s.burn))
    u.uSpacing.value = e.machSpacingM
    u.uPower.value = power * dim.current.plume
    gas.uniforms.uPower.value = power * dim.current.gas
    // Dimmed when the chamber is open for inspection, otherwise the glare hides the injector
    fire.value = power * (s.selected === 'mainChamber' ? 0.3 : 1)
    if (s.selected === 'mainChamber' && s.viewMode === 'pbr') gas.uniforms.uPower.value *= 0.35
    if (volume.current) {
      volume.current.scale.y = u.uLength.value
      volume.current.visible = u.uPower.value > 0.002
    }
    if (light.current) light.current.intensity = 5 * power * dim.current.plume
  })

  return (
    <>
      <mesh ref={volume} geometry={cylinder} material={plume} position-y={EXIT_Y} raycast={noRaycast} frustumCulled={false} renderOrder={3} />
      <mesh geometry={gasGeometry} material={gas} raycast={noRaycast} renderOrder={1} />
      <pointLight ref={light} position={[0, EXIT_Y - 0.45, 0]} color="#ff9a78" distance={4} decay={2} />
    </>
  )
}
