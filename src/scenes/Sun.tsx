import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SUN_DIR } from './lighting'

const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const glowFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float core = smoothstep(0.12, 0.0, r);
    float halo = pow(max(1.0 - r, 0.0), 4.0) * 0.9;
    float wide = pow(max(1.0 - r, 0.0), 1.6) * 0.18;
    // Faint flickering rays.
    float a = atan(p.y, p.x);
    float rays = pow(abs(sin(a * 6.0 + uTime * 0.05)), 24.0) * pow(max(1.0 - r, 0.0), 2.0) * 0.35;
    vec3 col = vec3(1.0, 0.86, 0.68) * (halo + wide + rays) + vec3(1.0) * core;
    gl_FragColor = vec4(col, 1.0);
  }
`

// A distant star that always sits in the same direction, like a skybox element.
export function Sun() {
  const ref = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame((state, delta) => {
    if (!ref.current) return
    // Update through the material: R3F gives it its own copy of `uniforms`.
    ;(ref.current.material as THREE.ShaderMaterial).uniforms.uTime.value += delta
    ref.current.position.copy(state.camera.position).addScaledVector(SUN_DIR, 500)
    ref.current.quaternion.copy(state.camera.quaternion)
  })

  return (
    <mesh ref={ref} renderOrder={-1}>
      <planeGeometry args={[260, 260]} />
      <shaderMaterial
        vertexShader={glowVertex}
        fragmentShader={glowFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        fog={false}
      />
    </mesh>
  )
}
