import type React from 'react'
import { labelLayer } from './labelLayer'
import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import { loadProgress } from '../lib/loadProgress'
import { Starfield } from './Starfield'
import { FlightRig } from './FlightRig'
import { anchor, Worlds } from './Worlds'
import { Swallow } from './Swallow'
import { Sun } from './Sun'
import { FADE_FAR, FADE_NEAR, SUN_DIR } from './lighting'
import { SceneEnvironment } from './Environment'
import { preloadLateModels, preloadLaunchModels } from './Model'
import { SpacetimeGrid } from './SpacetimeGrid'
import { Bloom } from './Bloom'
import { Warp } from './Warp'
import { Wormhole } from './Wormhole'

// Start downloading the launch-screen models straight away, while the countdown runs.
preloadLaunchModels()

// Mirror download progress for the launch loader (which avoids importing three.js).
useProgress.subscribe((s) => {
  loadProgress.active = s.active
  loadProgress.loaded = s.loaded
  loadProgress.total = s.total
})

type Props = { entered: boolean; reducedMotion: boolean }

// Where the universe falls when the black hole is clicked (matches Worlds).
const BLACK_HOLE = anchor(7, 200, 98, 84)

const sunLight = SUN_DIR.clone().multiplyScalar(100).toArray()
const rimLight = SUN_DIR.clone().multiplyScalar(-100).setY(20).toArray()

export function Universe({ entered, reducedMotion }: Props) {
  // Adaptive quality: if the device can't keep a smooth frame rate, step down —
  // first render at 1x pixel ratio, then drop the bloom pass.
  const [quality, setQuality] = useState(2)
  const lower = () => setQuality((q) => Math.max(q - 1, 0))

  // The rest of the universe loads once the visitor is in.
  useEffect(() => {
    if (entered) preloadLateModels()
  }, [entered])

  return (
    <div className="fixed inset-0 z-0" aria-hidden="true" ref={labelLayer as React.RefObject<HTMLDivElement>}>
      <Canvas
        dpr={quality >= 2 ? [1, 2] : 1}
        camera={{ fov: 55, near: 0.1, far: 900, position: [0, 4, 30] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        // The chapter text sits above the canvas, so listen for pointer events on
        // the whole page: clicks that land on empty space still reach the moons.
        eventSource={document.getElementById('root') ?? undefined}
        eventPrefix="client"
        // Dev only: expose the renderer for performance checks in the console.
        onCreated={(st) => {
          if (import.meta.env.DEV) (window as unknown as { __r3f?: unknown }).__r3f = st
        }}
      >
        <color attach="background" args={['#04050a']} />
        {/* Standard materials fade on the same distances as the custom shaders */}
        <fog attach="fog" args={['#04050a', FADE_NEAR, FADE_FAR]} />

        {/* Sun key light (matches the planet shaders), cool rim, faint fill */}
        <ambientLight intensity={0.3} color="#9aa6c8" />
        <directionalLight position={sunLight} intensity={2.6} color="#ffe2c4" />
        <directionalLight position={rimLight} intensity={1.2} color="#7f9cff" />

        <SceneEnvironment />
        <Sun />
        <Swallow center={BLACK_HOLE} reducedMotion={reducedMotion}>
        <Starfield reducedMotion={reducedMotion} />
        <Warp reducedMotion={reducedMotion} />
        <Worlds reducedMotion={reducedMotion} late={entered} />
        </Swallow>
        <Suspense fallback={null}>
          <FlightRig entered={entered} reducedMotion={reducedMotion} />
          <Wormhole late={entered} />
          <SpacetimeGrid reducedMotion={reducedMotion} />
        </Suspense>
        {quality >= 1 && <Bloom />}
        <PerformanceMonitor onDecline={lower} flipflops={3} onFallback={() => setQuality(0)} />
      </Canvas>
    </div>
  )
}
