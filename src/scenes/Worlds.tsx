import { Suspense, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { frameVectors, pointAt, progressToU, tangentAt, waypoints, keepClearOfPath } from './flightPath'
import { Orbit, Planet, Rings } from './Planet'
import { Nebula } from './Nebula'
import { AlienPlants } from './AlienPlants'
import { BlackHoleModel } from './BlackHoleModel'
import { Model, MODELS } from './Model'
import { ProjectMoon } from './ProjectMoon'
import { Constellation } from './Constellation'
import { SpaceRocks } from './SpaceRocks'
import { Beacons } from './Beacons'
import { UfoReward } from './UfoReward'
import { StationHail } from './StationHail'
import { TourProbe } from './TourProbe'
import { ScanProbe } from './ScanProbe'
import { projects } from '../data/projects'
import { scrollState } from '../lib/scrollState'

const N = waypoints.length

/** A point near chapter i's stop: `ahead` along the path, `side` to the right, `up` above. */
export function anchor(i: number, ahead: number, side: number, up: number) {
  const u = progressToU(i / (N - 1))
  const pos = pointAt(u)
  const tan = tangentAt(u)
  const s = new THREE.Vector3()
  const upV = new THREE.Vector3()
  frameVectors(tan, s, upV)
  return pos.addScaledVector(tan, ahead).addScaledVector(s, side).addScaledVector(upV, up)
}

/** Slowly spins its children around Y. */
function Spin({ speed, children }: { speed: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * speed
  })
  return <group ref={ref}>{children}</group>
}

/** Gentle float + sway, for the mech standing guard. */
function Hover({ reducedMotion, children }: { reducedMotion: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!ref.current || reducedMotion) return
    const t = state.clock.elapsedTime
    ref.current.position.y = Math.sin(t * 0.8) * 0.35
    ref.current.rotation.y = Math.sin(t * 0.25) * 0.08 + state.pointer.x * 0.15
    // On narrow (portrait) screens, step in closer to the flight path so it stays in frame.
    const narrow = state.size.width / state.size.height < 0.9
    ref.current.position.x = THREE.MathUtils.lerp(ref.current.position.x, narrow ? -10 : 0, 0.1)
    ref.current.scale.setScalar(THREE.MathUtils.lerp(ref.current.scale.x, narrow ? 0.8 : 1, 0.1))
  })
  return <group ref={ref}>{children}</group>
}

/** A ship flying a slow oval patrol loop. */
function Patrol({ radius, speed, children }: { radius: number; speed: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const ahead = useMemo(() => new THREE.Vector3(), [])
  useFrame((state) => {
    if (!ref.current) return
    const a = state.clock.elapsedTime * speed
    ref.current.position.set(Math.cos(a) * radius, Math.sin(a * 2) * 2, Math.sin(a) * radius * 0.5)
    ahead.set(Math.cos(a + 0.05) * radius, Math.sin((a + 0.05) * 2) * 2, Math.sin(a + 0.05) * radius * 0.5)
    ref.current.lookAt(ahead.add(ref.current.parent!.getWorldPosition(new THREE.Vector3())))
  })
  return <group ref={ref}>{children}</group>
}

type Props = {
  reducedMotion: boolean
  /** True once the visitor has entered: mount the later chapters' models. */
  late: boolean
}

// The scenery for each chapter, placed along the flight path.
// Imported models load inside their own <Suspense>, so each appears as soon as
// it arrives. The launch loader only waits for the launch-screen models; the
// rest mount (and download) after entry.
export function Worlds({ reducedMotion, late }: Props) {
  const spots = useMemo(
    () => ({
      mecha: anchor(0, 22, 17, -9),
      // Beacon Hunt: one hidden signal per chapter, tucked beside that chapter's scenery.
      beacons: [
        anchor(0, 34, -21, 11), // among the launch rocks, top left
        anchor(1, 58, 21, -7), // under the fire planet
        anchor(2, 52, -11, 15), // above the home world
        anchor(3, 44, 30, -8), // below the crystal field
        anchor(4, 40, -5, -11), // low, under the moons
        anchor(5, 44, 13, 15), // over the living planet
        anchor(6, 50, -21, -12), // below the constellation, behind the ship
        anchor(7, 46, -22, 9), // opposite the station
      ],
      // A loose ring of rocks framing the launch screen, clear of the title and the ship.
      launchRocks: (
        [
          [10, -17, 7], [16, -11, 11], [6, -12, -3], [22, -20, 1], [14, -6, 13],
          [8, 11, 9], [18, 7, 12], [12, 24, 6], [26, 28, 12], [4, 9, -4], [20, -26, 13], [16, 4, -5],
        ] as const
      ).map(([a, sd, u]) => keepClearOfPath(anchor(0, a, sd, u), 8)),
      fire: anchor(1, 75, 34, 6),
      home: anchor(2, 72, -26, 6),
      nebula: anchor(3, 55, 26, 2),
      system: anchor(4, 78, -40, 0),
      // Clearance: moon radius (≈3) + ship half-span (≈4) + margin.
      moons: [0, 1, 2, 3, 4].map((i) =>
        keepClearOfPath(anchor(4, 50 - i * 2, -22 + i * 7.5, 2 + Math.sin((i / 4) * Math.PI) * 8), 11),
      ),
      living: anchor(5, 58, 32, 3),
      constellation: anchor(6, 70, -16, 8),
      station: anchor(7, 66, 46, 2),
      blackHole: anchor(7, 200, 98, 84),
      ufo: anchor(7, 62, 6, 14),
    }),
    [],
  )

  // Scan mode: the world to scan in each chapter.
  const scanTargets = useMemo(
    () => [
      {
        position: spots.mecha.clone().add(new THREE.Vector3(0, 6.5, 0)),
        // On narrow screens the mech steps in closer (see Hover).
        portrait: spots.mecha.clone().add(new THREE.Vector3(-9, 5.2, -4.35)),
        radius: 8,
      },
      { position: spots.fire, radius: 14 },
      { position: spots.home, radius: 15 },
      { position: spots.nebula, radius: 6 },
      { position: spots.system, radius: 13 },
      { position: spots.living, radius: 14.5 },
      { position: spots.constellation, radius: 16 },
      { position: spots.blackHole, radius: 40 },
    ],
    [spots],
  )

  // Guided tour: what the robot points at.
  const tourSpots = useMemo(
    () => ({
      drone: { position: spots.beacons[0], radius: 4 },
      crystals: { position: spots.nebula, radius: 11 },
      moons: { position: spots.moons[2], radius: 4.5 },
      station: { position: spots.station, radius: 15 },
      blackHole: { position: spots.blackHole, radius: 52 },
    }),
    [spots],
  )

  // Plants grow as the ship approaches the Living Planet chapter;
  // the black hole emerges over the last chapter and a half.
  const growth = useMemo(() => ({ value: 0 }), [])
  const reveal = useMemo(() => ({ value: 0 }), [])
  useFrame(() => {
    const p = scrollState.progress
    growth.value = THREE.MathUtils.smoothstep(p, 4.25 / (N - 1), 5 / (N - 1))
    reveal.value = THREE.MathUtils.smoothstep(p, 5.6 / (N - 1), 1)
  })

  return (
    <>
      <TourProbe spots={tourSpots} />
      <ScanProbe targets={scanTargets} reducedMotion={reducedMotion} />

      {/* 00 Launch — the mech standing guard beside the ship */}
      <group position={spots.mecha} rotation={[0, -0.45, 0]}>
        <Suspense fallback={null}>
          <Hover reducedMotion={reducedMotion}>
            <Model url={MODELS.mech} size={13} fit="y" anchor="bottom" envIntensity={0.6} />
          </Hover>
        </Suspense>
          <pointLight position={[2, 12, 9]} color="#fff4e6" intensity={90} distance={30} decay={1.6} />
          <pointLight position={[-6, 14, -6]} color="#7f9cff" intensity={60} distance={30} decay={1.6} />
      </group>

      <Suspense fallback={null}>
        <Beacons positions={spots.beacons} reducedMotion={reducedMotion} />
      </Suspense>
      <Suspense fallback={null}>
        {/* The Beacon Hunt reward: a UFO out of the black hole */}
        <UfoReward center={spots.ufo} source={spots.blackHole} station={spots.station} reducedMotion={reducedMotion} />
      </Suspense>

      {/* Space rocks to push, grab and throw */}
      <SpaceRocks homes={spots.launchRocks} reducedMotion={reducedMotion} seed={11} />

      {late && (
      <Suspense fallback={null}>
        {/* 01 Liftoff — a burning world on the horizon */}
        <group position={spots.fire}>
          <Spin speed={0.02}>
            <Model url={MODELS.firePlanet} size={26} envIntensity={0.3} matte selfLight={0.25} />
          </Spin>
        </group>

        {/* 02 Home Planet — Earth-like world with the home colony in orbit */}
        <group position={spots.home} rotation={[0, 0, 0.35]}>
          <Spin speed={0.025}>
            <Model url={MODELS.earth} size={28} envIntensity={0.3} matte selfLight={0.35} />
          </Spin>
          <Orbit distance={25} speed={0.05} phase={1.2} incline={0.25}>
            <Model url={MODELS.colony} size={7} rotation={[0.4, 0.6, 0]} envIntensity={0.8} />
          </Orbit>
        </group>

        {/* 03 Tech Nebula — glowing core world */}
        <group position={spots.nebula}>
          <Spin speed={0.08}>
            <Model url={MODELS.pixelPlanet} size={6} />
          </Spin>
        </group>
      </Suspense>
      )}

      <group position={spots.nebula}>
        <Nebula reducedMotion={reducedMotion} chapterProgress={3 / (N - 1)} />
      </group>

      {/* 04 Project Systems — ringed gas giant; each moon will be a project */}
      <group position={spots.system}>
        <Planet
          radius={12}
          kind="gas"
          colors={['#c26a3a', '#f0c89a', '#8a3d2b', '#fff1dc']}
          atmosphere="#ffb27a"
          atmosphereStrength={0.8}
          seed={1.7}
          scale={1.2}
          spin={0.03}
          tilt={-0.25}
        >
          <Rings inner={16} outer={27} color="#d9b08a" color2="#7a5a48" />
        </Planet>
      </group>
      {/* One moon per project, in an arc between the gas giant and the flight path,
          so all five are on screen, apart, and easy to click. */}
      {late && (
      <Suspense fallback={null}>
        {projects.map((proj, i) => (
          <group key={proj.id} position={spots.moons[i]}>
            <ProjectMoon
              url={MODELS[proj.moon]}
              size={proj.moon === 'firePlanet' ? 4.4 : 5.2 + (i % 2) * 0.8}
              index={i}
              title={proj.title}
              projectId={proj.id}
              chapterProgress={4 / (N - 1)}
            />
          </group>
        ))}
      </Suspense>
      )}

      {/* 05 Living Planet — green world where plants sprout */}
      <group position={spots.living}>
        <Planet
          radius={13}
          kind="living"
          colors={['#0a2a3a', '#1f5a3a', '#4f9a4a', '#c9e8a0']}
          atmosphere="#7dffc8"
          atmosphereStrength={1.2}
          seed={5.5}
          scale={1.8}
          tilt={0.2}
          spin={0} // plants are not parented to the spinning surface
        >
          <AlienPlants planetRadius={13} growth={growth} reducedMotion={reducedMotion} />
        </Planet>
      </group>

      {/* 06 Constellation — achievements as stars */}
      <group position={spots.constellation}>
        <Constellation chapterProgress={6 / (N - 1)} reducedMotion={reducedMotion} />
      </group>

      {/* 07 Deep Space Signal — the station, a patrolling gunship, a black hole behind */}
      {late && (
      <group position={spots.station}>
        <Suspense fallback={null}>
          {/* Wheel tipped toward the camera so the ring reads; it turns slowly on its spine. */}
          <group rotation={[0.55, -0.4, -0.18]}>
            <Spin speed={reducedMotion ? 0 : 0.06}>
              <Model url={MODELS.station} size={30} envIntensity={0.7} />
            </Spin>
          </group>
          <Patrol radius={22} speed={0.12}>
            <Model url={MODELS.gunship} size={8} rotation={[0, 0, 0]} envIntensity={0.8} />
          </Patrol>
        </Suspense>
        {/* The station is a chatbot terminal: click it to talk to the Station AI */}
        <StationHail radius={13} chapterProgress={1} />
      </group>
      )}
      {late && (
      <group position={spots.blackHole} userData={{ noSwallow: true }}>
        <Suspense fallback={null}>
          <BlackHoleModel size={140} reveal={reveal} reducedMotion={reducedMotion} />
        </Suspense>
      </group>
      )}
    </>
  )
}
