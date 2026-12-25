import { forwardRef, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Model, MODELS } from './Model'

// The hero ship: the "Light Fighter" model with code-driven engine light trails.
// Nose points along +Z so Object3D.lookAt aims it.
// `thrust` is a shared mutable value (0 = idle, 1 = full burn) set by the flight rig.

const SHIP_LENGTH = 6.2

const trailVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const trailFragment = /* glsl */ `
  uniform float uTime;
  uniform float uThrust;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    // vUv.y: 1 at the nozzle, 0 at the far end. vUv.x: across the beam.
    // Clamped: smoothed edges can land just outside 0..1, and pow() of a negative is black.
    float along = max(vUv.y, 0.0);
    float across = max(1.0 - abs(vUv.x * 2.0 - 1.0), 0.0);
    float core = pow(across, 6.0);
    float soft = pow(across, 1.8);
    float fade = pow(along, 1.4);
    float flicker = 0.9 + 0.1 * sin(uTime * 50.0 + uSeed * 10.0 + along * 20.0);
    vec3 hot = vec3(1.0, 0.98, 0.9);
    vec3 gold = vec3(1.0, 0.78, 0.25);
    vec3 col = mix(gold, hot, core) * (core * 1.4 + soft * 0.55);
    gl_FragColor = vec4(col * fade * flicker * (0.4 + uThrust * 0.8), 1.0);
  }
`

// Nozzle positions in ship space (after the model is scaled to SHIP_LENGTH).
// The model has one large central engine and two smaller side engines.
const ENGINES: { pos: [number, number, number]; width: number }[] = [
  { pos: [0, -0.05, -3.1], width: 0.6 },
  { pos: [1.15, -0.12, -2.65], width: 0.34 },
  { pos: [-1.15, -0.12, -2.65], width: 0.34 },
]

type Props = { thrust: { value: number } }

export const Ship = forwardRef<THREE.Group, Props>(({ thrust }, ref) => {
  const trails = useRef<THREE.Group>(null)
  const engineLight = useRef<THREE.PointLight>(null)

  // A unit-length plane extending back along -Z; uv.y = 1 at the nozzle.
  const trailGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1)
    g.rotateX(Math.PI / 2)
    g.translate(0, 0, -0.5)
    return g
  }, [])
  const trailUniforms = useMemo(
    () => ENGINES.map((_, i) => ({ uTime: { value: 0 }, uThrust: { value: 0 }, uSeed: { value: i } })),
    [],
  )
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff1b8', toneMapped: false }), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const th = thrust.value
    // Trails stretch with speed. Uniforms are written through each material:
    // R3F gives every material its own copy of the uniforms passed in.
    trails.current?.children.forEach((c, i) => {
      const len = 2.5 + th * 13 + Math.sin(t * 25 + i) * 0.15
      c.scale.z = len
      c.children.forEach((mesh) => {
        const m = (mesh as THREE.Mesh).material as THREE.ShaderMaterial
        m.uniforms.uTime.value = t
        m.uniforms.uThrust.value = th
      })
    })
    if (engineLight.current) engineLight.current.intensity = 5 + th * 20
  })

  return (
    <group ref={ref}>
      <Model url={MODELS.fighter} size={SHIP_LENGTH} fit="z" envIntensity={0.8} />

      {/* Hot nozzle discs */}
      {ENGINES.map((e, i) => (
        <mesh key={i} position={e.pos} rotation={[0, Math.PI, 0]} material={glowMat}>
          <circleGeometry args={[e.width * 0.45, 16]} />
        </mesh>
      ))}

      {/* Light trails: two crossed planes per engine for volume */}
      <group ref={trails}>
        {ENGINES.map((e, i) => (
          <group key={i} position={[e.pos[0], e.pos[1], e.pos[2] - 0.05]} scale={[e.width, e.width, 1]}>
            {[0, Math.PI / 2].map((r) => (
              <mesh key={r} geometry={trailGeo} rotation={[0, 0, r]}>
                <shaderMaterial
                  vertexShader={trailVertex}
                  fragmentShader={trailFragment}
                  uniforms={trailUniforms[i]}
                  transparent
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <pointLight ref={engineLight} position={[0, 0, -3.8]} color="#ffc95a" distance={14} decay={2} />
    </group>
  )
})
Ship.displayName = 'Ship'
