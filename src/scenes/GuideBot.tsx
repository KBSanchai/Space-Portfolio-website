import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { SceneEnvironment } from './Environment'
import { tour } from '../lib/tour'
import { Model } from './Model'

// Rivet, the guide robot, in its own small canvas so it can float above the
// page text. Drawn at 30 frames a second at most, to leave the main scene alone.

const URL = '/models/guide-robot.glb'
const FRAME = 1000 / 30

function Robot({ talking, still, onReady }: { talking: boolean; still: boolean; onReady: () => void }) {
  const ref = useRef<THREE.Group>(null)
  const { gl, invalidate } = useThree()
  const look = useRef({ x: 0, y: 0 })
  const hop = useRef(1) // 0..1 through a happy spin

  useEffect(() => {
    // Make the eye and vents glow.
    ref.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.emissiveMap) m.emissiveIntensity = 3.5
    })
    invalidate()
    onReady()
  }, [invalidate, onReady])

  useEffect(() => {
    if (talking) hop.current = 0
    invalidate()
  }, [talking, invalidate])

  useEffect(() => {
    if (still) return
    const timer = window.setInterval(() => !document.hidden && invalidate(), FRAME)
    // It watches the pointer.
    const move = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect()
      look.current.x = THREE.MathUtils.clamp((e.clientX - r.left - r.width / 2) / 500, -1, 1)
      look.current.y = THREE.MathUtils.clamp((e.clientY - r.top - r.height / 2) / 500, -1, 1)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      clearInterval(timer)
      window.removeEventListener('pointermove', move)
    }
  }, [still, gl, invalidate])

  useFrame(({ clock }, delta) => {
    const g = ref.current
    if (!g || still) return
    const dt = Math.min(delta, 0.1)
    const t = clock.elapsedTime
    let { x: lx, y: ly } = look.current
    if (tour.look) {
      // On tour it looks at what it's explaining.
      const r = gl.domElement.getBoundingClientRect()
      lx = THREE.MathUtils.clamp((tour.look.x - r.left - r.width / 2) / 260, -1, 1)
      ly = THREE.MathUtils.clamp((tour.look.y - r.top - r.height / 2) / 260, -1, 1)
    }
    g.userData.lean = THREE.MathUtils.damp(g.userData.lean ?? 0, tour.lean, 7, dt)
    hop.current = Math.min(1, hop.current + dt / 0.9)
    const h = hop.current
    const spin = h * h * (3 - 2 * h) * Math.PI * 2
    g.userData.yaw = THREE.MathUtils.damp(g.userData.yaw ?? 0, lx * 0.85, 5, dt)
    g.userData.pitch = THREE.MathUtils.damp(g.userData.pitch ?? 0, ly * 0.4, 5, dt)
    g.position.y = Math.sin(t * 1.7) * 0.07 + Math.sin(h * Math.PI) * 0.25
    g.rotation.set(g.userData.pitch + (talking ? Math.sin(t * 6) * 0.05 : 0), g.userData.yaw + spin, Math.sin(t * 1.1) * 0.06 - g.userData.lean * 0.55)
  })

  return (
    <group ref={ref}>
      <Model url={URL} size={2.75} position={[0, 0.22, 0]} envIntensity={1.8} />
    </group>
  )
}

export default function GuideBot(props: { talking: boolean; still: boolean; onReady: () => void }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 32, position: [0, 0.35, 5.6], near: 0.1, far: 20 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      style={{ pointerEvents: 'none' }}
    >
      <ambientLight intensity={0.8} color="#9aa6c8" />
      <directionalLight position={[1.5, 3, 5]} intensity={2.2} color="#fff1e0" />
      {/* Coloured edges, so it stands out against space. */}
      <directionalLight position={[-4, 1.5, -2]} intensity={5} color="#5ef2ff" />
      <directionalLight position={[4, 1, -2]} intensity={5} color="#ff8a3d" />
      <SceneEnvironment intensity={1} />
      <Suspense fallback={null}>
        <Robot {...props} />
      </Suspense>
    </Canvas>
  )
}
