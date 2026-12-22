import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTwinkle;
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;

    float tw = 0.65 + 0.35 * sin(uTime * (0.6 + aSeed * 2.4) * uTwinkle + aSeed * 40.0);
    gl_PointSize = aSize * uPixelRatio * (220.0 / -mv.z);

    // Fade stars that are very close (we fly through them) or very far.
    float d = -mv.z;
    vAlpha = tw * smoothstep(0.5, 6.0, d) * (1.0 - smoothstep(260.0, 400.0, d));
    vColor = aColor;
  }
`

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r = length(uv);
    float core = smoothstep(0.5, 0.0, r);
    float glow = pow(core, 3.0);
    gl_FragColor = vec4(vColor * (0.6 + glow), (core * 0.5 + glow) * vAlpha);
  }
`

type Props = {
  count?: number
  depth?: number
  radius?: number
  reducedMotion?: boolean
}

// A long tunnel of stars along -Z, so flying forward passes through them.
export function Starfield({ count = 11000, depth = 940, radius = 150, reducedMotion = false }: Props) {
  const material = useRef<THREE.ShaderMaterial>(null)

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const seeds = new Float32Array(count)
    const colors = new Float32Array(count * 3)

    // Mostly white, some warm and cool stars.
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#ffe6c7'),
      new THREE.Color('#cfdcff'),
      new THREE.Color('#ffb27a'),
    ]
    const weights = [0.62, 0.18, 0.15, 0.05]

    for (let i = 0; i < count; i++) {
      // Keep a clear corridor around the flight path.
      const angle = Math.random() * Math.PI * 2
      const r = 4 + Math.pow(Math.random(), 0.7) * radius
      positions[i * 3] = Math.cos(angle) * r
      positions[i * 3 + 1] = Math.sin(angle) * r * 0.75
      positions[i * 3 + 2] = 40 - Math.random() * depth

      // Most stars tiny, a few bright ones.
      sizes[i] = Math.random() < 0.03 ? 3 + Math.random() * 3 : 0.6 + Math.random() * 1.4
      seeds[i] = Math.random()

      let pick = Math.random()
      let c = palette[0]
      for (let k = 0; k < palette.length; k++) {
        if (pick < weights[k]) {
          c = palette[k]
          break
        }
        pick -= weights[k]
      }
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    return g
  }, [count, depth, radius])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uTwinkle: { value: reducedMotion ? 0.15 : 1 },
    }),
    [reducedMotion],
  )

  useFrame((_, delta) => {
    if (material.current) material.current.uniforms.uTime.value += delta
  })

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
