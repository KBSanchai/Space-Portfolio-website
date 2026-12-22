import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { clearOf, clearOfNav, labelLayer } from './labelLayer'
import { certifications, hackathons } from '../data/experience'
import { scrollState } from '../lib/scrollState'

type Props = {
  /** Scroll progress at which the achievements chapter is centred. */
  chapterProgress: number
  reducedMotion: boolean
}

const WARM = new THREE.Color('#ffb46b')
const COOL = new THREE.Color('#8fb4ff')

// Hand-placed star map (x, y, z) so the shape reads as a constellation, not noise.
// Hackathons run along the top arc, certifications along the lower one.
const LAYOUT: [number, number, number][] = [
  [-4, 9, 0], // 3rd place — the brightest star
  [-13, 6, 3],
  [5, 7, -2],
  [14, 4, 1],
  [-15, -3, 2],
  [-7, -6, -1],
  [1, -4, 2],
  [9, -7, 0],
  [16, -3, -2],
]

/** Soft round glow texture, generated once (no image file). */
export function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

// Achievements as a constellation: each one a star, joined by lines that draw
// themselves in as the ship arrives.
export function Constellation({ chapterProgress, reducedMotion }: Props) {
  const stars = useMemo(
    () => [
      ...hackathons.map((h, i) => ({ label: h.name.replace('3rd Place — ', '3rd · '), warm: true, size: i === 0 ? 2.2 : 1.3 })),
      ...certifications.map((c) => ({ label: c.by, warm: false, size: 1.1 })),
    ].slice(0, LAYOUT.length),
    [],
  )

  const tex = useMemo(glowTexture, [])
  const group = useRef<THREE.Group>(null)
  const labels = useRef<(HTMLDivElement | null)[]>([])

  // Lines: hackathon arc, certification arc, and two ties between them.
  const { lineGeo, segments } = useMemo(() => {
    const pairs: [number, number][] = [
      [1, 0], [0, 2], [2, 3], // top arc
      [4, 5], [5, 6], [6, 7], [7, 8], // bottom arc
      [1, 4], [3, 8], // ties
    ]
    const pos = new Float32Array(pairs.length * 6)
    pairs.forEach(([a, b], i) => {
      pos.set(LAYOUT[a], i * 6)
      pos.set(LAYOUT[b], i * 6 + 3)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return { lineGeo: g, segments: pairs.length }
  }, [])

  const lineMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#c9d6ff',
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    [],
  )

  useFrame((state) => {
    const d = Math.abs(scrollState.progress - chapterProgress)
    // Lines trace in over the approach; labels appear once you're there.
    const draw = 1 - THREE.MathUtils.smoothstep(d, 0.02, 0.12)
    lineGeo.setDrawRange(0, Math.round(draw * segments) * 2)
    const near = 1 - THREE.MathUtils.smoothstep(d, 0.03, 0.08)
    labels.current.forEach((l) => {
      if (!l) return
      const o = near > 0.02 ? near * clearOfNav(l) * clearOf(l, '#achievements h2, #achievements p, #achievements li, #achievements h3', 6) : near
      l.style.opacity = String(o)
      l.style.visibility = o < 0.02 ? 'hidden' : 'visible'
    })
    // Twinkle.
    if (!reducedMotion && group.current) {
      const t = state.clock.elapsedTime
      group.current.children.forEach((c, i) => {
        if (!(c as THREE.Sprite).isSprite) return
        const base = stars[i]?.size ?? 1
        c.scale.setScalar(base * 2.4 * (0.85 + 0.15 * Math.sin(t * 2.2 + i * 1.7)))
      })
    }
  })

  return (
    <group>
      <lineSegments geometry={lineGeo} material={lineMat} frustumCulled={false} />
      <group ref={group}>
        {stars.map((s, i) => (
          <sprite key={i} position={LAYOUT[i]} scale={s.size * 2.4}>
            <spriteMaterial
              map={tex}
              color={(s.warm ? WARM : COOL).clone().multiplyScalar(1.8)}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              fog={false}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
      {stars.map((s, i) => (
        <Html wrapperClass="scene-label"
          key={i}
          position={[LAYOUT[i][0], LAYOUT[i][1] - s.size * 1.1 - 0.6, LAYOUT[i][2]]}
          center
          portal={labelLayer}
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            ref={(el) => {
              labels.current[i] = el
            }}
            aria-hidden="true"
            className={`font-mono text-[10px] tracking-[0.18em] whitespace-nowrap uppercase [text-shadow:0_0_10px_rgba(0,0,0,0.9)] ${
              s.warm ? 'text-[#ffcf9e]' : 'text-[#b9ccff]'
            }`}
            style={{ opacity: 0, visibility: 'hidden' }}
          >
            {s.label}
          </div>
        </Html>
      ))}
    </group>
  )
}
