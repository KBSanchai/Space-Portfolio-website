import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { collapse } from '../lib/collapse'

// Light streaks spiralling into the black hole: glowing ribbons of plasma
// that wind tighter and faster as they fall, then stretch into a tunnel of
// light when the camera dives in. All motion is in the vertex shader: one draw call.

const STREAKS = 170
const SEGMENTS = 28
const R_OUT = 230
const R_IN = 20

const vertex = /* glsl */ `
  attribute vec4 aSeed;   // x: life offset, y: phase, z: tilt, w: speed
  attribute vec3 aColor;
  attribute float aS;     // 0 = head, 1 = end of the tail
  attribute float aSide;  // -1 / 1: which edge of the ribbon
  uniform float uTime;
  uniform float uOn;
  uniform float uTunnel;
  uniform vec3 uCenter;
  uniform mat3 uBasis;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSide;

  // A point on this streak's spiral, l = 0 (outside) .. 1 (at the horizon).
  vec3 spiral(float l) {
    float r = ${R_IN.toFixed(1)} + ${(R_OUT - R_IN).toFixed(1)} * pow(1.0 - l, 1.6);
    float a = aSeed.y + l * (7.0 + aSeed.w * 4.0);
    vec3 p = vec3(cos(a) * r, 0.0, sin(a) * r);
    // Each streak orbits in its own tilted plane, flattening onto the disk as it falls.
    float tilt = aSeed.z * (1.0 - l * 0.7);
    float c = cos(tilt), s = sin(tilt);
    p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
    return uCenter + uBasis * p;
  }

  void main() {
    float speed = 0.05 + aSeed.w * 0.07 + uTunnel * 0.22;
    float life = fract(aSeed.x + uTime * speed);
    float tail = 0.09 + uTunnel * 0.22;
    float l = clamp(life - aS * tail, 0.0, 1.0);

    vec3 p = spiral(l);
    vec3 q = spiral(min(l + 0.004, 1.0));
    vec4 vp = viewMatrix * vec4(p, 1.0);
    vec4 vq = viewMatrix * vec4(q, 1.0);
    vec2 dir = normalize(vq.xy - vp.xy + 1e-5);
    float width = (0.45 + uTunnel * 0.5) * (1.0 - aS * 0.85) * (0.6 + aSeed.w);
    vp.xy += vec2(-dir.y, dir.x) * aSide * width;
    gl_Position = projectionMatrix * vp;

    float fadeIn = smoothstep(0.0, 0.12, life);
    float fadeOut = 1.0 - smoothstep(0.88, 1.0, life);
    float tailFade = pow(1.0 - aS, 1.4);
    vAlpha = uOn * fadeIn * fadeOut * tailFade * step(aS * tail, life);
    vColor = aColor * (1.8 + uTunnel * 1.0);
    vSide = aSide;
  }
`

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSide;
  void main() {
    // Bright core, soft glowing edges: a line of light, not a flat ribbon.
    float edge = 1.0 - abs(vSide);
    float glow = edge * edge * (0.35 + 0.65 * edge * edge);
    gl_FragColor = vec4(vColor * vAlpha * glow, 1.0);
  }
`

const PALETTE = ['#ffb04a', '#fff3dc', '#ffd59a', '#b9a6ff', '#ff7a3a', '#cfe8ff'].map((c) => new THREE.Color(c))

export function Vortex({ center, reducedMotion }: { center: THREE.Vector3; reducedMotion: boolean }) {
  const geometry = useMemo(() => {
    const verts = STREAKS * (SEGMENTS + 1) * 2
    const seed = new Float32Array(verts * 4)
    const color = new Float32Array(verts * 3)
    const s = new Float32Array(verts)
    const side = new Float32Array(verts)
    const index: number[] = []
    let v = 0
    for (let i = 0; i < STREAKS; i++) {
      const sd = [Math.random(), Math.random() * Math.PI * 2, (Math.random() - 0.5) * 1.5, Math.random()]
      const col = PALETTE[Math.floor(Math.random() * PALETTE.length)]
      const first = v
      for (let j = 0; j <= SEGMENTS; j++) {
        for (const e of [-1, 1]) {
          seed.set(sd, v * 4)
          color.set([col.r, col.g, col.b], v * 3)
          s[v] = j / SEGMENTS
          side[v] = e
          v++
        }
        if (j > 0) {
          const a = first + (j - 1) * 2
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    // Positions are computed in the shader; this only sizes the draw.
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1))
    g.setIndex(index)
    return g
  }, [])

  const material = useMemo(() => {
    // Same orientation as the black hole's disk.
    const basis = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.32, 0, -0.12)))
    return new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTime: { value: 0 },
        uOn: { value: 0 },
        uTunnel: { value: 0 },
        uCenter: { value: center.clone() },
        uBasis: { value: basis },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  }, [center])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  const mesh = useRef<THREE.Mesh>(null)
  useFrame((_, delta) => {
    if (mesh.current) mesh.current.visible = collapse.vortex > 0.001
    const u = material.uniforms
    u.uOn.value = collapse.vortex * (1 + collapse.pulse * 0.9)
    u.uTunnel.value = collapse.tunnel
    if (collapse.vortex > 0) u.uTime.value += Math.min(delta, 0.05) * (reducedMotion ? 0.15 : 1)
  })

  return (
    <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} visible={false} renderOrder={5} raycast={() => null} />
  )
}
