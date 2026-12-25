import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { PORTAL_AHEAD, wormhole } from '../lib/wormhole'

// Made in Blender (see blender/wormhole): a funnel leading into a bending
// throat, and a seamless tile of volumetric storm cloud rendered in Cycles.
const FUNNEL = '/models/wormhole.glb'
const CLOUDS = '/models/wormhole-clouds.webp'

const RADIUS = 8 // the funnel's mouth, in world units per unit of the model
const TUNNEL = 24 // just beyond the ship; grows when the ship surges ahead, or the wall would hide it

// The cloud tile holds three lights: red = light from the far end raking over
// the clouds, green = glow through the gaps, blue = soft light from our side.
const cloudGLSL = /* glsl */ `
  uniform sampler2D uClouds;
  uniform float uTime;
  uniform float uFlash;
  uniform float uLight; // how much the far end lights up
  uniform vec3 uColor;
  // deep: 0 at the mouth .. 1 at the bright far end.
  vec3 lit(vec3 c, float deep) {
    c *= c; // back from display brightness to light, near enough
    deep *= uLight;
    vec3 pale = mix(uColor, vec3(1.0), 0.45);
    vec3 col = mix(uColor, pale, deep) * c.r * (0.5 + 1.6 * deep);
    col += mix(uColor, vec3(1.0), 0.3 + 0.35 * uFlash) * c.g * (0.3 + 0.45 * uLight + uFlash * 3.0);
    col += mix(uColor * 0.35, vec3(0.07, 0.08, 0.2), 0.5) * c.b * 0.55;
    col += mix(uColor, vec3(1.0), 0.6) * c.b * uFlash * 0.35; // lightning on the cloud faces
    return mix(col, mix(uColor, vec3(1.0), 0.8) * 1.7, deep * deep * deep);
  }
`

const funnelVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vR;
  void main() {
    vUv = uv;
    vR = length(position.xy);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
// Drawn twice: the solid throat, then the loose gas around the mouth (GAS).
const funnelFragment = /* glsl */ `
  ${cloudGLSL}
  varying vec2 vUv;
  varying float vR;
  void main() {
    float d = 1.0 - vUv.y; // glTF counts v from the other end
    // Twisted, and turning faster toward the middle, like water down a drain.
    vec2 uv = vec2(vUv.x * 2.0 + d * 1.5 + uTime * 0.05, d * 2.0 + uTime * 0.16);
    vec3 c = texture2D(uClouds, uv).rgb;
    // The tile goes round twice: swap one side for another part of it, so the
    // two halves don't match, and let it texture the bright gaps.
    vec3 o = texture2D(uClouds, uv * vec2(1.0, 0.8) + vec2(0.31, 0.43)).rgb;
    c = mix(c, o, smoothstep(0.25, 0.75, 0.5 + 0.5 * sin(vUv.x * 6.2831853 + d * 5.0)));
    c.g *= 0.5 + 0.45 * o.b + 0.25 * o.r;
    vec3 col = lit(c, smoothstep(0.12, 0.92, d));
    #ifdef GAS
      if (vR < 1.0 || d > 0.3) discard;
      // Thick cloud reaches further out; thin cloud tears away first.
      float body = c.r * 0.6 + c.b * 0.7;
      float fade = 1.0 - smoothstep(0.0, 0.25 + body * 1.1, (vR - 1.0) / 1.4 * 1.5);
      gl_FragColor = vec4(col * fade * (1.0 - smoothstep(1.9, 2.4, vR)), 1.0);
    #else
      if (vR >= 1.0 && d < 0.3) discard;
      gl_FragColor = vec4(col, 1.0);
    #endif
  }
`

const tunnelVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const tunnelFragment = /* glsl */ `
  ${cloudGLSL}
  uniform float uMouth;
  varying vec3 vDir;
  const float TAU = 6.2831853;

  // Clouds on a tube seen from inside. Depth and angle come from the position
  // on screen; the gradients are worked out by hand so there is no seam where
  // the angle wraps round.
  vec3 wall(vec2 p, vec2 px, vec2 py, float speed, float turn, float seed) {
    float r2 = max(dot(p, p), 1e-4);
    float r = sqrt(r2);
    float depth = 1.0 / (TAU * r);
    vec2 uv = vec2(atan(p.y, p.x) / TAU * 2.0 + depth * 0.45 + uTime * turn + seed, depth * 1.4 + uTime * speed);
    float k = -1.0 / (TAU * r2 * r);
    float dx = k * dot(p, px), dy = k * dot(p, py);
    vec2 gx = vec2((p.x * px.y - p.y * px.x) / r2 / TAU * 2.0 + dx * 0.45, dx * 1.4);
    vec2 gy = vec2((p.x * py.y - p.y * py.x) / r2 / TAU * 2.0 + dy * 0.45, dy * 1.4);
    return textureGrad(uClouds, uv, gx, gy).rgb;
  }

  void main() {
    vec2 p = vDir.xy / max(-vDir.z, 0.05);
    float r0 = length(p);
    // The tunnel bends: its far end wanders around the middle of the view.
    vec2 q = p - 0.16 * vec2(sin(uTime * 0.9), cos(uTime * 0.7)) * pow(clamp(1.0 - r0, 0.0, 1.0), 1.5);
    vec2 px = dFdx(q), py = dFdy(q);
    float r = length(q);
    float deep = exp(-r * 5.6);

    // Two walls of cloud, the nearer one rushing past faster, with gaps
    // showing the one behind.
    vec3 far = wall(q, px, py, 0.75, 0.03, 0.0);
    vec3 near = wall(q, px, py, 1.25, -0.05, 0.37);
    far.g *= 0.5 + 0.45 * near.b + 0.25 * near.r; // texture in the bright gaps
    vec3 col = lit(far, deep);
    float cover = smoothstep(0.55, 0.15, near.g) * smoothstep(0.1, 0.5, r) * 0.85;
    col = mix(col, lit(near, deep) * 1.1, cover);
    col += mix(uColor, vec3(1.0), 0.8) * exp(-r * 11.0) * 1.5 * uLight;

    // The way out: a ragged hole in the cloud, opening onto the new world.
    float ragged = (far.b + far.r) * 0.5 - 0.35;
    float edge = uMouth * 2.9 - (1.0 - uMouth) * 0.02;
    float d = r0 * (1.0 + ragged * 0.55 * smoothstep(0.1, 0.8, r0)) - edge;
    if (uMouth > 0.0001) {
      if (d < 0.0) discard;
      col += mix(uColor, vec3(1.0), 0.45) * exp(-d / (0.03 + uMouth * 0.12)) * 1.3;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`

// Light around the portal: the spark, then a lens streak and a shockwave as it tears open.
const FLARE = 90
const flareVertex = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const flareFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBurst;
  uniform float uSpark;
  uniform float uFlash;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    vec3 hot = mix(uColor, vec3(1.0), 0.6);
    float after = max(uBurst, 0.0);
    float tear = uBurst < 0.0 ? 0.0 : exp(-after * 2.6);
    // Core glow and the wide streak across the lens.
    float power = uSpark * (0.45 + uFlash) + tear * 2.2;
    vec3 col = hot * power * exp(-r * (0.55 - 0.3 * tear));
    float reach = 5.0 + 26.0 * tear;
    col += hot * power * 0.8 * exp(-abs(vP.y) * 3.2) * exp(-abs(vP.x) / reach);
    // Shockwave ring, thinning as it spreads.
    float ring = 42.0 * (1.0 - exp(-after * 1.9));
    float w = 0.5 + after * 2.0;
    float edge = (r - ring) / w;
    col += mix(uColor, vec3(1.0), 0.35) * tear * 1.3 * exp(-edge * edge);
    col *= 1.0 - smoothstep(36.0, 45.0, r);
    gl_FragColor = vec4(col, 1.0);
  }
`

const _to = new THREE.Vector3()

type Uniforms = {
  uTime: { value: number }
  uFlash: { value: number }
  uColor: { value: THREE.Color }
  uMouth: { value: number }
  uLight: { value: number }
  uBurst: { value: number }
  uSpark: { value: number }
}

/** The meshes. Split out so waiting for the files doesn't hold up the scene. */
function Parts({ uniforms, portal, flare, tunnel }: { uniforms: Uniforms; portal: RefObject<THREE.Group | null>; flare: RefObject<THREE.Mesh | null>; tunnel: RefObject<THREE.Mesh | null> }) {
  const clouds = useTexture(CLOUDS)
  const { nodes } = useGLTF(FUNNEL, false, true)
  const geometry = (nodes.funnel as THREE.Mesh).geometry

  const m = useMemo(() => {
    clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping
    clouds.colorSpace = THREE.NoColorSpace
    clouds.anisotropy = 8
    clouds.needsUpdate = true
    const shared = { ...uniforms, uClouds: { value: clouds } }
    const funnel = { vertexShader: funnelVertex, fragmentShader: funnelFragment, uniforms: shared, side: THREE.DoubleSide }
    return {
      throat: new THREE.ShaderMaterial(funnel),
      gas: new THREE.ShaderMaterial({ ...funnel, defines: { GAS: '' }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      flare: new THREE.ShaderMaterial({
        vertexShader: flareVertex,
        fragmentShader: flareFragment,
        uniforms: shared,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      // Solid, so it hides the universe outside while the scroll jumps.
      tunnel: new THREE.ShaderMaterial({ vertexShader: tunnelVertex, fragmentShader: tunnelFragment, uniforms: shared, side: THREE.BackSide }),
    }
  }, [clouds, uniforms])

  useEffect(() => {
    wormhole.ready = true
    return () => {
      wormhole.ready = false
      Object.values(m).forEach((x) => x.dispose())
    }
  }, [m])

  return (
    <>
      <group ref={portal} visible={false}>
        <mesh geometry={geometry} material={m.throat} raycast={() => null} frustumCulled={false} />
        <mesh geometry={geometry} material={m.gas} raycast={() => null} frustumCulled={false} />
      </group>
      <mesh ref={flare} material={m.flare} visible={false} frustumCulled={false} raycast={() => null}>
        <planeGeometry args={[FLARE, FLARE]} />
      </mesh>
      <mesh ref={tunnel} material={m.tunnel} visible={false} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[TUNNEL, 48, 32]} />
      </mesh>
    </>
  )
}

/** If the files fail to download, warps just scroll; the rest of the scene stays. */
class Optional extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// Must be mounted after FlightRig: it runs the trip's clock, and wraps the
// tunnel around the camera, once the rig has placed the camera for this frame.
export function Wormhole({ late }: { late: boolean }) {
  const portal = useRef<THREE.Group>(null)
  const flare = useRef<THREE.Mesh>(null)
  const tunnel = useRef<THREE.Mesh>(null)
  const placed = useRef(0)
  const uniforms = useMemo<Uniforms>(
    () => ({ uTime: { value: 0 }, uFlash: { value: 0 }, uColor: { value: new THREE.Color() }, uMouth: { value: 0 }, uLight: { value: 1 }, uBurst: { value: -9 }, uSpark: { value: 0 } }),
    [],
  )
  useEffect(() => () => wormhole.cancel(), [])

  useFrame(({ camera }, delta) => {
    wormhole.step(Math.min(delta, 0.1))
    const p = portal.current
    const tn = tunnel.current
    const f = flare.current
    if (!p || !f || !tn) return
    p.visible = wormhole.portal > 0.001
    f.visible = p.visible
    tn.visible = wormhole.inside
    if (!p.visible && !tn.visible) return

    uniforms.uTime.value += Math.min(delta, 0.05)
    uniforms.uFlash.value = wormhole.flash
    uniforms.uLight.value = wormhole.inside ? wormhole.light : 1
    uniforms.uBurst.value = wormhole.burst
    uniforms.uSpark.value = wormhole.burst < 0 ? wormhole.portal * 14 : 0
    uniforms.uColor.value.set(wormhole.color)
    uniforms.uMouth.value = wormhole.mouth

    if (p.visible) {
      if (placed.current !== wormhole.id) {
        placed.current = wormhole.id
        const s = wormhole.ship
        _to.set(s.dx, s.dy, s.dz)
        p.position.set(s.x, s.y + 1.5, s.z).addScaledVector(_to, PORTAL_AHEAD)
        p.lookAt(_to.negate().add(p.position))
      }
      p.scale.setScalar(RADIUS * wormhole.portal)
      // The streak stays level with the lens, whichever way the camera leans.
      f.position.copy(p.position)
      f.quaternion.copy(camera.quaternion)
    }
    if (tn.visible) {
      tn.position.copy(camera.position)
      tn.scale.setScalar(1 + (wormhole.lead * 1.2 + wormhole.crane * 8 + wormhole.stretch * 8) / TUNNEL)
      tn.quaternion.copy(camera.quaternion)
      tn.rotateZ(-wormhole.roll) // the camera rolls; the tunnel doesn't
    }
  })

  // The files download once the visitor is in, so they don't slow the launch.
  return late ? (
    <Optional>
      <Suspense fallback={null}>
        <Parts uniforms={uniforms} portal={portal} flare={flare} tunnel={tunnel} />
      </Suspense>
    </Optional>
  ) : null
}
