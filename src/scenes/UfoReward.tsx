import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { glowTexture } from './Constellation'
import { Model } from './Model'
import { BEACON_COUNT, reward, useBeacons } from '../lib/beacons'
import { sound } from '../lib/sound'
import { cinema } from '../lib/cinema'

// The Beacon Hunt reward: a UFO.
// Summoning: the 8 collected signals ring the black hole, spin up and collapse
// in a flash, and a flying saucer warps out. It then roams the final chapter:
// drifting between spots, wobbling, sweeping a tractor beam over the station.
// Click it and it zips off into the distance, then sneaks back.
//
// The model (≈1 MB) is not part of the launch download: it starts loading in
// the background once a visitor finds their first beacon.

export const UFO_URL = '/models/ufo.glb'
let preloaded = false
function preloadUfo() {
  if (preloaded) return
  preloaded = true
  useGLTF.preload(UFO_URL, false, true)
}

type Props = {
  /** World-space centre of the area it roams. */
  center: THREE.Vector3
  /** World-space point it warps out of (the black hole). */
  source: THREE.Vector3
  /** World-space station position: it likes to hover over it with the beam on. */
  station: THREE.Vector3
  reducedMotion: boolean
}

// The entrance is a cinematic: letterbox, the camera turns to the black hole,
// the signals gather, a flash, the saucer warps out and the camera follows it
// while it hovers and scans the visitor. Then control returns.
const RING_TIME = 3.2 // signals gather and collapse
const WARP = 1.8 // flight out of the black hole
const GREET = 3.2 // it hovers, spins and scans before roaming
const SETTLE = RING_TIME + WARP + GREET
const UFO_SIZE = 12
const BEAM_LEN = 22

const beamVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const beamFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOn;
  varying vec2 vUv;
  void main() {
    // vUv.y: 1 at the saucer, 0 at the far end.
    float fade = pow(vUv.y, 1.3);
    float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float rings = 0.55 + 0.45 * sin(vUv.y * 40.0 + uTime * 9.0);
    vec3 col = vec3(0.45, 1.0, 0.95);
    gl_FragColor = vec4(col * fade * (0.25 + 0.75 * edge * edge) * rings * uOn * 0.9, 1.0);
  }
`

/** Roaming spots, relative to `center`. Index 0 is "over the station". */
function roamSpots(stationLocal: THREE.Vector3) {
  return [
    stationLocal.clone().add(new THREE.Vector3(0, 19, 0)),
    new THREE.Vector3(-34, 16, -6),
    new THREE.Vector3(-14, 24, 8),
    new THREE.Vector3(10, 20, -12),
    new THREE.Vector3(-40, 2, 4),
    new THREE.Vector3(26, 28, -20),
    new THREE.Vector3(-22, 8, 14),
  ]
}

export function UfoReward({ center, source, station, reducedMotion }: Props) {
  const found = useBeacons().size
  const complete = found >= BEACON_COUNT
  // Start fetching the model as soon as the hunt is under way.
  useEffect(() => {
    if (found > 0) preloadUfo()
  }, [found])

  // Returning visitors who finished the hunt find the UFO already roaming.
  const [mode, setMode] = useState<'hidden' | 'summon' | 'idle'>(() =>
    complete && reward.id() === 0 ? 'idle' : 'hidden',
  )
  // The frame loop reads the mode from a ref: a frame can run between the
  // summon event and React's re-render, and must not see the old mode.
  const modeRef = useRef(mode)
  modeRef.current = mode
  const start = useRef<number | null>(null)
  const flags = useRef({ settled: false, arrived: false, started: false, greeted: false })

  useEffect(
    () =>
      reward.on((e) => {
        if (e !== 'summon') return
        start.current = null
        flags.current = { settled: false, arrived: false, started: false, greeted: false }
        modeRef.current = 'summon'
        setMode('summon')
      }),
    [],
  )
  useEffect(() => {
    if (!complete) setMode('hidden')
  }, [complete])
  // Never leave the page stuck in a cinematic (reset mid-entrance, unmount).
  useEffect(() => {
    if (mode !== 'summon') return
    return () => {
      if (flags.current.started && !flags.current.settled) cinema.end()
    }
  }, [mode])

  const B = useMemo(() => source.clone().sub(center), [source, center])
  const spots = useMemo(() => roamSpots(station.clone().sub(center)), [station, center])

  // Roaming state.
  const roam = useRef({
    pos: new THREE.Vector3(),
    prev: new THREE.Vector3(),
    target: 1,
    next: 0, // time to pick a new spot
    zipUntil: -1, // fleeing after a click
    beam: 0,
  })
  const ufo = useRef<THREE.Group>(null)
  const tilt = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Group>(null)
  const flash = useRef<THREE.Sprite>(null)
  const warpGlow = useRef<THREE.Sprite>(null)
  const light = useRef<THREE.PointLight>(null)
  const glow = useMemo(glowTexture, [])
  useEffect(() => () => glow.dispose(), [glow])

  // Tractor beam: an open cone hanging below the saucer.
  const beamGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.8, 6.5, BEAM_LEN, 32, 1, true)
    g.translate(0, -BEAM_LEN / 2, 0)
    return g
  }, [])
  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  )
  useEffect(
    () => () => {
      beamGeo.dispose()
      beamMat.dispose()
    },
    [beamGeo, beamMat],
  )

  const zipAway = () => {
    const r = roam.current
    if (r.zipUntil > 0) return
    r.zipUntil = -2 // picked up on the next frame, on the scene clock
    sound.ufoZip()
  }

  useFrame((state, dt) => {
    const mode = modeRef.current
    if (mode === 'hidden') return
    const now = state.clock.elapsedTime
    if (start.current === null) start.current = mode === 'idle' ? now - 60 : now
    const tau = now - start.current
    const r = roam.current
    const g = ufo.current

    // ---- summoning ring + flash ----
    if (ring.current) {
      const k = THREE.MathUtils.clamp(tau / RING_TIME, 0, 1)
      ring.current.visible = mode === 'summon' && tau < RING_TIME
      ring.current.position.copy(B)
      ring.current.quaternion.copy(state.camera.quaternion)
      ring.current.rotation.z += dt * (1 + k * k * 14)
      ring.current.children.forEach((c, i) => {
        const a = (i / ring.current!.children.length) * Math.PI * 2
        const rad = 30 * (1 - k * k)
        c.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0)
        c.scale.setScalar(7 * Math.min(tau * 3, 1) * (1 + k * 0.8))
      })
    }
    if (flash.current) {
      const k = (tau - RING_TIME) / 0.9
      flash.current.visible = mode === 'summon' && k > -0.05 && k < 1
      flash.current.position.copy(B)
      flash.current.scale.setScalar(40 + Math.max(k, 0) * 160)
      ;(flash.current.material as THREE.SpriteMaterial).opacity = 1 - Math.max(k, 0)
    }
    const f = flags.current
    if (mode === 'summon') {
      // Act 1: letterbox, the camera turns to the black hole, a slow push-in.
      if (!f.started) {
        f.started = true
        cinema.start()
        cinema.caption('Incoming signal')
        _w.copy(B).add(center)
        cinema.look(true, _w.x, _w.y, _w.z)
        cinema.zoom = 8
      }
      // A rumble that builds as the signals close in.
      if (tau < RING_TIME) cinema.shake = Math.max(cinema.shake, 0.28 * (tau / RING_TIME) ** 2)
      // Act 2: the flash.
      if (!f.arrived && tau >= RING_TIME) {
        f.arrived = true
        sound.ufoArrive()
        cinema.flash('#e8fbff', 0.9)
        cinema.kick(0.85)
        cinema.zoom = 0
        cinema.caption('Unidentified craft')
      }
      // Act 3: it stops, turns to face us and scans.
      if (!f.greeted && tau >= RING_TIME + WARP) {
        f.greeted = true
        cinema.caption('Contact established')
      }
      if (!f.settled && tau >= SETTLE) {
        f.settled = true
        cinema.end()
        reward.settled()
      }
    }
    if (!g) return

    // ---- flight ----
    const w = tau - RING_TIME // warp clock
    g.visible = w > 0
    if (w <= 0) {
      r.pos.copy(B)
      r.prev.copy(B)
      return
    }
    r.prev.copy(r.pos)
    let scale = 1
    if (w < WARP) {
      // Warp out of the black hole: fast, then braking into the first spot.
      const x = w / WARP
      const e = 1 - Math.pow(1 - x, 3)
      r.pos.lerpVectors(B, spots[1], e)
      r.pos.y += Math.sin(x * Math.PI) * 14
      scale = Math.min(1, 0.05 + x * 1.4) * (1 + Math.sin(Math.min(x * 1.4, 1) * Math.PI) * 0.15)
      r.target = 1
      r.next = now + 2.5
    } else if (mode === 'summon' && tau < SETTLE) {
      // Greeting: hold position in front of the camera, bobbing gently.
      r.pos.x = THREE.MathUtils.damp(r.pos.x, spots[1].x, 2, dt)
      r.pos.y = THREE.MathUtils.damp(r.pos.y, spots[1].y + Math.sin(now * 1.7) * 0.6, 2, dt)
      r.pos.z = THREE.MathUtils.damp(r.pos.z, spots[1].z, 2, dt)
      r.target = 1
      r.next = now + 2.5
    } else {
      // Click → zip far away, then sneak back to a random spot.
      if (r.zipUntil === -2) r.zipUntil = now + 2.6
      const zipping = r.zipUntil > now
      if (r.zipUntil > 0 && !zipping) {
        r.zipUntil = -1
        r.target = 1 + Math.floor(Math.random() * (spots.length - 1))
        r.next = now + 3
      }
      if (!zipping && now > r.next) {
        // Every other move, visit the station and scan it.
        r.target = r.target === 0 ? 1 + Math.floor(Math.random() * (spots.length - 1)) : Math.random() < 0.45 ? 0 : 1 + Math.floor(Math.random() * (spots.length - 1))
        r.next = now + (r.target === 0 ? 6 : 3 + Math.random() * 2.5)
      }
      const goal = zipping ? _far.set(-160, 90, -140) : spots[r.target]
      // Smooth glide; quick darts now and then; a rocket exit when zipping.
      const speed = zipping ? 2.6 : reducedMotion ? 0.6 : 1.1
      r.pos.x = THREE.MathUtils.damp(r.pos.x, goal.x, speed, dt)
      r.pos.y = THREE.MathUtils.damp(r.pos.y, goal.y, speed, dt)
      r.pos.z = THREE.MathUtils.damp(r.pos.z, goal.z, speed, dt)
      // Idle hover bob.
      if (!reducedMotion) r.pos.y += Math.sin(now * 1.7) * 0.03
    }
    g.position.copy(r.pos)
    g.scale.setScalar(scale)

    // Lean into the direction of travel, wobble, and spin the saucer.
    const vx = (r.pos.x - r.prev.x) / Math.max(dt, 1e-3)
    const vz = (r.pos.z - r.prev.z) / Math.max(dt, 1e-3)
    if (tilt.current) {
      const wob = reducedMotion ? 0 : 0.06
      tilt.current.rotation.z = THREE.MathUtils.damp(
        tilt.current.rotation.z,
        THREE.MathUtils.clamp(-vx * 0.02, -0.45, 0.45) + Math.sin(now * 2.3) * wob,
        4,
        dt,
      )
      tilt.current.rotation.x = THREE.MathUtils.damp(
        tilt.current.rotation.x,
        THREE.MathUtils.clamp(vz * 0.02, -0.45, 0.45) + Math.cos(now * 1.9) * wob,
        4,
        dt,
      )
    }
    if (spin.current) spin.current.rotation.y += dt * (reducedMotion ? 0.3 : w < WARP ? 9 : 1.2)

    // Tractor beam on while parked over the station.
    const parked = r.target === 0 && r.zipUntil < 0 && r.pos.distanceTo(spots[0]) < 4
    const greeting = mode === 'summon' && w >= WARP + 0.4 && tau < SETTLE - 0.3
    r.beam = THREE.MathUtils.damp(r.beam, parked || greeting ? 1 : 0, 3, dt)

    // While the cinematic runs, the camera follows the saucer.
    if (mode === 'summon' && tau < SETTLE) {
      g.getWorldPosition(_w)
      cinema.look(true, _w.x, _w.y, _w.z)
    }
    beamMat.uniforms.uOn.value = r.beam
    beamMat.uniforms.uTime.value = now
    if (light.current) light.current.intensity = 30 + r.beam * 120

    // Glow trail while warping.
    if (warpGlow.current) {
      const k = w < WARP ? 1 - w / WARP : 0
      warpGlow.current.visible = k > 0.01
      warpGlow.current.scale.setScalar(10 + k * 30)
      ;(warpGlow.current.material as THREE.SpriteMaterial).opacity = k
    }
  })

  if (mode === 'hidden') return null

  return (
    <group position={center}>
      <group ref={ufo} visible={false}>
        <group ref={tilt}>
          <group ref={spin}>
            <Suspense fallback={null}>
              <Model url={UFO_URL} size={UFO_SIZE} envIntensity={1.1} fog={false} />
            </Suspense>
          </group>
          <mesh geometry={beamGeo} material={beamMat} position={[0, -1.2, 0]} renderOrder={5} />
          <pointLight ref={light} position={[0, -3, 0]} color="#7ffff0" distance={40} decay={1.6} />
        </group>
        <sprite ref={warpGlow} visible={false}>
          <spriteMaterial map={glow} color="#bff9ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </sprite>
        {/* Click target: a bit bigger than the saucer */}
        <mesh
          onPointerDown={(e) => {
            e.stopPropagation()
            zipAway()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.dataset.cursor = 'hover'
          }}
          onPointerOut={() => {
            delete document.body.dataset.cursor
          }}
        >
          <sphereGeometry args={[UFO_SIZE * 0.6, 12, 8]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </group>

      <group ref={ring} visible={false}>
        {Array.from({ length: BEACON_COUNT }, (_, i) => (
          <sprite key={i} renderOrder={20}>
            <spriteMaterial
              map={glow}
              color={new THREE.Color('#5ef2ff').multiplyScalar(2)}
              transparent
              depthWrite={false}
              depthTest={false}
              blending={THREE.AdditiveBlending}
              fog={false}
              toneMapped={false}
            />
          </sprite>
        ))}
      </group>
      <sprite ref={flash} visible={false} renderOrder={21}>
        <spriteMaterial
          map={glow}
          color={new THREE.Color('#e8fbff').multiplyScalar(2.5)}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
          fog={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  )
}

const _far = new THREE.Vector3()
const _w = new THREE.Vector3()

