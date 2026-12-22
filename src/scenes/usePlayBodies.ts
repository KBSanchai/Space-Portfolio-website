import { useEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { sound } from '../lib/sound'

// Shared "toy physics" for things you can play with in the scene (space rocks,
// skill crystals): the cursor nudges them aside, you can grab one and throw it,
// they knock into each other, and drift back home over time.
// On touch screens a tap flicks a body away (dragging would fight page scroll).

export type Body = {
  pos: THREE.Vector3
  vel: THREE.Vector3
  home: THREE.Vector3
  radius: number
  spin: THREE.Vector3
  phase: number
}

type Options = {
  bodies: Body[]
  /** Objects moved to each body's position (index-matched). */
  objects: RefObject<(THREE.Object3D | null)[]>
  /** Spin this child instead of the whole object (keeps labels upright). */
  spinChild?: boolean
  /** Group the bodies live in. Bodies use its local space; omit for world space. */
  space?: RefObject<THREE.Object3D | null>
  reducedMotion: boolean
  /** Idle bob height. */
  bob?: number
  /** Extra reach of the cursor nudge beyond the body radius. */
  reach?: number
  /** Pitch range for the knock sound. */
  knockPitch?: number
}

const MAX_SPEED = 70
const _ray = new THREE.Ray()
const _closest = new THREE.Vector3()
const _push = new THREE.Vector3()
const _n = new THREE.Vector3()
const _plane = new THREE.Plane()
const _hit = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _inv = new THREE.Matrix4()

/** Seeded body list helper. */
export function makeBody(home: THREE.Vector3, radius: number, rand: () => number): Body {
  return {
    pos: home.clone(),
    vel: new THREE.Vector3(),
    home: home.clone(),
    radius,
    spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.5),
    phase: rand() * Math.PI * 2,
  }
}

export function usePlayBodies({
  bodies,
  objects,
  spinChild = false,
  space,
  reducedMotion,
  bob = 0.6,
  reach = 3,
  knockPitch = 140,
}: Options) {
  const { camera, raycaster, pointer } = useThree()
  const drag = useRef<{ index: number; pointerId: number; start: number; moved: number; touch: boolean } | null>(null)
  const lastKnock = useRef(0)

  // Is a mouse over the page? (The canvas sits under the text layer, so we can't
  // ask the canvas itself.) Touch never "hovers", so it never nudges.
  const mouseInside = useRef(false)
  useEffect(() => {
    const move = (e: PointerEvent) => (mouseInside.current = e.pointerType === 'mouse')
    const leave = () => (mouseInside.current = false)
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  /** The pointer ray, in the bodies' space. */
  const pointerRay = () => {
    raycaster.setFromCamera(pointer, camera)
    _ray.copy(raycaster.ray)
    const g = space?.current
    if (g) _ray.applyMatrix4(_inv.copy(g.matrixWorld).invert())
    return _ray
  }

  useEffect(() => {
    const release = (e: PointerEvent) => {
      const d = drag.current
      if (!d || d.pointerId !== e.pointerId) return
      const b = bodies[d.index]
      // A tap (no real drag): flick it away from you.
      if (d.moved < 0.6 && performance.now() - d.start < 350) {
        const ray = pointerRay()
        b.vel
          .addScaledVector(ray.direction, 28)
          .add(_push.set(Math.random() - 0.5, Math.random() - 0.3, 0).multiplyScalar(14))
        b.spin.multiplyScalar(4)
        sound.blip(knockPitch * 1.8)
      }
      b.vel.clampLength(0, MAX_SPEED)
      drag.current = null
      document.body.style.userSelect = ''
      delete document.body.dataset.cursor
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    return () => {
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
    // pointerRay only reads refs and three objects that never change identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bodies, knockPitch])

  useFrame((state, rawDt) => {
    if (!bodies.length) return
    const dt = Math.min(rawDt, 1 / 30)
    const t = state.clock.elapsedTime

    // Skip the whole simulation when the bodies are far from the camera.
    const g = space?.current
    _hit.copy(bodies[0].home)
    if (g) _hit.applyMatrix4(g.matrixWorld)
    if (camera.position.distanceToSquared(_hit) > 220 * 220) return

    const ray = pointerRay()
    const d = drag.current

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]

      if (d && d.index === i && !d.touch) {
        // Held: follow the pointer across a plane facing the camera.
        camera.getWorldDirection(_n)
        if (g) _n.transformDirection(_inv.copy(g.matrixWorld).invert())
        _plane.setFromNormalAndCoplanarPoint(_n, b.pos)
        if (ray.intersectPlane(_plane, _hit)) {
          d.moved += _hit.distanceTo(b.pos)
          // Velocity from the hand's motion, so letting go throws it.
          b.vel.subVectors(_hit, b.pos).divideScalar(Math.max(dt, 1e-3)).multiplyScalar(0.6)
          b.pos.lerp(_hit, 0.5)
          b.spin.lerp(_push.set(b.vel.y, -b.vel.x, 0).multiplyScalar(0.05), 0.2)
        }
        continue
      }

      // Cursor nudge: push the body out of the pointer's way.
      if (mouseInside.current && !d) {
        ray.closestPointToPoint(b.pos, _closest)
        const r = b.radius + reach
        const dist = _closest.distanceTo(b.pos)
        if (dist < r) {
          _push.subVectors(b.pos, _closest)
          if (_push.lengthSq() < 1e-4) _push.set(1, 0, 0)
          const k = 1 - dist / r
          b.vel.addScaledVector(_push.normalize(), k * k * 90 * dt)
          b.spin.x += _push.y * k * dt
          b.spin.y -= _push.x * k * dt
        }
      }

      // Drift home on a soft spring, with a gentle idle bob.
      _push.copy(b.home)
      if (!reducedMotion) _push.y += Math.sin(t * 0.6 + b.phase) * bob
      _push.sub(b.pos)
      b.vel.addScaledVector(_push, 0.9 * dt)
      b.vel.multiplyScalar(Math.exp(-1.1 * dt))
      b.pos.addScaledVector(b.vel, dt)
      b.spin.multiplyScalar(Math.exp(-0.35 * dt))
    }

    // Knocks: separate overlaps and bounce along the contact normal.
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]
        const c = bodies[j]
        _n.subVectors(c.pos, a.pos)
        const dist = _n.length()
        const min = (a.radius + c.radius) * 0.85
        if (dist >= min || dist < 1e-4) continue
        _n.divideScalar(dist)
        const ma = a.radius ** 3
        const mc = c.radius ** 3
        const overlap = min - dist
        a.pos.addScaledVector(_n, (-overlap * mc) / (ma + mc))
        c.pos.addScaledVector(_n, (overlap * ma) / (ma + mc))
        const closing = _push.subVectors(a.vel, c.vel).dot(_n)
        if (closing > 0) {
          const impulse = (1.6 * closing) / (1 / ma + 1 / mc) // restitution 0.6
          a.vel.addScaledVector(_n, -impulse / ma)
          c.vel.addScaledVector(_n, impulse / mc)
          a.spin.addScalar((closing * 0.05) / a.radius)
          c.spin.addScalar((-closing * 0.05) / c.radius)
          if (closing > 6 && t - lastKnock.current > 0.12) {
            lastKnock.current = t
            sound.blip(knockPitch + Math.min(closing, 40) * 4)
          }
        }
      }
    }

    // Write to the scene.
    const objs = objects.current
    for (let i = 0; i < bodies.length; i++) {
      const o = objs?.[i]
      if (!o) continue
      const b = bodies[i]
      o.position.copy(b.pos)
      const target = spinChild ? o.children[0] : o
      const w = b.spin.length()
      if (target && w > 1e-5 && !(reducedMotion && !d)) {
        _q.setFromAxisAngle(_n.copy(b.spin).divideScalar(w), (w + (reducedMotion ? 0 : 0.08)) * dt)
        target.quaternion.premultiply(_q)
      }
    }
  })

  /** Pointer handlers for body i's hit target. */
  const bind = (i: number) => ({
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      drag.current = {
        index: i,
        pointerId: e.pointerId,
        start: performance.now(),
        moved: 0,
        touch: e.pointerType === 'touch',
      }
      if (e.pointerType !== 'touch') {
        document.body.style.userSelect = 'none' // don't select text while throwing
        document.body.dataset.cursor = 'hover'
      }
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      document.body.dataset.cursor = 'hover'
    },
    onPointerOut: () => {
      if (!drag.current) delete document.body.dataset.cursor
    },
  })

  return bind
}
