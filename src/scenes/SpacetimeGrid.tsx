import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gravity, useGravity } from '../lib/gravity'
import { wormhole } from '../lib/wormhole'
import { mulberry } from './Nebula'
import { anchor } from './Worlds'

// Bend spacetime: a grid under the flight path that sinks beneath the planets
// and under any star the visitor drops on it, with rocks whose straight paths
// curve around them. The wells and the pull on the rocks are real (softened)
// inverse-square gravity, scaled to look right.

const CELL = 5
const HALF_X = 100
const HALF_Z = 105
const STEP = 1.25
const UNDER = 10 // how far below the ship the grid lies
const STARS = 3
const ROCKS = 14
const TRAIL = 44
const NEAR = 130 // clickable things further off belong to other chapters
const FALL = 0.55 // seconds for a star to reach the grid

/** Something heavy: where, how deep its well is, how wide, and its pull on the rocks. */
type Well = { x: number; z: number; depth: number; width: number; pull: number }
type Star = Well & { age: number; used: boolean }

const planet = (p: THREE.Vector3, r: number): Well => ({ x: p.x, z: p.z, depth: r * 0.42, width: r * 0.95, pull: r * 34 })
const PLANETS: Well[] = [
  planet(anchor(1, 75, 34, 6), 13),
  planet(anchor(2, 72, -26, 6), 14),
  planet(anchor(4, 78, -40, 0), 14),
  planet(anchor(5, 58, 32, 3), 13),
  planet(anchor(7, 66, 46, 2), 11), // the station
]
const WELLS = PLANETS.length + STARS

const dip = (w: Well, x: number, z: number) => w.depth / (1 + ((x - w.x) ** 2 + (z - w.z) ** 2) / (w.width * w.width)) ** 0.75

const gridVertex = /* glsl */ `
  uniform vec3 uOrigin;
  uniform vec4 uWell[${WELLS}]; // x, z, depth, width
  uniform float uAge[${STARS}]; // seconds since each star landed
  uniform float uAmount;
  varying float vDip;
  varying float vAlpha;
  void main() {
    vec3 p = position + uOrigin;
    float sunk = 0.0;
    for (int i = 0; i < ${WELLS}; i++) {
      vec2 d = p.xz - uWell[i].xy;
      sunk += uWell[i].z / pow(1.0 + dot(d, d) / (uWell[i].w * uWell[i].w), 0.75);
    }
    // A ripple runs out from each landing.
    float wave = 0.0;
    for (int i = 0; i < ${STARS}; i++) {
      float age = uAge[i];
      if (age <= 0.0 || age > 5.0) continue;
      float d = distance(p.xz, uWell[${PLANETS.length} + i].xy) - age * 24.0;
      wave += 1.7 * exp(-age * 0.8) * sin(d * 0.6) * exp(-d * d / 70.0);
    }
    p.y += (wave - sunk) * uAmount;
    vDip = sunk + abs(wave) * 1.4;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    vec2 edge = abs(position.xz) / vec2(${HALF_X.toFixed(1)}, ${HALF_Z.toFixed(1)});
    vAlpha = smoothstep(6.0, 26.0, dist) * (1.0 - smoothstep(0.6, 1.0, max(edge.x, edge.y))) * uAmount;
    gl_Position = projectionMatrix * mv;
  }
`
const gridFragment = /* glsl */ `
  varying float vDip;
  varying float vAlpha;
  void main() {
    float k = clamp(vDip / 7.0, 0.0, 1.0);
    vec3 col = mix(vec3(0.2, 0.42, 0.95), vec3(1.0, 0.54, 0.24), smoothstep(0.1, 0.85, k));
    gl_FragColor = vec4(col * (0.85 + k * 0.6), vAlpha * (0.34 + k * 0.6));
  }
`
const trailVertex = /* glsl */ `
  attribute float aFade;
  varying float vFade;
  void main() {
    vFade = aFade;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`
const trailFragment = /* glsl */ `
  uniform float uAmount;
  varying float vFade;
  void main() {
    gl_FragColor = vec4(vec3(1.0, 0.86, 0.7), vFade * vFade * 0.8 * uAmount);
  }
`

function gridGeometry() {
  const pos: number[] = []
  const line = (n: number, at: (t: number) => [number, number]) => {
    for (let i = 0; i < n; i++) {
      const [ax, az] = at(i / n)
      const [bx, bz] = at((i + 1) / n)
      pos.push(ax, 0, az, bx, 0, bz)
    }
  }
  for (let x = -HALF_X; x <= HALF_X; x += CELL) line((HALF_Z * 2) / STEP, (t) => [x, (t * 2 - 1) * HALF_Z])
  for (let z = -HALF_Z; z <= HALF_Z; z += CELL) line((HALF_X * 2) / STEP, (t) => [(t * 2 - 1) * HALF_X, z])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return g
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,236,205,1)')
  g.addColorStop(0.2, 'rgba(255,176,96,0.55)')
  g.addColorStop(0.5, 'rgba(255,120,50,0.14)')
  g.addColorStop(1, 'rgba(255,100,40,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/** Built the first time it's switched on, so it costs nothing until then. */
export function SpacetimeGrid({ reducedMotion }: { reducedMotion: boolean }) {
  const { on } = useGravity()
  const [used, setUsed] = useState(false)
  useEffect(() => {
    if (on) setUsed(true)
  }, [on])
  return used ? <Grid reducedMotion={reducedMotion} /> : null
}

function Grid({ reducedMotion }: { reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null)
  const rocks = useRef<THREE.InstancedMesh>(null)
  const starRefs = useRef<(THREE.Group | null)[]>([])
  const get = useThree((st) => st.get)

  const s = useMemo(() => {
    const rand = mulberry(31)
    return {
      rand,
      amount: 0,
      wasOn: false,
      y: 0,
      stars: Array.from({ length: STARS }, (): Star => ({ x: 0, z: 0, depth: 0, width: 6, pull: 0, age: 0, used: false })),
      rocks: Array.from({ length: ROCKS }, () => ({ x: 0, z: 0, vx: 0, vz: 0, size: 0.35 + rand() * 0.45, spin: rand() * 6, life: 0, live: false, trail: [] as number[] })),
      ray: new THREE.Raycaster(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(),
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      ndc: new THREE.Vector2(),
    }
  }, [])

  const res = useMemo(() => {
    const trails = new THREE.BufferGeometry()
    const verts = ROCKS * (TRAIL - 1) * 2
    trails.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage))
    trails.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(verts), 1).setUsage(THREE.DynamicDrawUsage))
    const flags = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }
    return {
      grid: gridGeometry(),
      gridMat: new THREE.ShaderMaterial({
        vertexShader: gridVertex,
        fragmentShader: gridFragment,
        uniforms: {
          uOrigin: { value: new THREE.Vector3() },
          uWell: { value: Array.from({ length: WELLS }, () => new THREE.Vector4(0, 0, 0, 1)) },
          uAge: { value: new Array(STARS).fill(0) },
          uAmount: { value: 0 },
        },
        ...flags,
      }),
      trails,
      trailMat: new THREE.ShaderMaterial({ vertexShader: trailVertex, fragmentShader: trailFragment, uniforms: { uAmount: { value: 0 } }, ...flags }),
      rock: new THREE.DodecahedronGeometry(1, 0),
      rockMat: new THREE.MeshStandardMaterial({ color: '#b9a08a', roughness: 0.9, flatShading: true, emissive: '#5a3a22', emissiveIntensity: 0.6 }),
      star: new THREE.SphereGeometry(1.5, 24, 16),
      starMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.02, 0.4), fog: false }),
      glow: new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(1.8, 1.4, 1), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }),
    }
  }, [])
  useEffect(
    () => () => {
      res.glow.map?.dispose()
      Object.values(res).forEach((r) => r.dispose())
    },
    [res],
  )

  // Presses on drones, moons, the station or the black hole belong to them.
  useEffect(() => {
    const ray = new THREE.Raycaster()
    gravity.busyAt = (x, y) => {
      const st = get()
      ray.setFromCamera(s.ndc.set(x, y), st.camera)
      return ray.intersectObjects(st.internal.interaction, true).some((h) => {
        if (h.distance < NEAR) return true
        // The black hole is far off but huge: it counts once it's in view.
        let hole = false
        let shown = true
        h.object.traverseAncestors((o) => {
          if (o.userData.noSwallow) hole = true
          if (!o.visible) shown = false
        })
        return hole && shown
      })
    }
    return () => {
      gravity.busyAt = null
      gravity.amount = 0
    }
  }, [get, s])

  const drop = (x: number, z: number) => {
    // The oldest star makes room for a new one.
    const free = s.stars.find((w) => !w.used) ?? s.stars.reduce((a, b) => (a.age > b.age ? a : b))
    Object.assign(free, { x, z, depth: 0, pull: 0, age: reducedMotion ? FALL + 9 : 0, used: true })
  }

  useFrame(({ camera }, delta) => {
    const g = group.current
    if (!g) return
    const { on } = gravity.get()
    const dt = Math.min(delta, 0.05)
    const ship = wormhole.ship

    if (on && !s.wasOn) {
      s.y = ship.y - UNDER
      s.stars.forEach((w) => Object.assign(w, { used: false, depth: 0, pull: 0 }))
      s.rocks.forEach((r) => (r.live = false))
      // The first star is on the house: ahead of the ship, just off to one side.
      drop(ship.x + ship.dx * 58 + ship.dz * 9, ship.z + ship.dz * 58 - ship.dx * 9)
    }
    s.wasOn = on
    s.amount = reducedMotion ? (on ? 1 : 0) : THREE.MathUtils.damp(s.amount, on ? 1 : 0, on ? 3 : 6, dt)
    g.visible = s.amount > 0.004
    gravity.amount = g.visible ? s.amount : 0
    if (!g.visible) return
    s.y = THREE.MathUtils.damp(s.y, ship.y - UNDER, 3, dt)

    // New stars: where the click meets the grid, or as far out as it reaches.
    for (const c of gravity.queue.splice(0)) {
      s.ray.setFromCamera(s.ndc.set(c.x, c.y), camera)
      const { origin: o, direction: d } = s.ray.ray
      const flat = Math.hypot(d.x, d.z) || 1
      const hit = d.y < -1e-3 ? ((s.y - o.y) / d.y) * flat : Infinity
      const reach = THREE.MathUtils.clamp(hit, 42, 95)
      drop(o.x + (d.x / flat) * reach, o.z + (d.z / flat) * reach)
    }

    // Stars fall in, the grid gives under them with a little bounce, then holds.
    const u = res.gridMat.uniforms
    const wells = u.uWell.value as THREE.Vector4[]
    PLANETS.forEach((w, i) => wells[i].set(w.x, w.z, w.depth, w.width))
    s.stars.forEach((w, i) => {
      if (w.used) w.age += dt
      const t = w.age - FALL
      const give = t <= 0 ? 0 : 1 - Math.exp(-t * 3.2) * Math.cos(t * 7)
      w.depth = w.used ? 6.5 * give : 0
      w.pull = w.used && t > 0 ? 620 : 0
      wells[PLANETS.length + i].set(w.x, w.z, w.depth, w.width)
      u.uAge.value[i] = w.used && !reducedMotion ? Math.max(t, 0) : 0
    })
    const height = (x: number, z: number) => {
      let sunk = 0
      for (const w of PLANETS) sunk += dip(w, x, z)
      for (const w of s.stars) if (w.used) sunk += dip(w, x, z)
      return s.y - sunk * s.amount
    }
    s.stars.forEach((w, i) => {
      const o = starRefs.current[i]
      if (!o) return
      o.visible = w.used
      if (!w.used) return
      const fall = Math.max(0, 1 - w.age / FALL)
      o.position.set(w.x, height(w.x, w.z) + 1.4 + fall * 34, w.z)
      o.scale.setScalar(Math.max(s.amount, 0.001))
    })

    // Whole cells at a time, so the lines stay put in space as the ship flies.
    u.uOrigin.value.set(Math.round((ship.x + ship.dx * 60) / CELL) * CELL, s.y, Math.round((ship.z + ship.dz * 60) / CELL) * CELL)
    u.uAmount.value = s.amount
    res.trailMat.uniforms.uAmount.value = s.amount

    if (reducedMotion || !rocks.current) return
    const pos = res.trails.attributes.position as THREE.BufferAttribute
    const fade = res.trails.attributes.aFade as THREE.BufferAttribute
    s.rocks.forEach((r, i) => {
      if (!r.live) {
        // Enter from either side, ahead of the ship, heading straight across.
        const from = s.rand() < 0.5 ? -1 : 1
        const ahead = 22 + s.rand() * 62
        const out = from * (r.life ? 58 : 20 + s.rand() * 38) // the first ones are already on their way
        r.x = ship.x + ship.dx * ahead - ship.dz * out
        r.z = ship.z + ship.dz * ahead + ship.dx * out
        const speed = 9 + s.rand() * 5
        const slant = (s.rand() - 0.5) * 0.5
        r.vx = ship.dz * from * speed + ship.dx * slant * speed
        r.vz = -ship.dx * from * speed + ship.dz * slant * speed
        r.life = 0.001
        r.live = true
        r.trail.length = 0
      }
      r.life += dt
      let eaten = false
      for (const w of [...PLANETS, ...s.stars]) {
        if (!w.pull) continue
        const dx = w.x - r.x
        const dz = w.z - r.z
        const d2 = dx * dx + dz * dz
        if (d2 > 80 * 80) continue
        if (d2 < 3 && w.width === 6) eaten = true // fell into a star
        const soft = d2 + w.width * w.width * 0.4
        const a = (w.pull / (soft * Math.sqrt(soft))) * dt
        r.vx += dx * a
        r.vz += dz * a
      }
      r.x += r.vx * dt
      r.z += r.vz * dt
      const y = height(r.x, r.z) + r.size
      const along = (r.x - ship.x) * ship.dx + (r.z - ship.z) * ship.dz
      if (eaten || r.life > 22 || along < -10 || along > 130 || Math.hypot(r.x - ship.x, r.z - ship.z) > 125) r.live = false

      r.trail.unshift(r.x, y, r.z)
      r.trail.length = Math.min(r.trail.length, TRAIL * 3)
      const n = r.trail.length / 3
      for (let k = 0; k < TRAIL - 1; k++) {
        const at = (i * (TRAIL - 1) + k) * 2
        const a = Math.min(k, n - 1) * 3
        const b = Math.min(k + 1, n - 1) * 3
        pos.setXYZ(at, r.trail[a], r.trail[a + 1], r.trail[a + 2])
        pos.setXYZ(at + 1, r.trail[b], r.trail[b + 1], r.trail[b + 2])
        fade.setX(at, 1 - k / (TRAIL - 1))
        fade.setX(at + 1, 1 - (k + 1) / (TRAIL - 1))
      }
      s.q.setFromEuler(s.e.set(r.life * 1.3 + r.spin, r.life * 0.9, 0))
      const grow = Math.min(r.life * 2, 1) * s.amount * r.size
      rocks.current!.setMatrixAt(i, s.m.compose(s.p.set(r.x, y, r.z), s.q, s.v.setScalar(Math.max(grow, 1e-4))))
    })
    pos.needsUpdate = true
    fade.needsUpdate = true
    rocks.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={group} visible={false}>
      <lineSegments geometry={res.grid} material={res.gridMat} frustumCulled={false} raycast={() => null} />
      {s.stars.map((_, i) => (
        <group key={i} visible={false} ref={(o) => void (starRefs.current[i] = o)}>
          <mesh geometry={res.star} material={res.starMat} raycast={() => null} />
          <sprite material={res.glow} scale={17} raycast={() => null} />
        </group>
      ))}
      {!reducedMotion && (
        <>
          <instancedMesh ref={rocks} args={[res.rock, res.rockMat, ROCKS]} frustumCulled={false} raycast={() => null} />
          <lineSegments geometry={res.trails} material={res.trailMat} frustumCulled={false} raycast={() => null} />
        </>
      )}
    </group>
  )
}
