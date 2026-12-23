import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { scan } from '../lib/scan'
import { cinema } from '../lib/cinema'

/** What gets scanned in each chapter: where it is and how big. */
export type ScanTarget = { position: THREE.Vector3; radius: number; portrait?: THREE.Vector3 }

const vertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vP;
  void main() {
    vP = position;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const fragment = /* glsl */ `
  uniform float uSweep;
  uniform float uOn;
  varying vec3 vN;
  varying vec3 vView;
  varying vec3 vP;
  float line(float v, float n) {
    float f = abs(fract(v * n) - 0.5);
    return smoothstep(0.5 - 1.5 * fwidth(v * n), 0.5, f);
  }
  void main() {
    float y = vP.y * 0.5 + 0.5;
    float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.5);
    float lat = asin(clamp(vP.y, -1.0, 1.0)) / 3.14159;
    float grid = line(lat, 14.0);
    float band = exp(-pow((y - uSweep) * 14.0, 2.0));
    float scanned = 1.0 - smoothstep(uSweep, uSweep + 0.02, y);
    float a = band * 0.9 + scanned * (grid * 0.28 + rim * 0.45);
    gl_FragColor = vec4(vec3(0.37, 0.95, 1.0) * a * uOn, 1.0);
  }
`

// A hologram shell that sweeps over the world being scanned. It also reports
// where that world is on screen, so the page can draw the target frame.
export function ScanProbe({ targets, reducedMotion }: { targets: ScanTarget[]; reducedMotion: boolean }) {
  const mesh = useRef<THREE.Mesh>(null)
  const looking = useRef(false)
  const v = useMemo(() => new THREE.Vector3(), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uSweep: { value: 0 }, uOn: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )

  useFrame((state, dt) => {
    if (!mesh.current) return
    const { phase, chapter } = scan.get()
    const u = material.uniforms
    u.uOn.value = THREE.MathUtils.damp(u.uOn.value, phase === 'idle' ? 0 : phase === 'done' ? 0.55 : 1, 8, dt)
    mesh.current.visible = u.uOn.value > 0.01
    if (phase === 'idle') {
      // Let the camera go, unless a cinematic has taken it over.
      if (looking.current && !cinema.get().active) cinema.look(false)
      looking.current = false
      return
    }
    const portrait = state.size.width / state.size.height < 0.9
    const { radius, ...at } = targets[chapter]
    const t = { radius, position: (portrait && at.portrait) || at.position }
    // Portrait screens are too narrow to show the worlds beside the path: turn to
    // face this one, aiming a little low so it sits above the result card.
    if (portrait && !cinema.get().active) {
      looking.current = true
      cinema.look(true, t.position.x, t.position.y - t.radius * 0.9, t.position.z)
    }
    mesh.current.position.copy(t.position)
    mesh.current.scale.setScalar(t.radius)
    // While scanning the band climbs once; afterwards it idles up and down.
    u.uSweep.value =
      phase === 'scanning' ? scan.progress * 1.05 : reducedMotion ? 1.05 : 1.05 + Math.sin(state.clock.elapsedTime * 1.2) * 0.02

    const cam = state.camera as THREE.PerspectiveCamera
    const dist = cam.position.distanceTo(t.position)
    v.copy(t.position).project(cam)
    const { width: w, height: h } = state.size
    const r = (t.radius / dist / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) * (h / 2)
    scan.target.x = (v.x * 0.5 + 0.5) * w
    scan.target.y = (-v.y * 0.5 + 0.5) * h
    scan.target.r = r
  })

  return (
    <mesh ref={mesh} material={material} visible={false} raycast={() => null} renderOrder={6}>
      <sphereGeometry args={[1, 48, 32]} />
    </mesh>
  )
}
