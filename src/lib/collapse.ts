// "Don't touch the black hole": clicking it swallows the whole universe, then
// the journey starts again from chapter 00.
// The 3D side (Swallow, BlackHoleModel, FlightRig) runs the effect and reads
// the mutable fields each frame; the page shell listens for 'black' to jump
// back to the top while the screen is dark. No three.js imports.

type CollapseEvent = 'start' | 'black'
const subs = new Set<(e: CollapseEvent) => void>()

export const collapse = {
  active: false,
  /** 0..1: the black hole wakes up (swells, spins faster). */
  swell: 0,
  /** 0..1: light streaks spiralling in. */
  vortex: 0,
  /** 0..1: the dive: streaks stretch into a tunnel. */
  tunnel: 0,
  /** 0..1: flare when something is swallowed (decays). */
  pulse: 0,
  /** 0..1: the camera dives toward the black hole. */
  dolly: 0,
  /** 0..1: the ship being dragged in. */
  ship: 0,
  /** Frames for the camera rig to snap to the scroll position instead of flying there. */
  snap: 0,
  /** Where everything falls to (world space), set by the scene. */
  center: { x: 0, y: 0, z: 0 },

  /** Ask for the collapse (ignored if one is already running). */
  request() {
    if (collapse.active) return
    collapse.active = true
    subs.forEach((f) => f('start'))
  },
  /** The screen is fully dark: the page jumps back to chapter 00. */
  black() {
    collapse.snap = 12
    subs.forEach((f) => f('black'))
  },
  finish() {
    collapse.active = false
    collapse.swell = 0
    collapse.vortex = 0
    collapse.pulse = 0
    collapse.tunnel = 0
    collapse.dolly = 0
    collapse.ship = 0
  },
  on(f: (e: CollapseEvent) => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}
