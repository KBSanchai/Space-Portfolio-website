import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { glowTexture } from './Constellation'
import { Model } from './Model'
import { beacons, useBeaconEpoch, useBeacons } from '../lib/beacons'
import { sound } from '../lib/sound'
import { cinema } from '../lib/cinema'

// The hunt targets: 8 hostile drones, one hidden in each chapter.
// Each takes three hits. A hit throws sparks, knocks the drone back and makes
// it jink sideways; the last one blows it up. Progress is saved by index in
// the beacons store (the hunt's original name).

export const DRONE_URL = '/models/drone.glb'
useGLTF.preload(DRONE_URL, false, true)

const HP = 3
const SIZE = 3.4
const SPARKS = 36
const FAR = 160 // beyond this the drone is hidden
// Death sequence, in seconds after the final hit:
const OVERLOAD = 0.16 // hit-stop: the drone shudders and glows white-hot
const FIREBALL = 0.9
const AFTERMATH = 2.6 // smoke and debris settle; then the drone is gone
const DEBRIS = 16
const SMOKE = 4
const POPS = [
  { at: 0.34, x: 1.8, y: 0.9, z: 0.4, size: 7 },
  { at: 0.52, x: -1.5, y: -0.6, z: -0.6, size: 5.5 },
]
const RED = new THREE.Color('#ff3b30')
const HOT = new THREE.Color('#ffb04a')

type DroneProps = { index: number; position: THREE.Vector3; reducedMotion: boolean }

function Drone({ index, position, reducedMotion }: DroneProps) {
  const destroyed = useBeacons().has(index)
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => glow.dispose(), [glow])

  const body = useRef<THREE.Group>(null)
  const core = useRef<THREE.Sprite>(null)
  const flash = useRef<THREE.Sprite>(null)
  const fire = useRef<THREE.Sprite>(null)
  const shock = useRef<THREE.Mesh>(null)
  const reticle = useRef<THREE.Mesh>(null)
  const sparks = useRef<THREE.Points>(null)
  const debris = useRef<THREE.InstancedMesh>(null)
  const smoke = useRef<THREE.Group>(null)
  const pops = useRef<THREE.Group>(null)
  const seed = index * 1.7

  const s = useRef({
    hp: HP,
    pendingHit: false,
    hitAt: -10,
    deadAt: -1,
    hovered: false,
    offset: new THREE.Vector3(),
    goal: new THREE.Vector3(),
    recoil: new THREE.Vector3(),
    sparkAt: -10,
    vel: new Float32Array(SPARKS * 3),
    reported: false,
    detonated: false,
    popped: [false, false],
    debrisPos: Array.from({ length: DEBRIS }, () => new THREE.Vector3()),
    debrisVel: Array.from({ length: DEBRIS }, () => new THREE.Vector3()),
    debrisSpin: Array.from({ length: DEBRIS }, () => new THREE.Vector3()),
  })

  const sparkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3))
    return g
  }, [])
  useEffect(() => () => sparkGeo.dispose(), [sparkGeo])

  const burstSparks = (now: number, strength: number) => {
    const st = s.current
    const pos = sparkGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < SPARKS; i++) {
      const dir = new THREE.Vector3().randomDirection()
      const v = (4 + Math.random() * 8) * strength
      st.vel[i * 3] = dir.x * v
      st.vel[i * 3 + 1] = dir.y * v
      st.vel[i * 3 + 2] = dir.z * v
      pos.setXYZ(i, st.offset.x, st.offset.y, st.offset.z)
    }
    pos.needsUpdate = true
    st.sparkAt = now
  }

  const root = useRef<THREE.Group>(null)

  useFrame((state, dt) => {
    const st = s.current
    const now = state.clock.elapsedTime
    const cam = state.camera

    // Out of sight is out of mind: a drone chapters away is a few pixels at most,
    // so skip drawing and animating it (an exploding one always finishes).
    const far = st.deadAt < 0 && cam.position.distanceToSquared(position) > FAR * FAR
    if (root.current) root.current.visible = !far
    if (far) return

    // A click registers a hit; apply it on the scene clock.
    if (st.pendingHit) {
      st.pendingHit = false
      st.hitAt = now
      // Knock back away from the camera, then jink to a new spot.
      const away = _v.copy(position).sub(cam.position).normalize()
      st.recoil.addScaledVector(away, 1.4)
      if (!reducedMotion)
        st.goal.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 2)
      if (st.hp <= 0) {
        st.deadAt = now
        cinema.kick(0.12)
      } else {
        burstSparks(now, 1)
        cinema.kick(0.1)
      }
    }

    const dead = st.deadAt >= 0
    const ex = dead ? now - st.deadAt : -1 // time since the killing shot
    const overload = dead && ex < OVERLOAD
    const dk = dead ? THREE.MathUtils.clamp((ex - OVERLOAD) / FIREBALL, 0, 1) : 0

    // Detonation: the camera takes the blast, the screen flares, debris flies.
    if (dead && !st.detonated && ex >= OVERLOAD) {
      st.detonated = true
      cinema.kick(0.6)
      cinema.flash('#ffb04a', 0.32)
      burstSparks(now, 2)
      for (let i = 0; i < DEBRIS; i++) {
        st.debrisPos[i].copy(st.offset)
        st.debrisVel[i].randomDirection().multiplyScalar(5 + Math.random() * 9)
        st.debrisVel[i].y += 2
        st.debrisSpin[i].set(Math.random() * 9, Math.random() * 9, Math.random() * 9)
      }
    }
    POPS.forEach((p, i) => {
      if (dead && !st.popped[i] && ex >= p.at) {
        st.popped[i] = true
        cinema.kick(0.18)
      }
    })

    // Hover, sway, dodging and recoil.
    st.offset.x = THREE.MathUtils.damp(st.offset.x, st.goal.x, 3, dt)
    st.offset.y = THREE.MathUtils.damp(st.offset.y, st.goal.y, 3, dt)
    st.offset.z = THREE.MathUtils.damp(st.offset.z, st.goal.z, 3, dt)
    st.recoil.multiplyScalar(Math.exp(-dt * 6))
    const hurt = (HP - st.hp) / HP // 0 → 1 as it takes damage
    const since = now - st.hitAt
    const shake = overload ? 0.9 : since < 0.3 ? (1 - since / 0.3) * 0.35 : 0

    const b = body.current
    if (b) {
      const bob = reducedMotion ? 0 : Math.sin(now * 1.6 + seed) * 0.35
      b.position.set(
        st.offset.x + st.recoil.x + (Math.random() - 0.5) * shake,
        st.offset.y + st.recoil.y + bob + (Math.random() - 0.5) * shake - dk * dk * 3,
        st.offset.z + st.recoil.z,
      )
      // Keep watching the visitor; damaged drones list and wobble.
      const yaw = Math.atan2(cam.position.x - position.x - b.position.x, cam.position.z - position.z - b.position.z)
      b.rotation.y = THREE.MathUtils.damp(b.rotation.y, yaw, 2, dt)
      b.rotation.z = Math.sin(now * (1.2 + hurt * 4) + seed) * (0.05 + hurt * 0.18) + dk * 2.5
      b.rotation.x = st.recoil.length() * 0.25 + dk * 1.2
      // Overload swells it slightly; the blast takes it apart (debris takes over).
      b.scale.setScalar(overload ? 1 + ex * 0.8 : st.detonated ? Math.max(0, 1 - dk * 6) : 1)
    }

    // Red "hostile" core: steady, flickering harder as it is damaged.
    if (core.current) {
      const flicker = hurt > 0 && Math.random() < hurt * 0.25 ? 0.3 : 1
      const pulse = reducedMotion ? 1 : 1 + Math.sin(now * 3 + seed) * 0.15
      core.current.position.copy(b ? b.position : st.offset)
      core.current.scale.setScalar(overload ? 9 : 5 * pulse * flicker * (st.detonated ? 0 : 1))
    }

    // Lock-on reticle while hovered.
    if (reticle.current) {
      reticle.current.visible = st.hovered && !dead
      reticle.current.position.copy(b ? b.position : st.offset)
      reticle.current.quaternion.copy(cam.quaternion)
      reticle.current.rotateZ(now * 1.5)
    }

    // Hit flash; held white-hot through the overload.
    if (flash.current) {
      const k = overload ? 0 : since / 0.22
      flash.current.visible = k < 1 && !(st.detonated && ex > OVERLOAD + 0.22)
      flash.current.position.copy(b ? b.position : st.offset)
      flash.current.scale.setScalar(overload ? 6 + ex * 40 : 5 + k * 3)
      ;(flash.current.material as THREE.SpriteMaterial).opacity = overload ? 1 : 1 - k
    }

    // Explosion: fireball, shock ring.
    if (fire.current) {
      fire.current.visible = st.detonated && dk < 1
      fire.current.position.copy(st.offset)
      fire.current.scale.setScalar(6 + Math.sqrt(dk) * 22)
      ;(fire.current.material as THREE.SpriteMaterial).opacity = 1 - dk
    }
    if (shock.current) {
      shock.current.visible = st.detonated && dk < 1
      shock.current.position.copy(st.offset)
      shock.current.quaternion.copy(cam.quaternion)
      shock.current.scale.setScalar(1 + Math.sqrt(dk) * 18)
      ;(shock.current.material as THREE.MeshBasicMaterial).opacity = 1 - dk
    }

    // Secondary pops: two smaller blasts as the wreck comes apart.
    if (pops.current) {
      pops.current.children.forEach((c, i) => {
        const p = POPS[i]
        const k = THREE.MathUtils.clamp((ex - p.at) / 0.5, 0, 1)
        c.visible = dead && ex >= p.at && k < 1
        c.position.set(st.offset.x + p.x, st.offset.y + p.y, st.offset.z + p.z)
        c.scale.setScalar(p.size * (0.4 + Math.sqrt(k)))
        ;((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 1 - k
      })
    }

    // Smoke: dark billows that swell, rise and thin out.
    if (smoke.current) {
      smoke.current.children.forEach((c, i) => {
        const k = THREE.MathUtils.clamp((ex - 0.25 - i * 0.12) / (AFTERMATH - 0.4), 0, 1)
        c.visible = st.detonated && k > 0 && k < 1
        const a = i * 2.1 + seed
        c.position.set(st.offset.x + Math.cos(a) * 1.6 * k, st.offset.y + 0.6 + k * 3 + Math.sin(a) * 0.8, st.offset.z)
        c.scale.setScalar(4 + k * 11)
        ;((c as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.62 * Math.sin(Math.PI * Math.min(k * 1.6, 1)) * (1 - k)
      })
    }

    // Debris: tumbling hull fragments.
    if (debris.current) {
      const m = debris.current
      m.visible = st.detonated && ex < AFTERMATH
      if (m.visible) {
        const drag = Math.exp(-dt * 1.2)
        const fade = 1 - THREE.MathUtils.smoothstep(ex, AFTERMATH - 0.8, AFTERMATH)
        for (let i = 0; i < DEBRIS; i++) {
          const v = st.debrisVel[i].multiplyScalar(drag)
          v.y -= dt * 4
          st.debrisPos[i].addScaledVector(v, dt)
          const r = st.debrisSpin[i]
          _o.position.copy(st.debrisPos[i])
          _o.rotation.set(r.x * ex, r.y * ex, r.z * ex)
          _o.scale.setScalar((0.6 + (i % 4) * 0.25) * fade)
          _o.updateMatrix()
          m.setMatrixAt(i, _o.matrix)
        }
        m.instanceMatrix.needsUpdate = true
      }
    }

    // Sparks.
    if (sparks.current) {
      const age = now - st.sparkAt
      const life = dead ? 1.4 : 0.6
      sparks.current.visible = age < life
      if (age < life) {
        const pos = sparkGeo.attributes.position as THREE.BufferAttribute
        const drag = Math.exp(-dt * 3)
        for (let i = 0; i < SPARKS; i++) {
          st.vel[i * 3] *= drag
          st.vel[i * 3 + 1] = st.vel[i * 3 + 1] * drag - dt * 6
          st.vel[i * 3 + 2] *= drag
          pos.setXYZ(
            i,
            pos.getX(i) + st.vel[i * 3] * dt,
            pos.getY(i) + st.vel[i * 3 + 1] * dt,
            pos.getZ(i) + st.vel[i * 3 + 2] * dt,
          )
        }
        pos.needsUpdate = true
        ;(sparks.current.material as THREE.PointsMaterial).opacity = 1 - age / life
      }
    }

    if (dead && ex > 0.9 && !st.reported) {
      st.reported = true
      beacons.find(index)
    }
    if (root.current && dead && ex > AFTERMATH) root.current.visible = false
  })

  // Already destroyed on a previous visit: gone. Destroyed just now: keep
  // rendering until the smoke clears.
  if (destroyed && s.current.deadAt < 0) return null

  return (
    <group ref={root} position={position}>
      <group ref={body}>
        <Suspense fallback={null}>
          <Model url={DRONE_URL} size={SIZE} envIntensity={1.3} selfLight={0.25} />
        </Suspense>
        {/* Generous invisible target: drones are small and far away */}
        <mesh
          onPointerDown={(e) => {
            e.stopPropagation()
            const st = s.current
            if (st.hp <= 0) return
            st.hp -= 1
            st.pendingHit = true
            if (st.hp > 0) sound.zap()
            else {
              sound.zap()
              // The boom lands with the detonation, after the overload beat.
              window.setTimeout(() => sound.boom(), OVERLOAD * 1000)
              st.hovered = false
              delete document.body.dataset.cursor
            }
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            if (s.current.hp <= 0) return
            s.current.hovered = true
            document.body.dataset.cursor = 'hover'
          }}
          onPointerOut={() => {
            s.current.hovered = false
            delete document.body.dataset.cursor
          }}
        >
          <sphereGeometry args={[3.2, 12, 8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>

      <sprite ref={core}>
        <spriteMaterial
          map={glow}
          color={RED.clone().multiplyScalar(1.6)}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>

      <mesh ref={reticle} visible={false}>
        <ringGeometry args={[2.9, 3.05, 4, 1]} />
        <meshBasicMaterial color={RED.clone().multiplyScalar(2)} transparent opacity={0.9} toneMapped={false} depthWrite={false} />
      </mesh>

      <sprite ref={flash} visible={false}>
        <spriteMaterial
          map={glow}
          color={new THREE.Color('#fff2d0').multiplyScalar(2)}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <sprite ref={fire} visible={false}>
        <spriteMaterial
          map={glow}
          color={HOT.clone().multiplyScalar(2.2)}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <mesh ref={shock} visible={false}>
        <ringGeometry args={[0.9, 1.05, 48]} />
        <meshBasicMaterial color={HOT.clone().multiplyScalar(2)} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <group ref={pops}>
        {POPS.map((_, i) => (
          <sprite key={i} visible={false}>
            <spriteMaterial
              map={glow}
              color={HOT.clone().multiplyScalar(2)}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
      <group ref={smoke}>
        {Array.from({ length: SMOKE }, (_, i) => (
          <sprite key={i} visible={false}>
            <spriteMaterial map={glow} color="#1c1714" transparent depthWrite={false} opacity={0} />
          </sprite>
        ))}
      </group>
      <instancedMesh ref={debris} args={[undefined, undefined, DEBRIS]} visible={false} frustumCulled={false}>
        <tetrahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color="#3a3d45" metalness={0.7} roughness={0.45} emissive="#ff6a1a" emissiveIntensity={0.35} />
      </instancedMesh>
      <points ref={sparks} geometry={sparkGeo} visible={false} frustumCulled={false}>
        <pointsMaterial
          map={glow}
          color={HOT.clone().multiplyScalar(2)}
          size={0.6}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
    </group>
  )
}

const _v = new THREE.Vector3()
const _o = new THREE.Object3D()

/** All drones; `positions[i]` belongs to chapter i. */
export function Beacons({ positions, reducedMotion }: { positions: THREE.Vector3[]; reducedMotion: boolean }) {
  // A reset rebuilds every drone (one destroyed this visit would stay a wreck).
  const epoch = useBeaconEpoch()
  return (
    <>
      {positions.map((p, i) => (
        <Drone key={`${epoch}-${i}`} index={i} position={p} reducedMotion={reducedMotion} />
      ))}
    </>
  )
}
