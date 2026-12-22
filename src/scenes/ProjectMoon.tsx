import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { clearOf, clearOfNav, labelLayer } from './labelLayer'
import { Model } from './Model'
import { projectStore } from '../lib/projectStore'
import { scrollState } from '../lib/scrollState'
import { sound } from '../lib/sound'

type Props = {
  url: string
  size: number
  index: number
  title: string
  projectId: string
  /** Scroll progress at which this chapter is centred; labels show only near it. */
  chapterProgress: number
}

// A moon that stands for a project: hover to highlight, click to open its log.
export function ProjectMoon({ url, size, index, title, projectId, chapterProgress }: Props) {
  const spin = useRef<THREE.Group>(null)
  const label = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState(false)

  useFrame((_, dt) => {
    if (spin.current) {
      spin.current.rotation.y += dt * 0.1
      const s = THREE.MathUtils.damp(spin.current.scale.x, hover ? 1.18 : 1, 8, dt)
      spin.current.scale.setScalar(s)
    }
    // Labels are DOM elements, so they'd show on top of every chapter: fade them
    // in only around the Project Systems chapter.
    if (label.current) {
      let near = 1 - THREE.MathUtils.smoothstep(Math.abs(scrollState.progress - chapterProgress), 0.04, 0.09)
      // Hide while over the chapter menu or the chapter's own text (narrow screens).
      if (near > 0.02) near *= clearOfNav(label.current) * clearOf(label.current, '#systems h2, #systems p, #systems li', 6)
      label.current.style.opacity = String(near)
      label.current.style.visibility = near < 0.02 ? 'hidden' : 'visible'
    }
  })

  return (
    <group
      onClick={(e) => {
        e.stopPropagation()
        sound.blip(700 + index * 40)
        projectStore.open(projectId)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHover(true)
        sound.blip(900 + index * 30)
        document.body.dataset.cursor = 'hover'
      }}
      onPointerOut={() => {
        setHover(false)
        delete document.body.dataset.cursor
      }}
    >
      <group ref={spin}>
        <Model url={url} size={size} envIntensity={0.3} matte selfLight={0.3} />
      </group>
      {/* Invisible, slightly larger hit sphere: easier to click a small moon. */}
      <mesh visible={false}>
        <sphereGeometry args={[size * 0.75, 12, 12]} />
      </mesh>
      {/* Labels alternate above / below so neighbours never collide. */}
      <Html wrapperClass="scene-label" position={[0, (index % 2 ? -1 : 1) * (size * 0.75 + 0.8), 0]} center portal={labelLayer} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div
          ref={label}
          aria-hidden="true"
          className={`whitespace-nowrap rounded-full border px-3 py-1 font-mono text-[10px] tracking-[0.2em] uppercase backdrop-blur-sm transition-colors ${
            hover ? 'border-flare bg-flare/20 text-flare' : 'border-line bg-void/50 text-ink/80'
          }`}
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          {String(index + 1).padStart(2, '0')} · {title}
        </div>
      </Html>
    </group>
  )
}
