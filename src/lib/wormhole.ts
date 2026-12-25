// The wormhole the warp map (and the terminal's `warp`) opens, staged like a
// film: a spark ahead, the portal tears open, the ship dives in, rides a dark
// tunnel lit by lightning, and bursts out at another chapter. The 3D side
// (Wormhole) runs the clock; the camera rig reads the camera and ship fields;
// the page shell reacts to `onBeat`. No three.js imports.
import { cinema } from './cinema'
import { scrollState } from './scrollState'

/** Each world's colour: the wormhole glows with the one it leads to. */
export const worldGlow = ['#c9c4ba', '#ff6a2b', '#4c9dff', '#b07bff', '#ffb27a', '#7dffc8', '#fff3c4', '#ff9d4a']

/** Seconds: a spark gathers, the portal tears open, the ship dives, the tunnel, the way out. */
const CHARGE = 1.15
const OPEN = 0.85
const DIVE = 1.35
const TUNNEL = 2.1
const EXIT = 1.45
/** When the ship goes in, and when it starts to come out. */
export const WORMHOLE_TIMES = { tear: CHARGE, enter: CHARGE + OPEN + DIVE, exit: CHARGE + OPEN + DIVE + TUNNEL }
export const WORMHOLE_SECONDS = WORMHOLE_TIMES.exit + EXIT
const { tear: TEAR, enter: ENTER, exit: OUT } = WORMHOLE_TIMES

/** Lightning. Kept to a few soft strikes well apart, never a strobe. */
const STRIKES = [0.4, 0.8, TEAR, ENTER + 0.45, ENTER + 0.95, ENTER + 1.55]

/** How far ahead of the ship the portal opens, and how far everything travels to pass it. */
export const PORTAL_AHEAD = 36
const TRAVEL = 51

/** 'tear': the portal rips open. 'jump': hidden in the tunnel, move the page. 'exit': bursting out. */
type Beat = 'tear' | 'jump' | 'exit'
type Trip = { color: string; onBeat: (beat: Beat) => void; onEnd: () => void }
let trip: Trip | null = null
let t = 0
let next = 0
const BEATS: [number, Beat][] = [
  [TEAR, 'tear'],
  [ENTER, 'jump'],
  [OUT, 'exit'],
]

const clamp = (x: number) => Math.min(Math.max(x, 0), 1)
const smooth = (x: number) => x * x * (3 - 2 * x)
/** Eases 0 to 1 between two moments of the trip. */
const ramp = (from: number, to: number) => smooth(clamp((t - from) / (to - from)))

const REST = {
  /** 0..1: how far the portal has opened (0 = gone). */
  portal: 0,
  /** Seconds since the portal tore open (negative before). */
  burst: -9,
  /** 0..1: lightning. */
  flash: 0,
  /** The view is inside the tunnel. */
  inside: false,
  /** 0..1: the light at the end of the tunnel. */
  light: 0,
  /** 0..1: the far end of the tunnel opening onto the new world. */
  mouth: 0,
  /** Distance the ship and camera are moved along the flight path. */
  push: 0,
  /** 0..1: the camera turns to look down the wormhole. */
  aim: 0,
  /** 0..1: the low camera beside the ship while the portal opens. */
  hero: 0,
  /** 0..1: the high camera the arrival settles down from. */
  crane: 0,
  /** Camera roll, in radians. */
  roll: 0,
  /** Degrees added to the field of view. */
  fov: 0,
  /** The ship: distance ahead of its place, drift, roll and stretch. */
  lead: 0,
  drift: 0,
  spin: 0,
  stretch: 0,
}

export const wormhole = {
  ...REST,
  /** The model and clouds have loaded. */
  ready: false,
  /** Counts trips, so the scene can place the portal once per trip. */
  id: 0,
  color: '#ffffff',
  /** Ship position and heading, kept up to date by the camera rig. */
  ship: { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1 },

  active: () => trip !== null,
  start(plan: Trip) {
    wormhole.cancel()
    trip = plan
    t = 0
    next = 0
    wormhole.color = plan.color
    wormhole.id++
  },
  /** Stop where we are and put the view back. */
  cancel() {
    trip = null
    Object.assign(wormhole, REST)
  },
  /** Cut to the way out. */
  skip() {
    if (trip && t < OUT) t = OUT
  },
  step(dt: number) {
    if (!trip) return
    t += dt
    while (next < BEATS.length && t >= BEATS[next][0]) {
      trip.onBeat(BEATS[next++][1])
      if (!trip) return // the trip may have been called off
    }

    const w = wormhole
    w.burst = t - TEAR
    w.flash = 0
    for (const s of STRIKES) if (t >= s) w.flash = Math.max(w.flash, Math.exp((s - t) * 6))

    if (t < ENTER) {
      // A crackling spark, then the tear, with a little overshoot.
      const o = clamp((t - TEAR) / OPEN) - 1
      w.portal = t < TEAR ? 0.07 * ramp(0.1, TEAR) * (0.8 + 0.5 * w.flash) : 0.07 + 0.93 * (1 + 2.4 * o * o * o + 1.4 * o * o)
      w.aim = ramp(0, 0.9)
      w.hero = ramp(0, 1) * (1 - ramp(TEAR + OPEN * 0.7, ENTER - 0.35))
      const dive = clamp((t - TEAR - OPEN * 0.6) / (ENTER - TEAR - OPEN * 0.6))
      w.push = TRAVEL * dive ** 3
      // The ship is pulled in first; the camera chases it.
      w.lead = 12 * dive ** 4
      w.stretch = clamp((dive - 0.55) / 0.45) ** 2
      w.roll = 0.14 * w.hero - 0.5 * dive ** 3
      w.fov = -9 * ramp(0, TEAR) * (1 - ramp(TEAR, TEAR + 0.4)) + 14 * dive ** 3
      scrollState.warp = clamp(0.08 + dive * 1.6)
      cinema.shake = Math.max(cinema.shake, 0.3 * ramp(0.2, TEAR), 0.75 * dive ** 2)
      return
    }

    const inside = t - ENTER
    const out = clamp((t - OUT) / EXIT)
    const riding = 1 - ramp(OUT - 0.3, OUT + 0.5)
    w.portal = w.aim = w.hero = 0
    w.inside = true
    w.light = 0.1 + 0.9 * ramp(ENTER + 0.5, OUT)
    w.mouth = out * out
    // The view rolls through the bends, and levels out with the ship on the way out.
    w.roll = -0.5 * (1 - ramp(ENTER, ENTER + 0.8)) + 0.4 * Math.sin(inside * 1.9) * riding
    w.fov = 14 * (1 - ramp(ENTER, ENTER + 0.7)) - 13 * ramp(ENTER + 0.1, ENTER + 0.9) * riding + 10 * ramp(OUT - 0.5, OUT) * (1 - ramp(OUT, WORMHOLE_SECONDS))
    w.lead = 12 * (1 - ramp(ENTER, ENTER + 0.6)) + 7 * ramp(OUT - 0.35, OUT + 0.15) * (1 - ramp(OUT + 0.15, WORMHOLE_SECONDS))
    w.stretch = 1 - ramp(ENTER, ENTER + 0.4)
    w.drift = Math.sin(inside * 2.3) * riding * clamp(inside * 2)
    w.spin = Math.PI * 2 * ramp(ENTER + 0.7, ENTER + 1.7) // one barrel roll
    w.crane = ramp(OUT - 0.5, OUT) * (1 - ramp(OUT + 0.1, WORMHOLE_SECONDS))
    // Glide the last stretch into place.
    w.push = -16 * (1 - clamp((t - OUT + 0.4) / (EXIT + 0.4))) ** 3
    scrollState.warp = 1 - ramp(OUT, OUT + 0.5) // slow down on the way out
    cinema.shake = Math.max(cinema.shake, 0.42 * riding)
    if (out >= 1) {
      const done = trip.onEnd
      w.cancel()
      done()
    }
  },
}
