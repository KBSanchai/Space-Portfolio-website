import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { labelLayer } from './labelLayer'
import { collapse } from '../lib/collapse'
import { cinema } from '../lib/cinema'
import { useFrame } from '@react-three/fiber'
import { useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { MODELS } from './Model'

type Props = {
  /** Disk diameter in world units. */
  size: number
  /** 0 → hidden, 1 → fully present. Shared mutable value set by Worlds. */
  reveal: { value: number }
  reducedMotion: boolean
}

// "Theia Prime F" black hole model (ADITYA 3D, CC-BY-4.0): event horizon,
// photon ring, layered accretion disk and a particle disk with its own spin animation.
export function BlackHoleModel({ size, reveal, reducedMotion }: Props) {
  const { scene, animations } = useGLTF(MODELS.blackHole, false, true)
  const root = useRef<THREE.Group>(null)
  const { actions } = useAnimations(animations, root)
  const [hover, setHover] = useState(false)

  const scale = useMemo(() => {
    // It sits far away, beyond the fog distance: don't let fog swallow it.
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
      if (!m) return
      ;(Array.isArray(m) ? m : [m]).forEach((mat) => {
        ;(mat as THREE.Material & { fog: boolean }).fog = false
        // The model's emissive strength (up to 10x) blows out under bloom: tame it once.
        const std = mat as THREE.MeshStandardMaterial
        if ('emissiveIntensity' in std && !std.userData.tamed) {
          std.emissiveIntensity *= 0.22
          std.userData.tamed = true
        }
        mat.needsUpdate = true
      })
    })
    // Measure it detached: the cached scene may still hang under a previously
    // scaled parent (remounts, hot reload), which would skew the box.
    scene.removeFromParent()
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    const dims = box.getSize(new THREE.Vector3())
    return size / Math.max(dims.x, dims.z)
  }, [scene, size])

  useEffect(() => {
    if (reducedMotion) return
    Object.values(actions).forEach((a) => a?.play())
  }, [actions, reducedMotion])

  useFrame(() => {
    if (!root.current) return
    const r = reveal.value
    // Hidden until the last chapters, then it swells into view.
    const visible = r > 0.01
    // Its disk animation is 40 tracks: don't run it for the 6 chapters it is hidden.
    if (visible !== root.current.visible) Object.values(actions).forEach((act) => act && (act.paused = !visible))
    root.current.visible = visible
    const sw = collapse.swell
    root.current.scale.setScalar(scale * (0.55 + 0.45 * r) * (1 + sw * 0.25 + collapse.pulse * 0.05))
    // Awake, it spins up.
    Object.values(actions).forEach((act) => act && (act.timeScale = 1 + sw * 5))
    if (sw > 0) root.current.rotation.y += sw * 0.02
  })

  return (
    <group
      ref={root}
      rotation={[0.32, 0, -0.12]}
      onClick={(e) => {
        e.stopPropagation()
        if (!cinema.get().active) collapse.request()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        document.body.dataset.cursor = 'hover'
      }}
      onPointerOut={() => {
        setHover(false)
        delete document.body.dataset.cursor
      }}
    >
      <primitive object={scene} />
      {/* Easy to click: an invisible target over the hole and the inner disk */}
      <mesh>
        <sphereGeometry args={[(size * 0.4) / scale, 16, 12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Html center portal={labelLayer} wrapperClass="scene-label" zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div
          aria-hidden="true"
          className={`whitespace-nowrap rounded-full border border-[#ffb04a]/60 bg-void/60 px-3 py-1 font-mono text-[10px] tracking-[0.2em] text-[#ffb04a] uppercase backdrop-blur-sm transition-opacity duration-300 ${
            hover ? 'opacity-100' : 'opacity-0'
          }`}
        >
          Event horizon · do not touch
        </div>
      </Html>
    </group>
  )
}
