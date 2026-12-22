import { useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { noiseGLSL } from '../shaders/noise'
import { SUN_DIR, distanceFadeGLSL, fadeUniform } from './lighting'

export type PlanetKind = 'rocky' | 'gas' | 'living'
const KIND_ID: Record<PlanetKind, number> = { rocky: 0, gas: 1, living: 2 }

const surfaceVertex = /* glsl */ `
  varying vec3 vObjN;
  varying vec3 vWorldN;
  varying vec3 vViewDir;
  void main() {
    vObjN = normal;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldN = normalize(mat3(modelMatrix) * normal);
    vViewDir = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const surfaceFragment = /* glsl */ `
  ${noiseGLSL}
  ${distanceFadeGLSL}
  uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uC4;
  uniform vec3 uAtmo;
  uniform vec3 uSun;
  uniform float uSeed;
  uniform float uScale;
  uniform float uTime;
  uniform int uKind;
  varying vec3 vObjN;
  varying vec3 vWorldN;
  varying vec3 vViewDir;

  void main() {
    vec3 p = vObjN * uScale + uSeed;
    vec3 col;

    if (uKind == 1) {
      // Gas giant: warped latitude bands.
      float warp = fbm(p * 0.7 + vec3(0.0, uTime * 0.02, 0.0));
      float b = vObjN.y * 5.0 + warp * 1.4;
      float bands = 0.5 + 0.5 * sin(b * 3.0);
      col = mix(uC1, uC2, bands);
      col = mix(col, uC3, smoothstep(0.25, 0.7, fbm(p * 1.8 + warp)));
      col = mix(col, uC4, smoothstep(0.55, 0.9, bands) * 0.35);
    } else {
      // Rocky / living: height-mapped colour ramp.
      float h = fbm(p);
      col = mix(uC1, uC2, smoothstep(-0.25, 0.02, h));
      col = mix(col, uC3, smoothstep(0.02, 0.28, h));
      col = mix(col, uC4, smoothstep(0.3, 0.5, h));
      col *= 0.82 + 0.36 * fbm(p * 4.0);
    }

    vec3 n = normalize(vWorldN);
    vec3 v = normalize(vViewDir);
    float diff = dot(n, uSun);
    float light = smoothstep(-0.12, 1.0, diff);
    vec3 lit = col * (0.03 + light * 1.2);

    if (uKind == 2) {
      // Bioluminescent glow on the night side of the living planet.
      float g = smoothstep(0.15, 0.45, fbm(p * 3.0 + 7.0));
      lit += vec3(0.15, 1.0, 0.7) * g * (1.0 - smoothstep(-0.2, 0.15, diff)) * 0.45;
    }

    // Atmospheric rim.
    float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    lit += uAtmo * fr * (0.15 + light) * 0.9;

    // Fade towards the background colour with distance.
    lit = mix(vec3(0.016, 0.02, 0.04), lit, distanceFade(length(vViewDir)));
    gl_FragColor = vec4(lit, 1.0);
    #include <colorspace_fragment>
  }
`

const atmoVertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vWorldN;
  varying float vDist;
  void main() {
    vN = normalize(normalMatrix * normal);
    vWorldN = normalize(mat3(modelMatrix) * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const atmoFragment = /* glsl */ `
  ${distanceFadeGLSL}
  varying float vDist;
  uniform vec3 uColor;
  uniform vec3 uSun;
  uniform float uStrength;
  varying vec3 vN;
  varying vec3 vWorldN;
  void main() {
    float i = pow(max(0.72 + dot(vN, vec3(0.0, 0.0, 1.0)), 0.0), 3.0);
    float sunSide = smoothstep(-0.5, 0.6, dot(-vWorldN, uSun));
    gl_FragColor = vec4(uColor, 1.0) * i * uStrength * (0.25 + sunSide) * distanceFade(vDist);
  }
`

type PlanetProps = {
  radius: number
  kind: PlanetKind
  colors: [string, string, string, string]
  atmosphere: string
  atmosphereStrength?: number
  seed?: number
  scale?: number
  spin?: number
  tilt?: number
  segments?: number
  children?: ReactNode
}

export function Planet({
  radius,
  kind,
  colors,
  atmosphere,
  atmosphereStrength = 1,
  seed = 0,
  scale = 1.6,
  spin = 0.02,
  tilt = 0.3,
  segments = 96,
  children,
}: PlanetProps) {
  const body = useRef<THREE.Mesh>(null)

  const uniforms = useMemo(
    () => ({
      uC1: { value: new THREE.Color(colors[0]) },
      uC2: { value: new THREE.Color(colors[1]) },
      uC3: { value: new THREE.Color(colors[2]) },
      uC4: { value: new THREE.Color(colors[3]) },
      uAtmo: { value: new THREE.Color(atmosphere) },
      uSun: { value: SUN_DIR },
      uSeed: { value: seed },
      uScale: { value: scale },
      uTime: { value: 0 },
      uKind: { value: KIND_ID[kind] },
      ...fadeUniform(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const atmoUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(atmosphere) },
      uSun: { value: SUN_DIR },
      uStrength: { value: atmosphereStrength },
      ...fadeUniform(),
    }),
    [atmosphere, atmosphereStrength],
  )

  useFrame((_, delta) => {
    if (!body.current) return
    // Update through the material: R3F gives it its own copy of `uniforms`.
    ;(body.current.material as THREE.ShaderMaterial).uniforms.uTime.value += delta
    body.current.rotation.y += delta * spin
  })

  return (
    <group rotation={[0, 0, tilt]}>
      <mesh ref={body}>
        <sphereGeometry args={[radius, segments, segments / 2]} />
        <shaderMaterial vertexShader={surfaceVertex} fragmentShader={surfaceFragment} uniforms={uniforms} />
      </mesh>
      <mesh scale={1.14}>
        <sphereGeometry args={[radius, 64, 32]} />
        <shaderMaterial
          vertexShader={atmoVertex}
          fragmentShader={atmoFragment}
          uniforms={atmoUniforms}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {children}
    </group>
  )
}

const ringVertex = /* glsl */ `
  varying vec3 vPos;
  varying float vDist;
  void main() {
    vPos = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`
const ringFragment = /* glsl */ `
  ${noiseGLSL}
  ${distanceFadeGLSL}
  varying float vDist;
  uniform float uInner;
  uniform float uOuter;
  uniform vec3 uColor;
  uniform vec3 uColor2;
  varying vec3 vPos;
  void main() {
    float r = (length(vPos.xy) - uInner) / (uOuter - uInner);
    float bands = 0.5 + 0.5 * snoise(vec3(r * 22.0, 0.0, 3.1));
    float fine = 0.5 + 0.5 * snoise(vec3(r * 90.0, 1.0, 0.0));
    float edge = smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.9, 1.0, r));
    float gap = 1.0 - smoothstep(0.02, 0.0, abs(r - 0.62)) * 0.9;
    float a = edge * gap * (0.25 + bands * 0.55) * (0.6 + fine * 0.4);
    vec3 col = mix(uColor, uColor2, bands);
    gl_FragColor = vec4(col, a * 0.85 * distanceFade(vDist));
    #include <colorspace_fragment>
  }
`

export function Rings({ inner, outer, color, color2 }: { inner: number; outer: number; color: string; color2: string }) {
  const uniforms = useMemo(
    () => ({
      uInner: { value: inner },
      uOuter: { value: outer },
      uColor: { value: new THREE.Color(color) },
      uColor2: { value: new THREE.Color(color2) },
      ...fadeUniform(),
    }),
    [inner, outer, color, color2],
  )
  return (
    <mesh rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
      <ringGeometry args={[inner, outer, 180, 1]} />
      <shaderMaterial
        vertexShader={ringVertex}
        fragmentShader={ringFragment}
        uniforms={uniforms}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  )
}

/** A body orbiting its parent. */
export function Orbit({
  distance,
  speed,
  phase = 0,
  incline = 0,
  children,
}: {
  distance: number
  speed: number
  phase?: number
  incline?: number
  children: ReactNode
}) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (ref.current) ref.current.rotation.y = phase + state.clock.elapsedTime * speed
  })
  return (
    <group rotation={[incline, 0, 0]}>
      <group ref={ref}>
        <group position={[distance, 0, 0]}>{children}</group>
      </group>
    </group>
  )
}
