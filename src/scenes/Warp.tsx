import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scrollState } from '../lib/scrollState'
import { mulberry } from './Nebula'

const COUNT = 260
const DEPTH = 120 // streaks live this far in front of the camera
const INNER = 3 // keep the centre of the view clear
const OUTER = 26

// Light streaks rushing past the camera when the ship moves fast — the
// "jump to warp" feel. Invisible when parked; skipped entirely for reduced motion.
export function Warp({ reducedMotion }: { reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null)
  const lines = useRef<THREE.LineSegments>(null)

  const { geo, base } = useMemo(() => {
    const rand = mulberry(99)
    const base = Array.from({ length: COUNT }, () => {
      const a = rand() * Math.PI * 2
      const r = INNER + Math.sqrt(rand()) * (OUTER - INNER)
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: -rand() * DEPTH }
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 6), 3))
    // Head of each streak bright, tail dark → fades out behind.
    const colors = new Float32Array(COUNT * 6)
    for (let i = 0; i < COUNT; i++) {
      const warm = rand() < 0.25
      colors.set(warm ? [1, 0.8, 0.55] : [0.75, 0.85, 1], i * 6)
      colors.set([0, 0, 0], i * 6 + 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return { geo, base }
  }, [])

  const mat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    [],
  )

  useFrame(({ camera }, delta) => {
    const g = group.current
    if (!g || reducedMotion) return
    const v = scrollState.speed
    mat.opacity = THREE.MathUtils.smoothstep(v, 0.1, 0.7) * 1.15
    g.visible = mat.opacity > 0.01
    if (!g.visible) return

    // Ride along with the camera.
    g.position.copy(camera.position)
    g.quaternion.copy(camera.quaternion)

    const dt = Math.min(delta, 0.05)
    const move = (40 + v * 260) * dt
    const len = 2 + v * 22
    const pos = geo.attributes.position.array as Float32Array
    for (let i = 0; i < COUNT; i++) {
      const b = base[i]
      b.z += move
      if (b.z > 0) b.z -= DEPTH
      const o = i * 6
      pos[o] = b.x
      pos[o + 1] = b.y
      pos[o + 2] = b.z
      pos[o + 3] = b.x
      pos[o + 4] = b.y
      pos[o + 5] = b.z - len
    }
    geo.attributes.position.needsUpdate = true
  })

  if (reducedMotion) return null
  return (
    <group ref={group} visible={false}>
      <lineSegments ref={lines} geometry={geo} material={mat} frustumCulled={false} />
    </group>
  )
}
