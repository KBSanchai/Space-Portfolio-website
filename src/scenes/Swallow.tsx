import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { collapse } from '../lib/collapse'
import { cinema } from '../lib/cinema'
import { sound } from '../lib/sound'
import { Vortex } from './Vortex'

// The black hole swallows the universe, in acts:
//  1. Anomaly   — a wide shot; the hole wakes, swells and spins up; the first
//                 streaks of light start to spiral in.
//  2. Tidal     — everything inside this group (stars, planets, station,
//                 drones...) breaks apart: hot debris tears off and every piece
//                 spirals in, nearest first. The vortex brightens.
//  3. The dive  — the ship is dragged in and the camera follows it, diving at
//                 the horizon while the streaks stretch into a tunnel of light.
//  4. Dark      — the page jumps back to chapter 00, everything is put back.
//  5. Rebirth   — a flash, and the journey begins again.
// The black hole itself is skipped (userData.noSwallow).

const T = {
  wake: 1.6,
  vortexIn: [0.5, 2.6],
  pullStart: 1.4,
  pullSpread: 4.4, // the last (biggest) planet starts this much after the first
  pullDur: 2.6,
  tidalCaption: 2.9,
  ship: [5.4, 3.0],
  dive: [5.6, 9.2],
  diveCaption: 6.2,
  dark: 8.6,
  jump: 9.7,
  bang: 11.0,
}

const DEBRIS = 260

type Saved = {
  obj: THREE.Object3D
  pos: THREE.Vector3
  quat: THREE.Quaternion
  scale: THREE.Vector3
  /** Extra size while it falls, so small planets read on screen. */
  boost: number
  delay: number
  radius: number
  /** Where its fall starts: just off the edge of the screen if it wasn't in view. */
  from: THREE.Vector3
  /** Swirl axis: the line of sight, so the spiral reads on screen. */
  axis: THREE.Vector3
  absorbed: boolean
}
type Chunk = { parent: number; offset: THREE.Vector3; size: number; delay: number; axis: THREE.Vector3; spin: number; hot: number }

const _q = new THREE.Quaternion()
const _v = new THREE.Vector3()
const _box = new THREE.Box3()
const _sphere = new THREE.Sphere()
const _m = new THREE.Matrix4()
const _s = new THREE.Vector3()
const _col = new THREE.Color()
const AXIS = new THREE.Vector3(0.12, 1, 0.08).normalize()
const HOT = new THREE.Color('#ff7a2a').multiplyScalar(2.2)
const COOL = new THREE.Color('#2a2622')

const band = (t: number, [a, b]: number[]) => THREE.MathUtils.clamp((t - a) / (b - a), 0, 1)
const ease = (k: number) => k * k * (3 - 2 * k)

/** The shared fall: shrink toward the hole and spiral around its axis. */
function fall(out: THREE.Vector3, from: THREE.Vector3, c: THREE.Vector3, e: number, swirl: number, axis = AXIS) {
  _q.setFromAxisAngle(axis, e * swirl)
  return out.copy(from).sub(c).multiplyScalar(Math.max(1 - e, 0.0001)).applyQuaternion(_q).add(c)
}

export function Swallow({ center, reducedMotion, children }: { center: THREE.Vector3; reducedMotion: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const scene = useThree((s) => s.scene)
  const faders = useRef<{ value: number }[]>([])
  const fogBase = useRef<[number, number] | null>(null)
  const lastGulp = useRef(0)
  const debris = useRef<THREE.InstancedMesh>(null)
  const saved = useRef<Saved[]>([])
  const chunks = useRef<Chunk[]>([])
  const start = useRef(-1)
  const flags = useRef({ tidal: false, dive: false, dark: false, jumped: false, bang: false })
  const c = useMemo(() => center.clone(), [center])
  const swirl = reducedMotion ? 0 : 4.6

  useEffect(() => {
    collapse.center = { x: c.x, y: c.y, z: c.z }
  }, [c])

  useEffect(
    () =>
      collapse.on((e) => {
        if (e !== 'start' || !group.current) return
        // Remember where everything was, how big it is, and who falls first (nearest the hole).
        const kids = group.current.children.filter((o) => !o.userData.noSwallow)
        // The view: the camera looks at the hole; build a frame on its screen plane.
        const toCam = camera.position.clone().sub(c)
        const dist = toCam.length()
        const view = toCam.clone().normalize().negate()
        const right = new THREE.Vector3().crossVectors(view, camera.up).normalize()
        const up = new THREE.Vector3().crossVectors(right, view).normalize()
        const halfH = Math.tan(THREE.MathUtils.degToRad(31)) * dist
        const halfW = halfH * Math.max(camera.aspect, 0.6)
        const raw = kids.map((obj) => {
          _box.setFromObject(obj)
          const radius = _box.isEmpty() ? 0 : _box.getBoundingSphere(_sphere).radius
          const world = obj.getWorldPosition(new THREE.Vector3())
          const ndc = world.clone().project(camera)
          const inView = Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1 && ndc.z < 1
          return { obj, radius, inView }
        })
        // Small things first, the big planets last: one after another into the hole.
        const solidOrder = raw
          .map((r, i) => [r, i] as const)
          .filter(([r]) => r.radius > 0.5 && r.radius < 300)
          .sort((a, b) => a[0].radius - b[0].radius)
          .map(([, i]) => i)
        saved.current = raw.map(({ obj, radius, inView }, i) => {
          const order = solidOrder.indexOf(i)
          const pos = obj.position.clone()
          let from = pos.clone()
          let boost = 1
          if (order >= 0 && !inView && !reducedMotion) {
            // Off-screen: start it close to the camera, just past the edge of the
            // frame, so it sweeps in big and then shrinks away into the hole.
            const a = order * 2.39996 + 0.6 // golden angle: evenly spread round the frame
            const near = 0.55 + (order % 3) * 0.08 // fraction of the way from the hole to the camera
            const k = 1 - near // the frame's size at that depth, relative to the hole's
            // Planets get a little help to read on screen.
            boost = radius > 4 ? THREE.MathUtils.clamp(16 / radius, 1, 2.2) : 1
            const r = radius * boost
            from = c
              .clone()
              .addScaledVector(view, -dist * near)
              .addScaledVector(right, Math.cos(a) * (halfW * k * 1.05 + r))
              .addScaledVector(up, Math.sin(a) * (halfH * k * 1.05 + r))
          }
          const n = Math.max(solidOrder.length - 1, 1)
          return {
            obj,
            pos,
            quat: obj.quaternion.clone(),
            scale: obj.scale.clone(),
            boost,
            delay: T.pullStart + (reducedMotion || order < 0 ? 0 : (order / n) * T.pullSpread),
            radius: order >= 0 ? radius : 0,
            from,
            axis: view.clone(),
            absorbed: false,
          }
        })
        lastGulp.current = 0
        // Lift the distance fog and the worlds' own distance fade: everything
        // must stay visible as it falls from far away into the hole.
        faders.current = []
        group.current.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined
          const u = m && (m as THREE.ShaderMaterial).uniforms?.uFadeOpen
          if (u) faders.current.push(u)
        })
        const fog = scene.fog as THREE.Fog | null
        if (fog && !fogBase.current) fogBase.current = [fog.near, fog.far]
        camera.far = 2200
        camera.updateProjectionMatrix()
        // Debris: torn off solid things (not the star field), more from bigger ones.
        const solid = saved.current.map((s, i) => [s, i] as const).filter(([s]) => s.radius > 0.5 && s.radius < 300)
        const weight = solid.reduce((a, [s]) => a + Math.sqrt(s.radius), 0) || 1
        const list: Chunk[] = []
        for (const [s, i] of solid) {
          const n = Math.max(4, Math.round((Math.sqrt(s.radius) / weight) * DEBRIS))
          for (let j = 0; j < n && list.length < DEBRIS; j++) {
            list.push({
              parent: i,
              offset: new THREE.Vector3().randomDirection().multiplyScalar(s.radius * (0.3 + Math.random() * 0.6)),
              size: Math.min(s.radius * (0.04 + Math.random() * 0.08), 2.2),
              delay: s.delay + 0.2 + Math.random() * 0.9,
              axis: new THREE.Vector3().randomDirection(),
              spin: 2 + Math.random() * 8,
              hot: Math.random(),
            })
          }
        }
        chunks.current = list
        start.current = -2 // set on the next frame, from the render clock
        flags.current = { tidal: false, dive: false, dark: false, jumped: false, bang: false }
        cinema.start()
        cinema.caption('Gravitational anomaly')
        cinema.look(true, c.x, c.y, c.z)
        cinema.zoom = -4 // wide shot first
        cinema.kick(0.3)
        sound.collapse()
      }),
    [c, reducedMotion, camera, scene],
  )

  const restore = () => {
    for (const s of saved.current) {
      s.obj.position.copy(s.pos)
      s.obj.quaternion.copy(s.quat)
      s.obj.scale.copy(s.scale)
      s.obj.visible = true
    }
    saved.current = []
    chunks.current = []
    faders.current.forEach((u) => (u.value = 0))
    faders.current = []
    const fog = scene.fog as THREE.Fog | null
    if (fog && fogBase.current) [fog.near, fog.far] = fogBase.current
    fogBase.current = null
    camera.far = 900
    camera.updateProjectionMatrix()
    if (debris.current) debris.current.visible = false
  }
  useEffect(() => restore, [])

  useFrame((state, delta) => {
    if (start.current === -1) return
    const now = state.clock.elapsedTime
    if (start.current === -2) start.current = now
    const t = now - start.current
    const f = flags.current

    // Fog and fade open up over the first second.
    if (!f.jumped) {
      const open = ease(band(t, [0, 1.2]))
      faders.current.forEach((u) => (u.value = open))
      const fog = scene.fog as THREE.Fog | null
      if (fog && fogBase.current) {
        fog.near = THREE.MathUtils.lerp(fogBase.current[0], 900, open)
        fog.far = THREE.MathUtils.lerp(fogBase.current[1], 1800, open)
      }
    }
    collapse.pulse = Math.max(0, collapse.pulse - Math.min(delta, 0.05) * 2.2)
    if (!f.jumped) {
      // ---- act 1: the hole wakes, light starts to fall ----
      collapse.swell = ease(band(t, [0, T.wake]))
      collapse.vortex = ease(band(t, T.vortexIn)) * 0.75 + ease(band(t, [T.pullStart, T.dive[0]])) * 0.25
      if (!reducedMotion) cinema.shake = Math.max(cinema.shake, 0.15 + 0.4 * ease(band(t, [0.4, T.dark])))

      // ---- act 2: tidal break-up ----
      for (const s of saved.current) {
        const k = THREE.MathUtils.clamp((t - s.delay) / T.pullDur, 0, 1)
        if (k <= 0) continue
        const e = k * k // drifts in from the edge, then accelerates into the hole
        fall(_v, s.from, c, e, swirl, s.axis)
        s.obj.position.copy(_v)
        s.obj.quaternion.copy(_q).multiply(s.quat)
        s.obj.scale.copy(s.scale).multiplyScalar(s.boost * Math.max(1 - e * e, 0.0001))
        s.obj.visible = k < 1
        // Swallowed: a gulp, a jolt, the vortex flares.
        if (k >= 1 && !s.absorbed) {
          s.absorbed = true
          if (s.radius > 0.5) {
            const big = Math.min(s.radius / 40, 1)
            collapse.pulse = Math.min(1, collapse.pulse + 0.35 + big * 0.5)
            cinema.kick(0.1 + big * 0.3)
            if (now - lastGulp.current > 0.16) {
              lastGulp.current = now
              sound.absorb(big)
            }
          }
        }
      }
      const mesh = debris.current
      if (mesh) {
        let shown = 0
        chunks.current.forEach((ch, i) => {
          const k = THREE.MathUtils.clamp((t - ch.delay) / (T.pullDur * 0.85), 0, 1)
          const p = saved.current[ch.parent]
          if (k <= 0 || k >= 1 || !p) {
            _m.makeScale(0, 0, 0)
          } else {
            shown++
            // Torn outward first, then caught by the spiral.
            _v.copy(p.from).addScaledVector(ch.offset, 1 + Math.sin(Math.min(k * 2.2, 1) * Math.PI * 0.5) * 0.7)
            const e = k * k
            fall(_v, _v, c, e, swirl * 1.15, p.axis)
            _q.setFromAxisAngle(ch.axis, now * ch.spin)
            // Shards, not balls: flattened and stretched.
            const sz = ch.size * (1 - e * 0.9)
            _s.set(sz, sz * 0.35, sz * 0.75)
            _m.compose(_v, _q, _s)
            // Glowing hot as it tears, cooling... then heating again near the hole.
            _col.copy(COOL).lerp(HOT, (Math.max(1 - k * 3, 0) * ch.hot + e * 0.5) * 0.55)
            mesh.setColorAt(i, _col)
          }
          mesh.setMatrixAt(i, _m)
        })
        mesh.count = chunks.current.length
        mesh.visible = shown > 0
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      if (!f.tidal && t > T.tidalCaption) {
        f.tidal = true
        cinema.caption('Tidal forces critical')
        cinema.zoom = 6
        cinema.kick(0.35)
      }

      // ---- act 3: the dive ----
      collapse.ship = band(t, [T.ship[0], T.ship[0] + T.ship[1]])
      const dive = band(t, T.dive)
      collapse.dolly = reducedMotion ? 0 : dive * dive * (3 - 2 * dive)
      collapse.tunnel = ease(band(t, [T.dive[0] + 0.6, T.dark + 0.6]))
      if (!f.dive && t > T.diveCaption) {
        f.dive = true
        cinema.caption('Event horizon crossed')
        cinema.zoom = 16
        cinema.kick(0.45)
      }
      if (!f.dark && t > T.dark) {
        f.dark = true
        cinema.blackout(true)
        cinema.zoom = 30
        cinema.kick(0.6)
      }
    }

    // ---- act 4: dark, back to the start ----
    if (!f.jumped && t > T.jump) {
      f.jumped = true
      restore()
      collapse.swell = 0
      collapse.vortex = 0
      collapse.tunnel = 0
      collapse.dolly = 0
      collapse.ship = 0
      cinema.look(false)
      cinema.zoom = 0
      cinema.shake = 0
      cinema.caption('…and every journey begins again')
      collapse.black()
    }
    // ---- act 5: rebirth ----
    if (!f.bang && t > T.bang) {
      f.bang = true
      cinema.blackout(false)
      cinema.flash('#fff3dc', 0.95)
      cinema.kick(0.4)
      sound.bang()
      start.current = -1
      collapse.finish()
      window.setTimeout(() => cinema.end(), 900)
    }
  })

  return (
    <>
      <group ref={group}>{children}</group>
      <Vortex center={c} reducedMotion={reducedMotion} />
      <instancedMesh ref={debris} args={[undefined, undefined, DEBRIS]} visible={false} frustumCulled={false} raycast={() => null}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#ffffff" roughness={0.55} metalness={0.5} flatShading fog={false} />
      </instancedMesh>
    </>
  )
}
