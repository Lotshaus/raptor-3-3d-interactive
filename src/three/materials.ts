import {
  AddEquation, BackSide, CustomBlending, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter,
  MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, RepeatWrapping, ShaderMaterial, Vector2,
  type IUniform,
} from 'three'
import type { PartId, ViewMode } from '../types'
import { PART_VIEWS } from './layout'
import type { Finish } from './parts'
import { THERMAL_MAX, THERMAL_MIN, createThermalLut } from './thermal'

/** What a part should look like; the single place where mode, selection and hover meet */
export interface Look {
  /** 1 = opaque metal, 0 = ghost */
  solid: number
  xray: number
  thermal: number
  /** Brightness of the translucent shell */
  glass: number
  hover: number
  /** Opening of the inspection cut */
  cut: number
}

export function resolveLook(mode: ViewMode, part: PartId, selected: PartId | null, hovered: PartId | null): Look {
  const ghost = selected !== null && selected !== part
  return {
    solid: ghost ? 0 : 1,
    xray: mode === 'xray' ? 1 : 0,
    thermal: mode === 'thermal' ? 1 : 0,
    glass: ghost ? 0.16 : selected === part ? 1.25 : 1,
    hover: hovered === part && !ghost ? 1 : 0,
    cut: selected === part && mode !== 'xray' && PART_VIEWS[part].cut ? 1 : 0,
  }
}

export type LookUniforms = Record<keyof Look, IUniform<number>>

export const createLookUniforms = (): LookUniforms => ({
  solid: { value: 1 }, xray: { value: 0 }, thermal: { value: 0 }, glass: { value: 1 }, hover: { value: 0 }, cut: { value: 0 },
})

interface FinishSpec {
  color: string
  metalness: number
  roughness: number
  /** Normal strength of cast grain and of the horizontal print layers */
  grain: number
  layers: number
  /** Extra shader feature */
  define?: 'BELL' | 'FIRE' | 'CORE'
  env?: number
}

const FINISHES: Record<Finish, FinishSpec> = {
  cast: { color: '#c9cbcf', metalness: 0.94, roughness: 0.29, grain: 0.045, layers: 0.06 },
  inconel: { color: '#b3a89c', metalness: 0.93, roughness: 0.32, grain: 0.055, layers: 0.07 },
  bell: { color: '#cfd0d3', metalness: 0.95, roughness: 0.24, grain: 0.03, layers: 0.03, define: 'BELL' },
  steel: { color: '#dcdde0', metalness: 0.95, roughness: 0.18, grain: 0.0, layers: 0.03 },
  copper: { color: '#e8895a', metalness: 0.95, roughness: 0.27, grain: 0.02, layers: 0.03 },
  liner: { color: '#a9775a', metalness: 0.9, roughness: 0.34, grain: 0.03, layers: 0.03, define: 'FIRE' },
  rotor: { color: '#d8d2c8', metalness: 0.93, roughness: 0.22, grain: 0.0, layers: 0.0, define: 'CORE' },
}

/** Tileable value noise with octaves */
function noise(size: number, base: number, octaves: number, seed: number, stretch = 1): Float32Array {
  const out = new Float32Array(size * size)
  let rng = seed
  const rand = () => ((rng = (rng * 16807) % 2147483647) - 1) / 2147483646
  for (let o = 0, amp = 0.5; o < octaves; o++, amp *= 0.55) {
    const ny = base << o
    const nx = Math.max(1, Math.round(ny / stretch))
    const grid = Float32Array.from({ length: nx * ny }, rand)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x / size) * nx
        const v = (y / size) * ny
        const i = Math.floor(u)
        const j = Math.floor(v)
        const fu = (u - i) ** 2 * (3 - 2 * (u - i))
        const fv = (v - j) ** 2 * (3 - 2 * (v - j))
        const g = (a: number, b: number) => grid[(a % nx) + nx * (b % ny)]
        const top = g(i, j) + (g(i + 1, j) - g(i, j)) * fu
        const bot = g(i, j + 1) + (g(i + 1, j + 1) - g(i, j + 1)) * fu
        out[y * size + x] += amp * (top + (bot - top) * fv)
      }
  }
  return out
}

/** RG: cast-grain slope, B: slope across brushed / printed lines, A: roughness mottling */
function createSurfaceMap(): DataTexture {
  const n = 256
  const grain = noise(n, 24, 3, 7)
  const lines = noise(n, 64, 2, 91, 32)
  const mottle = noise(n, 4, 5, 1234)
  const data = new Uint8Array(n * n * 4)
  const at = (a: Float32Array, x: number, y: number) => a[((y + n) % n) * n + ((x + n) % n)]
  const pack = (v: number) => Math.max(0, Math.min(255, Math.round(128 + v * 127)))
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      data.set(
        [
          pack((at(grain, x + 1, y) - at(grain, x - 1, y)) * 4),
          pack((at(grain, x, y + 1) - at(grain, x, y - 1)) * 4),
          pack((at(lines, x, y + 1) - at(lines, x, y - 1)) * 2),
          Math.round(Math.min(1, at(mottle, x, y)) * 255),
        ],
        (y * n + x) * 4,
      )
  const tex = new DataTexture(data, n, n)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = LinearFilter
  tex.minFilter = LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

const surfaceMap = createSurfaceMap()
const thermalLut = createThermalLut()
/** Brightness of the hot gas seen on the gas side of chamber and nozzle; written by the plume every frame */
export const fire: IUniform<number> = { value: 1 }

const VERTEX_HEAD = /* glsl */ `
attribute vec4 aData;
varying vec4 vData;
varying vec3 vObj;
varying vec3 vObjN;
`

const FRAGMENT_HEAD = /* glsl */ `
#ifndef USE_NORMALMAP_OBJECTSPACE
uniform mat3 normalMatrix;
#endif
varying vec4 vData;
varying vec3 vObj;
varying vec3 vObjN;
uniform sampler2D uSurface;
uniform sampler2D uLut;
uniform vec2 uRelief;
uniform vec2 uCutAxis;
uniform float uSolid, uXray, uThermal, uGlass, uHover, uCut, uFire;

vec3 thermalColor(float t) {
  return texture2D(uLut, vec2((t - ${THERMAL_MIN.toFixed(1)}) / ${(THERMAL_MAX - THERMAL_MIN).toFixed(1)}, 0.5)).rgb;
}
`

function patch(material: MeshStandardMaterial, spec: FinishSpec, look: LookUniforms, cut: { phi: number; x: number }) {
  if (spec.define) material.defines = { ...material.defines, [spec.define]: '' }
  // All finishes share one patch and differ by defines, which are already part of the cache key.
  material.customProgramCacheKey = () => 'raptor-metal'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uSolid: look.solid, uXray: look.xray, uThermal: look.thermal, uGlass: look.glass, uHover: look.hover, uCut: look.cut,
      uFire: fire,
      uSurface: { value: surfaceMap },
      uLut: { value: thermalLut },
      uRelief: { value: new Vector2(spec.grain, spec.layers) },
      uCutAxis: { value: new Vector2(cut.phi, cut.x) },
    })
    shader.vertexShader = (VERTEX_HEAD + shader.vertexShader).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vData = aData; vObj = position; vObjN = normal;`,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        #ifndef CORE
        if (uCut > 0.001) {
          float a = atan(vObj.x - uCutAxis.y, vObj.z) - uCutAxis.x;
          a = abs(mod(a + PI, 2.0 * PI) - PI);
          if (a < uCut * 0.95) discard;
        }
        if (!gl_FrontFacing && (uXray > 0.5 || uSolid < 0.5)) discard;
        #endif`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 triW = pow(abs(normalize(vObjN)), vec3(4.0));
        triW /= triW.x + triW.y + triW.z;
        vec4 sx = texture2D(uSurface, vObj.zy * 9.0);
        vec4 sy = texture2D(uSurface, vObj.xz * 9.0);
        vec4 sz = texture2D(uSurface, vObj.xy * 9.0);
        float mottle = dot(vec3(sx.a, sy.a, sz.a), triW);
        // Heat tint of oxidised alloy: straw, bronze, then violet-blue
        float ht = clamp(vData.w * (0.75 + 0.6 * mottle), 0.0, 1.0);
        vec3 tint = mix(vec3(1.0), vec3(1.0, 0.82, 0.58), smoothstep(0.05, 0.4, ht));
        tint = mix(tint, vec3(0.80, 0.56, 0.46), smoothstep(0.38, 0.62, ht));
        tint = mix(tint, vec3(0.50, 0.50, 0.72), smoothstep(0.62, 0.95, ht));
        diffuseColor.rgb *= tint * (0.95 + 0.1 * mottle);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = clamp(roughness * (0.82 + 0.36 * mottle), 0.08, 1.0);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 g = triW.x * vec3(0.0, sx.g, sx.r) + triW.y * vec3(sy.r, 0.0, sy.g) + triW.z * vec3(sz.r, sz.g, 0.0);
          g = (g - vec3(triW.y + triW.z, triW.x + triW.z, triW.x + triW.y) * 0.502) * 2.0 * uRelief.x;
          float ang = atan(vObj.x, vObj.z);
          vec3 on = normalize(vObjN);
          // Lines run around the engine; the seam of atan sits at the back
          float line = (texture2D(uSurface, vec2(ang * 0.4775, vObj.y * 4.0)).b - 0.502) * 2.0;
          g.y += line * uRelief.y * (1.0 - on.y * on.y);
          #ifdef BELL
          float rib = ang * 260.0;
          float w = 1.0 - smoothstep(0.6, 2.2, fwidth(rib));
          g += vec3(cos(ang), 0.0, -sin(ang)) * sin(rib) * 0.13 * w;
          #endif
          normal = normalize(normal - normalMatrix * (g - on * dot(g, on)) * faceDirection);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight *= mix(0.16, 1.0, vData.z);
        #ifdef FIRE
        float heat = smoothstep(700.0, 3300.0, vData.x);
        outgoingLight += uFire * (vec3(1.0, 0.30, 0.09) * heat * 0.4 + vec3(1.0, 0.72, 0.5) * pow(heat, 5.0) * 0.45);
        #endif
        // Reflections stay under the bloom threshold; only the plume and gas glow exceed it
        #ifndef FIRE
        outgoingLight = min(outgoingLight, vec3(1.9));
        #endif
        #ifndef CORE
        // Back faces seen through the inspection cut are the sectioned wall
        if (uCut > 0.001 && !gl_FrontFacing) outgoingLight = vec3(0.34, 0.12, 0.05);
        #endif
        float t = mix(vData.x, vData.y, pow(1.0 - ndv, 1.4));
        vec3 thermal = thermalColor(t) * mix(0.5, 1.0, vData.z) * (0.42 + 0.58 * ndv);
        outgoingLight = mix(outgoingLight, thermal, uThermal);
        float rim = pow(1.0 - ndv, 2.6);
        outgoingLight += uHover * (vec3(0.10, 0.13, 0.17) + vec3(0.35, 0.5, 0.7) * rim);

        // Premultiplied output: metal covers, the glass shell adds light
        #ifdef CORE
        float cover = uSolid;
        #else
        float cover = uSolid * (1.0 - uXray);
        #endif
        vec3 shell = mix(vec3(0.30, 0.52, 0.85), thermalColor(t), uThermal * 0.6) * (0.012 + 0.5 * rim) * mix(0.5, 1.0, vData.z);
        shell *= uGlass * (1.0 + 1.2 * uHover);
        gl_FragColor = vec4(outgoingLight * cover + shell * (1.0 - cover), cover);`,
      )
  }
}

const cache = new Map<string, MeshStandardMaterial>()

/** One material per part and finish, so that no part can change the look of another */
export function metal(part: PartId, finish: Finish, look: LookUniforms): MeshStandardMaterial {
  const key = `${part}/${finish}`
  let m = cache.get(key)
  if (!m) {
    const spec = FINISHES[finish]
    m = new MeshStandardMaterial({
      color: spec.color,
      metalness: spec.metalness,
      roughness: spec.roughness,
      side: DoubleSide,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    })
    patch(m, spec, look, PART_VIEWS[part].cut ?? { phi: 0, x: 0 })
    cache.set(key, m)
  }
  return m
}

/** Constant-width silhouette for hover: back faces pushed out in clip space */
export const outlineMaterial = new ShaderMaterial({
  side: BackSide,
  uniforms: { uResolution: { value: new Vector2(1, 1) } },
  vertexShader: /* glsl */ `
    uniform vec2 uResolution;
    void main() {
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec3 n = normalMatrix * normal;
      vec2 d = normalize(n.xy + 1e-5);
      p.xy += d * 4.0 / uResolution * p.w;
      gl_Position = p;
    }`,
  fragmentShader: /* glsl */ `void main() { gl_FragColor = vec4(0.62, 0.82, 1.0, 1.0); }`,
})
