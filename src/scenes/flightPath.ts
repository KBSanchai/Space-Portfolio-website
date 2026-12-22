import * as THREE from 'three'
import { chapters } from '../data/chapters'

// One waypoint per chapter. The ship reaches waypoint i exactly when chapter i
// fills the screen (scroll progress = i / (chapters - 1)).
// `frame` shifts the ship sideways on screen so it never sits under the text:
//   +1 → ship on the right (text on the left), -1 → ship on the left, 0 → centred.
export const waypoints: { pos: THREE.Vector3; frame: number }[] = [
  { pos: new THREE.Vector3(0, -2, 10), frame: 0 }, // 00 Launch
  { pos: new THREE.Vector3(10, 4, -100), frame: 1 }, // 01 Liftoff
  { pos: new THREE.Vector3(-18, 0, -210), frame: -1 }, // 02 Home Planet
  { pos: new THREE.Vector3(12, 8, -320), frame: 1 }, // 03 Tech Nebula
  { pos: new THREE.Vector3(-10, -6, -430), frame: -1 }, // 04 Project Systems
  { pos: new THREE.Vector3(16, 2, -540), frame: 1 }, // 05 Living Planet
  { pos: new THREE.Vector3(-14, 6, -650), frame: -1 }, // 06 Constellation
  { pos: new THREE.Vector3(0, 0, -760), frame: 0 }, // 07 Deep Space Signal
]

if (waypoints.length !== chapters.length) {
  console.warn('flightPath: waypoint count does not match chapter count')
}

const curve = new THREE.CatmullRomCurve3(
  waypoints.map((w) => w.pos),
  false,
  'centripetal',
)

// The curve's own parameter is not proportional to the waypoints, so build a
// lookup that maps "chapter progress" → curve parameter, keeping each waypoint
// exactly at i / (n - 1).
const n = waypoints.length
const waypointU: number[] = (() => {
  const lengths = curve.getLengths(2000)
  const total = lengths[lengths.length - 1]
  // Catmull-Rom passes through control point i at t = i / (n - 1).
  return waypoints.map((_, i) => {
    const t = i / (n - 1)
    const idx = Math.round(t * (lengths.length - 1))
    return lengths[idx] / total
  })
})()

/** Convert page progress (0–1) to an arc-length parameter on the curve. */
export function progressToU(p: number) {
  const x = THREE.MathUtils.clamp(p, 0, 1) * (n - 1)
  const i = Math.min(Math.floor(x), n - 2)
  const f = x - i
  return THREE.MathUtils.lerp(waypointU[i], waypointU[i + 1], f)
}

/** Framing value for a page progress, eased between chapters. */
export function frameAt(p: number) {
  const x = THREE.MathUtils.clamp(p, 0, 1) * (n - 1)
  const i = Math.min(Math.floor(x), n - 2)
  const f = THREE.MathUtils.smoothstep(x - i, 0, 1)
  return THREE.MathUtils.lerp(waypoints[i].frame, waypoints[i + 1].frame, f)
}

const tmp = new THREE.Vector3()
export function pointAt(u: number, target = new THREE.Vector3()) {
  return curve.getPointAt(THREE.MathUtils.clamp(u, 0, 1), target)
}
export function tangentAt(u: number, target = new THREE.Vector3()) {
  return curve.getTangentAt(THREE.MathUtils.clamp(u, 0, 1), target).normalize()
}

/** Side (right) and up vectors for a tangent, using world up as reference. */
export function frameVectors(tangent: THREE.Vector3, side: THREE.Vector3, up: THREE.Vector3) {
  side.crossVectors(tangent, tmp.set(0, 1, 0)).normalize()
  up.crossVectors(side, tangent).normalize()
}

/** Sampled path, for clearance checks. */
let samples: THREE.Vector3[] | null = null
function pathSamples() {
  if (!samples) samples = curve.getSpacedPoints(1200)
  return samples
}

/**
 * Push `p` away from the flight path until it is at least `clearance` from it,
 * so scenery never sits where the ship flies through. Returns `p`.
 */
export function keepClearOfPath(p: THREE.Vector3, clearance: number) {
  let best = Infinity
  let closest = pathSamples()[0]
  for (const q of pathSamples()) {
    const d = q.distanceToSquared(p)
    if (d < best) {
      best = d
      closest = q
    }
  }
  const dist = Math.sqrt(best)
  if (dist >= clearance) return p
  const away = p.clone().sub(closest)
  // Dead centre on the path: move it straight down, out of the ship's way.
  if (away.lengthSq() < 1e-6) away.set(0, -1, 0)
  return p.copy(closest).addScaledVector(away.normalize(), clearance)
}

export { curve as flightCurve }
