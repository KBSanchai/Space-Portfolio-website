import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { clearOf, labelLayer } from './labelLayer'
import { scrollState } from '../lib/scrollState'
import { stationChat } from '../components/StationChat'

type Props = {
  /** Rough radius of the station, for the click target. */
  radius: number
  /** Scroll progress of the chapter the station belongs to. */
  chapterProgress: number
}

// Makes the space station a chatbot terminal: click it (or its label) to talk
// to the Station AI. A label and a slow hailing ring show near its chapter.
export function StationHail({ radius, chapterProgress }: Props) {
  const label = useRef<HTMLDivElement>(null)
  const ring = useRef<THREE.Mesh>(null)
  const [hover, setHover] = useState(false)

  useFrame((state) => {
    const near = 1 - THREE.MathUtils.smoothstep(Math.abs(scrollState.progress - chapterProgress), 0.03, 0.08)
    if (label.current) {
      // Stay off the Contact chapter's buttons and links.
      const o = near > 0.02 ? near * clearOf(label.current, '#signal a, #signal button') : near
      label.current.style.opacity = String(o)
      label.current.style.visibility = o < 0.02 ? 'hidden' : 'visible'
    }
    if (ring.current) {
      const t = (state.clock.elapsedTime * 0.45) % 1
      ring.current.visible = near > 0.02
      ring.current.quaternion.copy(state.camera.quaternion)
      ring.current.scale.setScalar(radius * (0.7 + t * 0.6))
      ;(ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.5 * near
    }
  })

  return (
    <group>
      <mesh ref={ring}>
        <ringGeometry args={[0.97, 1, 64]} />
        <meshBasicMaterial color={new THREE.Color('#5ef2ff').multiplyScalar(1.6)} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh
        onPointerDown={(e) => {
          e.stopPropagation()
          stationChat.open()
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
        <sphereGeometry args={[radius, 16, 12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Html wrapperClass="scene-label" position={[0, -radius - 1.5, 0]} center portal={labelLayer} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div
          ref={label}
          aria-hidden="true"
          className={`flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[10px] tracking-[0.2em] uppercase backdrop-blur-sm transition-colors ${
            hover ? 'border-[#5ef2ff] bg-[#5ef2ff]/20 text-[#5ef2ff]' : 'border-[#5ef2ff]/40 bg-void/50 text-ink/85'
          }`}
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#5ef2ff]" />
          Station AI · click to talk
        </div>
      </Html>
    </group>
  )
}
