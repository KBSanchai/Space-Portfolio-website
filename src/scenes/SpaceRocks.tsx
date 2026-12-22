import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { makeBody, usePlayBodies } from './usePlayBodies'

type Props = {
  /** World-space resting spots, one rock each. */
  homes: THREE.Vector3[]
  /** Size range of the rocks. */
  minSize?: number
  maxSize?: number
  seed?: number
  reducedMotion: boolean
}


// Small seeded random so every visit has the same rocks.
export function mulberry(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A lumpy, chipped rock: a sphere pushed in and out by layered waves, then flat-shaded. */
export function rockGeometry(rand: () => number) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 3)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  g = mergeVertices(g) // shared vertices, so displacing never tears the surface
  const p = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const waves = Array.from({ length: 5 }, () => ({
    dir: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    freq: 1.5 + rand() * 3.5,
    amp: 0.05 + rand() * 0.12,
    off: rand() * 10,
  }))
  // A couple of flat "fracture" faces make it look broken off something bigger.
  const cuts = Array.from({ length: 2 }, () => ({
    n: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    d: 0.55 + rand() * 0.25,
  }))
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    let r = 1
    for (const w of waves) r += Math.sin(v.dot(w.dir) * w.freq + w.off) * w.amp
    v.multiplyScalar(r)
    for (const c of cuts) {
      const over = v.dot(c.n) - c.d
      if (over > 0) v.addScaledVector(c.n, -over)
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.scale(1, 0.75 + rand() * 0.3, 0.8 + rand() * 0.3)
  g = g.toNonIndexed() // per-face normals → crisp facets
  g.computeVertexNormals()
  return g
}

// Floating rocks you can play with (physics in usePlayBodies).
export function SpaceRocks({ homes, minSize = 1.2, maxSize = 3.4, seed = 7, reducedMotion }: Props) {
  const meshes = useRef<(THREE.Object3D | null)[]>([])

  const { rocks, geometries } = useMemo(() => {
    const rand = mulberry(seed)
    const geometries = Array.from({ length: 4 }, () => rockGeometry(rand))
    const rocks = homes.map((h) => makeBody(h, minSize + Math.pow(rand(), 1.6) * (maxSize - minSize), rand))
    return { rocks, geometries }
  }, [homes, minSize, maxSize, seed])

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#35302d',
        roughness: 0.92,
        metalness: 0.05,
        flatShading: true,
        envMapIntensity: 0.7,
      }),
    [],
  )

  useEffect(
    () => () => {
      geometries.forEach((g) => g.dispose())
      material.dispose()
    },
    [geometries, material],
  )

  const bind = usePlayBodies({ bodies: rocks, objects: meshes, reducedMotion })

  return (
    <group>
      {rocks.map((r, i) => (
        <mesh
          key={i}
          ref={(m) => {
            meshes.current[i] = m
          }}
          geometry={geometries[i % geometries.length]}
          material={material}
          position={r.pos}
          scale={r.radius}
          rotation={[r.phase, r.phase * 2, r.phase * 0.5]}
          {...bind(i)}
        />
      ))}
    </group>
  )
}
