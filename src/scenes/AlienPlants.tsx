import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry } from './Nebula'

type Props = {
  planetRadius: number
  count?: number
  /** 0 → bare, 1 → fully grown. Read every frame. */
  growth: { value: number }
  reducedMotion: boolean
}

// Glowing alien stalks that sprout across the planet's surface as you approach.
export function AlienPlants({ planetRadius, count = 200, growth, reducedMotion }: Props) {
  const stalks = useRef<THREE.InstancedMesh>(null)
  const bulbs = useRef<THREE.InstancedMesh>(null)

  const data = useMemo(() => {
    const rand = mulberry(42)
    const up = new THREE.Vector3(0, 1, 0)
    return Array.from({ length: count }, () => {
      // Random point on the sphere.
      const u = rand() * 2 - 1
      const th = rand() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      const normal = new THREE.Vector3(s * Math.cos(th), u, s * Math.sin(th))
      const quat = new THREE.Quaternion().setFromUnitVectors(up, normal)
      // Lean a little so they don't look planted by a ruler.
      quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5)))
      return {
        base: normal.clone().multiplyScalar(planetRadius * 0.995),
        quat,
        height: 1.6 + Math.pow(rand(), 1.6) * 4.4,
        delay: rand() * 0.6,
        sway: rand() * Math.PI * 2,
        hue: rand(),
      }
    })
  }, [count, planetRadius])

  const stalkGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.04, 0.18, 1, 6, 1)
    g.translate(0, 0.5, 0) // origin at the base
    return g
  }, [])
  const bulbGeo = useMemo(() => new THREE.SphereGeometry(0.4, 12, 10), [])

  // Per-instance bulb colours: teal → green → pink.
  useEffect(() => {
    if (!bulbs.current) return
    const palette = [new THREE.Color('#4dfff0'), new THREE.Color('#9dff6a'), new THREE.Color('#ff7ad9')]
    const c = new THREE.Color()
    data.forEach((d, i) => {
      const k = d.hue * (palette.length - 1)
      const a = Math.floor(k)
      c.copy(palette[a]).lerp(palette[Math.min(a + 1, palette.length - 1)], k - a)
      // Above 1.0 so the bulbs pass the bloom threshold and glow like bioluminescence.
      c.multiplyScalar(2.0)
      bulbs.current!.setColorAt(i, c)
    })
    if (bulbs.current.instanceColor) bulbs.current.instanceColor.needsUpdate = true
  }, [data])

  const m = useMemo(() => new THREE.Matrix4(), [])
  const scl = useMemo(() => new THREE.Vector3(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const swayQ = useMemo(() => new THREE.Quaternion(), [])
  const swayE = useMemo(() => new THREE.Euler(), [])
  const tipLocal = useMemo(() => new THREE.Vector3(), [])
  const last = useRef(-1)

  useFrame((state) => {
    const g = growth.value
    const t = state.clock.elapsedTime
    // Skip work when fully bare and unchanged.
    if (g === 0 && last.current === 0) return
    last.current = g
    if (!stalks.current || !bulbs.current) return

    data.forEach((d, i) => {
      // Each plant starts growing at its own moment, then eases up.
      const local = THREE.MathUtils.clamp((g - d.delay * 0.6) / 0.4, 0, 1)
      const h = d.height * (1 - Math.pow(1 - local, 3))
      const sway = reducedMotion ? 0 : Math.sin(t * 1.3 + d.sway) * 0.08 * local
      swayE.set(sway, 0, sway * 0.6)
      q.copy(d.quat).multiply(swayQ.setFromEuler(swayE))

      scl.set(Math.max(local, 0.001), Math.max(h, 0.001), Math.max(local, 0.001))
      m.compose(d.base, q, scl)
      stalks.current!.setMatrixAt(i, m)

      // Bulb sits on the tip.
      tipLocal.set(0, h, 0).applyQuaternion(q)
      pos.copy(d.base).add(tipLocal)
      const b = Math.max(local * (0.8 + 0.2 * Math.sin(t * 2 + d.sway)), 0.001)
      scl.set(b, b, b)
      m.compose(pos, q, scl)
      bulbs.current!.setMatrixAt(i, m)
    })
    stalks.current.instanceMatrix.needsUpdate = true
    bulbs.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={stalks} args={[stalkGeo, undefined, count]} frustumCulled={false}>
        <meshStandardMaterial color="#1f6a4f" emissive="#13a37a" emissiveIntensity={0.6} roughness={0.6} />
      </instancedMesh>
      <instancedMesh ref={bulbs} args={[bulbGeo, undefined, count]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}
