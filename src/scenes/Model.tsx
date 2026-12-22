import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

// All web-ready models (built by scripts/optimize-models.ps1, meshopt-compressed).
export const MODELS = {
  fighter: '/models/fighter.glb',
  gunship: '/models/gunship.glb',
  mech: '/models/mech.glb',
  colony: '/models/colony.glb',
  earth: '/models/earth.glb',
  firePlanet: '/models/fire-planet.glb',
  pixelPlanet: '/models/pixel-planet.glb',
  moonBarren: '/models/moon-barren.glb',
  moonDark: '/models/moon-dark.glb',
  moonDesert: '/models/moon-desert.glb',
  moonSand: '/models/moon-sand.glb',
  blackHole: '/models/black-hole.glb',
  station: '/models/station.glb',
} as const

// Loading order. The launch screen only needs the ship and the mech, so the
// loader waits for just those (~2.7 MB). Everything else starts downloading the
// moment the visitor enters, in the order the chapters appear, and pops in
// long before the ship gets there.
const LAUNCH: string[] = [MODELS.fighter, MODELS.mech]
const LATE: string[] = [
  MODELS.firePlanet,
  MODELS.earth,
  MODELS.colony,
  MODELS.pixelPlanet,
  MODELS.moonDark,
  MODELS.moonBarren,
  MODELS.moonDesert,
  MODELS.moonSand,
  MODELS.station,
  MODELS.gunship,
  MODELS.blackHole,
]

// useGLTF(url, useDraco, useMeshopt): no Draco (avoids fetching a decoder), meshopt on.
export function preloadLaunchModels() {
  LAUNCH.forEach((url) => useGLTF.preload(url, false, true))
}
let lateStarted = false
export function preloadLateModels() {
  if (lateStarted) return
  lateStarted = true
  LATE.forEach((url) => useGLTF.preload(url, false, true))
}

type Props = {
  url: string
  /** Largest dimension after scaling, in world units. */
  size: number
  /** Which axis `size` measures: 'max' (default) or a specific axis. */
  fit?: 'max' | 'x' | 'y' | 'z'
  /** Anchor point: 'center' (default) or 'bottom' (feet on y = 0). */
  anchor?: 'center' | 'bottom'
  rotation?: [number, number, number]
  position?: [number, number, number]
  envIntensity?: number
  /** Planets: remove gloss so they don't mirror the studio environment. */
  matte?: boolean
  /** Planets: glow faintly with their own colour texture so the night side reads. */
  selfLight?: number
  /** Set false for distant backdrops that should not fade into the fog. */
  fog?: boolean
}

/** Loads a GLB, scales it to `size` and centres it on the origin. */
export function Model({
  url,
  size,
  fit = 'max',
  anchor = 'center',
  rotation,
  position,
  envIntensity = 1,
  matte = false,
  selfLight = 0,
  fog = true,
}: Props) {
  const { scene } = useGLTF(url, false, true)

  const { object, scale, offset } = useMemo(() => {
    const object = scene.clone(true)
    object.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      // Clone materials so per-instance tweaks don't leak into the cached model.
      const mats = src.map((m) => m.clone())
      mesh.material = Array.isArray(mesh.material) ? mats : mats[0]
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial
        if (!('envMapIntensity' in std)) {
          ;(m as THREE.Material & { fog: boolean }).fog = fog
          return
        }
        std.envMapIntensity = envIntensity
        if (matte) {
          std.roughness = 1
          std.metalness = 0
          std.roughnessMap = null
          std.metalnessMap = null
        }
        if (selfLight > 0 && std.map && !std.emissiveMap) {
          std.emissiveMap = std.map
          std.emissive = new THREE.Color('#ffffff')
          std.emissiveIntensity = selfLight
        }
        std.fog = fog
        std.needsUpdate = true
      })
    })
    const box = new THREE.Box3().setFromObject(object)
    const dims = box.getSize(new THREE.Vector3())
    const measure = fit === 'max' ? Math.max(dims.x, dims.y, dims.z) : dims[fit]
    const scale = size / measure
    const center = box.getCenter(new THREE.Vector3())
    if (anchor === 'bottom') center.y = box.min.y
    return { object, scale, offset: center.multiplyScalar(-scale) }
  }, [scene, size, fit, anchor, envIntensity, matte, selfLight, fog])

  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} scale={scale} position={offset} />
    </group>
  )
}
