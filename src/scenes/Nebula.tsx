import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { labelLayer } from './labelLayer'
import { noiseGLSL } from '../shaders/noise'
import { distanceFadeGLSL, fadeUniform } from './lighting'
import { crystalSkills } from '../data/skills'
import { makeBody, usePlayBodies } from './usePlayBodies'
import { scrollState } from '../lib/scrollState'

const cloudVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vDist;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
// The cloud shapes are two layers of 3D noise. Computing that per pixel for 16
// overlapping screen-sized layers every frame was the most expensive thing on
// the site, so each layer's shape is computed once into a texture ("baked")
// and the per-frame shader just reads it.
const bakeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`
const bakeFragment = /* glsl */ `
  ${noiseGLSL}
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float n = fbm(vec3(p * 2.6, uSeed));
    float n2 = fbm(vec3(p * 6.0 + n, uSeed * 2.0));
    float shape = smoothstep(1.0, 0.1, r + n * 0.55);
    float d = clamp(shape * (0.55 + 0.45 * n2), 0.0, 1.0);
    gl_FragColor = vec4(d, d, d, 1.0);
  }
`
const cloudFragment = /* glsl */ `
  ${distanceFadeGLSL}
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vDist;
  void main() {
    float d = texture2D(uMap, vUv).r;
    // Fade out when the camera gets close, so planes never look like planes.
    float nearFade = smoothstep(8.0, 30.0, vDist);
    gl_FragColor = vec4(uColor * d * uOpacity * nearFade * distanceFade(vDist), 1.0);
  }
`
const BAKE_SIZE = 256

type Props = {
  reducedMotion: boolean
  /** Scroll progress at which the nebula chapter is centred; skill labels show near it. */
  chapterProgress: number
}

const COLORS = ['#7a3cff', '#ff5c8a', '#2fd3c6', '#ff8a3d', '#4d6bff']

// A glowing gas cloud built from soft, camera-facing layers, with skill crystals
// drifting inside it.
export function Nebula({ reducedMotion, chapterProgress }: Props) {
  const clouds = useRef<THREE.Group>(null)
  const crystals = useRef<THREE.Group>(null)
  const labels = useRef<(HTMLDivElement | null)[]>([])

  const layers = useMemo(() => {
    const rand = mulberry(7)
    return Array.from({ length: 16 }, (_, i) => ({
      pos: new THREE.Vector3((rand() - 0.5) * 50, (rand() - 0.5) * 26, (rand() - 0.5) * 40),
      size: 34 + rand() * 40,
      color: new THREE.Color(COLORS[i % COLORS.length]),
      seed: rand() * 100,
      opacity: 0.18 + rand() * 0.18,
      spin: (rand() - 0.5) * 0.04,
    }))
  }, [])

  // Bake each layer's cloud shape once.
  const gl = useThree((s) => s.gl)
  const maps = useMemo(() => {
    const scene = new THREE.Scene()
    const cam = new THREE.OrthographicCamera()
    const mat = new THREE.ShaderMaterial({
      vertexShader: bakeVertex,
      fragmentShader: bakeFragment,
      uniforms: { uSeed: { value: 0 } },
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
    quad.frustumCulled = false
    scene.add(quad)
    const prev = gl.getRenderTarget()
    const targets = layers.map((l) => {
      const rt = new THREE.WebGLRenderTarget(BAKE_SIZE, BAKE_SIZE, { type: THREE.HalfFloatType, depthBuffer: false })
      mat.uniforms.uSeed.value = l.seed
      gl.setRenderTarget(rt)
      gl.render(scene, cam)
      return rt
    })
    gl.setRenderTarget(prev)
    quad.geometry.dispose()
    mat.dispose()
    return targets
  }, [gl, layers])
  useEffect(() => () => maps.forEach((m) => m.dispose()), [maps])

  const uniforms = useMemo(
    () =>
      layers.map((l, i) => ({
        uMap: { value: maps[i].texture },
        uColor: { value: l.color },
        uOpacity: { value: l.opacity },
        ...fadeUniform(),
      })),
    [layers, maps],
  )

  // Skill crystals: a loose 4 x 3 grid pulled toward the camera and the flight
  // path, so every crystal (and its label) is on screen without overlapping.
  const crystalData = useMemo(() => {
    const rand = mulberry(21)
    return Array.from({ length: 12 }, (_, i) => {
      const col = i % 4
      const row = Math.floor(i / 4)
      return {
        pos: new THREE.Vector3(
          -14 + col * 8 + (rand() - 0.5) * 3,
          7 - row * 6.5 + (rand() - 0.5) * 2,
          12 + (rand() - 0.5) * 8,
        ),
        size: 0.7 + rand() * 0.6,
      }
    })
  }, [])

  // Crystals are toys: push them with the cursor, grab and throw them (labels ride along).
  const root = useRef<THREE.Group>(null)
  const crystalObjs = useRef<(THREE.Object3D | null)[]>([])
  const bodies = useMemo(() => {
    const rand = mulberry(33)
    return crystalData.map((d) => makeBody(d.pos, d.size * 1.3, rand))
  }, [crystalData])
  const bind = usePlayBodies({
    bodies,
    objects: crystalObjs,
    spinChild: true,
    space: root,
    reducedMotion,
    bob: 0.8,
    reach: 2.2,
    knockPitch: 420,
  })

  const crystalGeo = useMemo(() => new THREE.OctahedronGeometry(1, 0), [])
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(crystalGeo), [crystalGeo])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    clouds.current?.children.forEach((c, i) => {
      c.quaternion.copy(state.camera.quaternion)
      c.rotateZ(reducedMotion ? 0 : layers[i].spin * t)
    })
    // DOM labels would show over every chapter: fade them in only near this one.
    const near = 1 - THREE.MathUtils.smoothstep(Math.abs(scrollState.progress - chapterProgress), 0.04, 0.09)
    labels.current.forEach((l) => {
      if (!l) return
      l.style.opacity = String(near)
      l.style.visibility = near < 0.02 ? 'hidden' : 'visible'
    })
  })

  return (
    <group ref={root}>
      <group ref={clouds}>
        {layers.map((l, i) => (
          <mesh key={i} position={l.pos}>
            <planeGeometry args={[l.size, l.size]} />
            <shaderMaterial
              vertexShader={cloudVertex}
              fragmentShader={cloudFragment}
              uniforms={uniforms[i]}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>

      <group ref={crystals}>
        {crystalData.map((d, i) => (
          <group
            key={i}
            position={d.pos}
            ref={(o) => {
              crystalObjs.current[i] = o
            }}
          >
            <group scale={d.size}>
            <mesh geometry={crystalGeo}>
              <meshStandardMaterial
                color="#1a1430"
                emissive={COLORS[i % COLORS.length]}
                emissiveIntensity={0.55}
                metalness={0.6}
                roughness={0.2}
                transparent
                opacity={0.85}
              />
            </mesh>
            <lineSegments geometry={edgeGeo}>
              <lineBasicMaterial color="#ffffff" transparent opacity={0.6} />
            </lineSegments>
            </group>
            {/* Bigger invisible target so small crystals are easy to grab */}
            <mesh {...bind(i)}>
              <sphereGeometry args={[d.size * 1.7, 12, 8]} />
              <meshBasicMaterial visible={false} />
            </mesh>
            {crystalSkills[i] && (
              <Html wrapperClass="scene-label" position={[0, d.size + 0.9, 0]} center portal={labelLayer} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
                <div
                  ref={(el) => {
                    labels.current[i] = el
                  }}
                  aria-hidden="true"
                  className="rounded-full border bg-void/60 px-2.5 py-0.5 font-mono text-[11px] tracking-[0.18em] whitespace-nowrap text-ink uppercase backdrop-blur-sm"
                  style={{ opacity: 0, visibility: 'hidden', borderColor: COLORS[i % COLORS.length] }}
                >
                  {crystalSkills[i]}
                </div>
              </Html>
            )}
          </group>
        ))}
      </group>

      <pointLight color="#b48cff" intensity={40} distance={60} decay={1.6} />
    </group>
  )
}

// Small seeded random so the layout is the same on every visit.
export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
