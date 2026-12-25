import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { cinema } from '../lib/cinema'
import { tour, type Spot } from '../lib/tour'

/** Reports where the guide's current subject is on screen (see lib/tour). */
export function TourProbe({ spots }: { spots: Record<Spot, { position: THREE.Vector3; radius: number }> }) {
  const looking = useRef(false)
  const v = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera, size }) => {
    const spot = tour.spot && spots[tour.spot]
    if (!spot || cinema.get().active) {
      tour.at.on = false
      if (looking.current && !cinema.get().active) cinema.look(false)
      looking.current = false
      return
    }
    const { position: p, radius } = spot
    // Portrait screens are too narrow to show what's beside the path: turn to face it.
    // Aim above it, so it sits low with room for the robot and its bubble on top.
    const cam = camera as THREE.PerspectiveCamera
    if (size.width / size.height < 0.9) {
      looking.current = true
      const up = cam.position.distanceTo(p) * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * 0.3
      cinema.look(true, p.x, p.y + up, p.z)
    }
    v.copy(p).project(cam)
    const { at } = tour
    at.x = (v.x * 0.5 + 0.5) * size.width
    at.y = (-v.y * 0.5 + 0.5) * size.height
    at.r = (radius / cam.position.distanceTo(p) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) * (size.height / 2)
    at.on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1
  })
  return null
}
