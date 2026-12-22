import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

type Props = {
  /** Glow strength. */
  strength?: number
  /** How far the glow spreads (0–1). */
  radius?: number
  /** Only pixels brighter than this glow (linear, before tone mapping). */
  threshold?: number
}

// Glow on the brightest things only — engine trails, the sun, the photon ring,
// crystals and plant bulbs — using three's built-in bloom (no extra dependency).
// Taking over rendering: useFrame with priority 1 stops R3F's own render call.
export function Bloom({ strength = 0.45, radius = 0.35, threshold = 1.05 }: Props) {
  const { gl, scene, camera, size } = useThree()

  const { composer, bloom } = useMemo(() => {
    // Half-float target keeps bright values above 1 so the threshold works.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold)
    composer.addPass(bloom)
    composer.addPass(new OutputPass()) // tone mapping + sRGB, as the plain renderer would do
    return { composer, bloom }
  }, [gl, scene, camera, strength, radius, threshold])

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
    // The bloom blur doesn't need full resolution; half is plenty and much cheaper.
    bloom.resolution.set(size.width / 2, size.height / 2)
  }, [composer, bloom, gl, size])

  useEffect(() => () => composer.dispose(), [composer])

  useFrame((_, delta) => composer.render(delta), 1)
  return null
}
