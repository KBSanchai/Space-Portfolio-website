import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Ship } from './Ship'
import { frameAt, frameVectors, pointAt, progressToU, tangentAt } from './flightPath'
import { scrollState } from '../lib/scrollState'
import { sound } from '../lib/sound'
import { cinema } from '../lib/cinema'
import { collapse } from '../lib/collapse'
import { gravity } from '../lib/gravity'
import { wormhole } from '../lib/wormhole'

const CHASE_DISTANCE = 17
const CHASE_HEIGHT = 3.5
const LOOK_AHEAD = 8
const FRAME_SHIFT = 6 // how far the ship moves off-centre on screen (wide screens)
const LOOK_LIFT = 3.2 // aim above the ship so it sits low, under the headline
// The black hole disk's normal (matches BlackHoleModel's tilt): the dive comes in from above it.
const DISK_NORMAL = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(0.32, 0, -0.12))
const DIVE_STOP = 140 // how close the dive gets to the centre (outside the disk's edge)
const BASE_FOV = 55
const FOV_KICK = 9 // extra degrees of field of view at full speed
const WARP_KICK = 16 // and more on top during a warp map jump

type Props = { entered: boolean; reducedMotion: boolean }

// Moves the ship along the flight path with scroll, and flies the camera behind it.
export function FlightRig({ entered, reducedMotion }: Props) {
  const { camera, pointer } = useThree()
  const ship = useRef<THREE.Group>(null)
  const thrust = useMemo(() => ({ value: 0 }), [])

  const s = useMemo(
    () => ({
      p: 0,
      intro: 1, // 1 = orbiting launch view, 0 = chase view
      bank: 0,
      frame: 0,
      camPos: new THREE.Vector3(0, 4, 30),
      look: new THREE.Vector3(0, 0, 0),
      // scratch vectors
      pos: new THREE.Vector3(),
      tan: new THREE.Vector3(),
      tanAhead: new THREE.Vector3(),
      side: new THREE.Vector3(),
      up: new THREE.Vector3(),
      chase: new THREE.Vector3(),
      orbit: new THREE.Vector3(),
      target: new THREE.Vector3(),
      lookTarget: new THREE.Vector3(),
      // cinematic state
      focusW: 0,
      zoom: 0,
      warp: 0,
      focusPt: new THREE.Vector3(),
      finalLook: new THREE.Vector3(),
      hole: new THREE.Vector3(),
      dive: new THREE.Vector3(),
    }),
    [],
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const time = state.clock.elapsedTime

    // Progress along the journey (already smoothed by Lenis; a little extra damping).
    const targetP = entered ? scrollState.progress : 0
    // After the black hole, cut straight to the start instead of flying back.
    const snap = collapse.snap > 0
    if (snap) collapse.snap -= 1
    s.p = snap ? targetP : THREE.MathUtils.damp(s.p, targetP, 6, dt)
    s.intro = THREE.MathUtils.damp(s.intro, entered ? 0 : 1, 1.4, dt)

    const u = progressToU(s.p)
    pointAt(u, s.pos)
    tangentAt(u, s.tan)
    frameVectors(s.tan, s.side, s.up)

    // Gentle idle bob so the ship feels alive while parked on a chapter.
    if (!reducedMotion) s.pos.addScaledVector(s.up, Math.sin(time * 1.2) * 0.12)

    // A wormhole trip carries the ship and camera along together, on top of the
    // normal flight (added last, so the smoothing below doesn't lag behind it).
    const w = wormhole.ship
    if (!wormhole.active()) {
      w.x = s.pos.x
      w.y = s.pos.y
      w.z = s.pos.z
      w.dx = s.tan.x
      w.dy = s.tan.y
      w.dz = s.tan.z
    }

    // --- Ship pose ---
    if (ship.current) {
      ship.current.position.copy(s.pos)
      ship.current.lookAt(s.target.copy(s.pos).add(s.tan))
      // Bank into upcoming turns.
      tangentAt(u + 0.015, s.tanAhead)
      const turn = s.tanAhead.sub(s.tan).dot(s.side)
      const targetBank = THREE.MathUtils.clamp(-turn * 7, -0.35, 0.35)
      s.bank = THREE.MathUtils.damp(s.bank, targetBank, 3, dt)
      ship.current.rotateZ(s.bank + (reducedMotion ? 0 : Math.sin(time * 0.9) * 0.03))
      // Dragged into the black hole: spiralling, stretching, shrinking.
      const k = collapse.ship
      if (k > 0) {
        const e = k * k
        s.hole.set(collapse.center.x, collapse.center.y, collapse.center.z)
        ship.current.position.lerp(s.hole, e)
        ship.current.rotateZ(e * 14)
        ship.current.scale.set(1 - e * 0.95, 1 - e * 0.95, 1 + e * 2.5)
      } else if (ship.current.scale.z !== 1) ship.current.scale.setScalar(1)
      if (wormhole.active()) {
        // Pulled along ahead of the camera, drifting and rolling through the tunnel.
        const d = wormhole.drift
        ship.current.position
          .addScaledVector(s.tan, wormhole.push + wormhole.lead)
          .addScaledVector(s.side, d * 1.6)
          .addScaledVector(s.up, Math.abs(d) * 0.7)
        ship.current.rotateZ(wormhole.spin - d * 0.35)
        const k = wormhole.stretch
        ship.current.scale.set(1 - k * 0.35, 1 - k * 0.35, 1 + k * 1.6)
      }
    }

    // Engine burn follows scroll speed.
    const speed = Math.max(Math.min(Math.abs(scrollState.velocity) / 25, 1), scrollState.warp)
    thrust.value = THREE.MathUtils.damp(thrust.value, entered ? 0.15 + speed * 0.85 : 0.08, 5, dt)
    // Shared, smoothed speed for warp streaks and engine sound.
    scrollState.speed = THREE.MathUtils.damp(scrollState.speed, entered ? speed : 0, 4, dt)
    sound.setSpeed(scrollState.speed)

    // Speed kick: the field of view widens a little at warp.
    const cam = camera as THREE.PerspectiveCamera
    s.zoom = THREE.MathUtils.damp(s.zoom, reducedMotion ? 0 : cinema.zoom, 1.2, dt)
    s.warp = THREE.MathUtils.damp(s.warp, scrollState.warp, 3, dt)
    const fov = BASE_FOV + (reducedMotion ? 0 : scrollState.speed * FOV_KICK + s.warp * WARP_KICK + wormhole.fov) - s.zoom
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }

    // --- Camera ---
    s.frame = THREE.MathUtils.damp(s.frame, frameAt(s.p), 3, dt)
    const parallax = reducedMotion ? 0 : 1

    // Chase position: behind and above the ship, nudged by the mouse.
    s.chase
      .copy(s.pos)
      .addScaledVector(s.tan, -CHASE_DISTANCE)
      .addScaledVector(s.up, CHASE_HEIGHT + pointer.y * 0.8 * parallax)
      .addScaledVector(s.side, pointer.x * 1.4 * parallax)

    // Launch view: a slow orbit around the parked ship.
    const a = time * 0.12 + 0.8
    s.orbit.set(s.pos.x + Math.sin(a) * 10, s.pos.y + 2.5, s.pos.z + Math.cos(a) * 10)

    s.target.lerpVectors(s.chase, s.orbit, s.intro)
    s.camPos.x = THREE.MathUtils.damp(s.camPos.x, s.target.x, 4, dt)
    s.camPos.y = THREE.MathUtils.damp(s.camPos.y, s.target.y, 4, dt)
    s.camPos.z = THREE.MathUtils.damp(s.camPos.z, s.target.z, 4, dt)
    if (snap) {
      s.camPos.copy(s.target)
      s.frame = frameAt(s.p)
      s.focusW = 0
    }
    camera.position.copy(s.camPos)

    // Cinematic focus: pull back and up a little, then turn to look at the subject.
    s.focusW = THREE.MathUtils.damp(s.focusW, cinema.focus.on ? 1 : 0, 2.2, dt)
    const fw = s.focusW * s.focusW * (3 - 2 * s.focusW)
    if (fw > 0.001) camera.position.addScaledVector(s.tan, -7 * fw).addScaledVector(s.up, 3 * fw)
    // The black hole dive: the camera falls toward the horizon behind the ship.
    if (collapse.dolly > 0) {
      s.hole.set(collapse.center.x, collapse.center.y, collapse.center.z)
      s.dive.copy(camera.position).sub(s.hole).normalize().addScaledVector(DISK_NORMAL, 0.75).normalize()
      s.dive.multiplyScalar(DIVE_STOP).add(s.hole)
      camera.position.lerp(s.dive, collapse.dolly)
    }

    // Look ahead of the ship, shifted so the ship sits beside the text on wide
    // screens, and below it on narrow ones.
    const aspect = state.size.width / state.size.height
    const wide = THREE.MathUtils.smoothstep(aspect, 0.9, 1.5)
    const chase = 1 - s.intro
    s.lookTarget
      .copy(s.pos)
      .addScaledVector(s.tan, LOOK_AHEAD * chase)
      .addScaledVector(s.side, -s.frame * FRAME_SHIFT * wide * chase)
      // Centred chapters (frame 0) and narrow screens need the ship lower.
      .addScaledVector(s.up, (LOOK_LIFT + Math.max(1 - wide, 1 - Math.abs(s.frame)) * 2.8) * chase)
    if (snap) s.look.copy(s.lookTarget)
    else s.look.lerp(s.lookTarget, 1 - Math.exp(-6 * dt))
    if (cinema.focus.on) s.focusPt.set(cinema.focus.x, cinema.focus.y, cinema.focus.z)
    s.finalLook.lerpVectors(s.look, s.focusPt, fw)
    // Narrow screens tip down a little to show the spacetime grid.
    if (gravity.amount > 0) s.finalLook.addScaledVector(s.up, -5 * gravity.amount * (1 - wide))
    if (wormhole.active()) {
      // Low beside the ship while the portal opens; high above it on arrival.
      const { hero, crane } = wormhole
      camera.position
        .addScaledVector(s.tan, wormhole.push + hero * (wide * 13 - 9) - crane * 3)
        .addScaledVector(s.side, (hero * 7 - crane * 5) * (0.3 + 0.7 * wide))
        .addScaledVector(s.up, crane * 6 - hero * 5)
      s.finalLook.addScaledVector(s.tan, wormhole.push)
      // Down the wormhole, to a point well past the portal so passing it doesn't swing the view.
      // From the side the view aims nearer, to hold both the ship and the portal.
      s.focusPt.set(w.x, w.y + 1.5, w.z).addScaledVector(s.tan, 120 - hero * 96)
      s.finalLook.lerp(s.focusPt, wormhole.aim)
    }
    camera.lookAt(s.finalLook)
    if (wormhole.roll) camera.rotateZ(wormhole.roll)

    // Camera shake: trauma squared, so small kicks stay subtle and big ones hit hard.
    cinema.shake = Math.max(0, cinema.shake - dt * 1.4)
    if (!reducedMotion && cinema.shake > 0) {
      const t2 = cinema.shake * cinema.shake
      const k = time * 38
      camera.position.x += (Math.sin(k * 1.1) + Math.sin(k * 2.3) * 0.5) * 0.55 * t2
      camera.position.y += (Math.sin(k * 1.7 + 1) + Math.sin(k * 3.1) * 0.5) * 0.55 * t2
      camera.rotateZ(Math.sin(k * 0.9 + 2) * 0.035 * t2)
    }
  })

  return <Ship ref={ship} thrust={thrust} />
}
