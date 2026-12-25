// Procedural space ambience built with the Web Audio API — no audio files needed.
// Real soundtrack files can replace this later without changing the UI.

let ctx: AudioContext | null = null
let master: GainNode | null = null
let enabled = false
// Nodes that react to flight speed.
let engineFilter: BiquadFilterNode | null = null
let engineGain: GainNode | null = null
let droneFilter: BiquadFilterNode | null = null
let lastSpeed = -1
let lastChime = 0

const AMBIENT_LEVEL = 0.32

function brownNoise(context: AudioContext) {
  const length = context.sampleRate * 4
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02
    data[i] = last * 3.5
  }
  const src = context.createBufferSource()
  src.buffer = buffer
  src.loop = true
  return src
}

let warpBus: GainNode | null = null // the wormhole's sounds, so they can be cut short

function build() {
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  // Low drone: two slightly detuned saws through a slowly breathing filter.
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 320
  filter.Q.value = 6
  const lfo = ctx.createOscillator()
  const lfoGain = ctx.createGain()
  lfo.frequency.value = 0.07
  lfoGain.gain.value = 180
  lfo.connect(lfoGain).connect(filter.frequency)

  const droneGain = ctx.createGain()
  droneGain.gain.value = 0.22
  for (const f of [55, 55.35, 82.5]) {
    const o = ctx.createOscillator()
    o.type = f === 82.5 ? 'sine' : 'sawtooth'
    o.frequency.value = f
    o.connect(filter)
    o.start()
  }
  filter.connect(droneGain).connect(master)
  droneFilter = filter

  // Engine hiss: filtered brown noise.
  const noise = brownNoise(ctx)
  const noiseFilter = ctx.createBiquadFilter()
  noiseFilter.type = 'bandpass'
  noiseFilter.frequency.value = 500
  noiseFilter.Q.value = 0.7
  const noiseGain = ctx.createGain()
  noiseGain.gain.value = 0.35
  noise.connect(noiseFilter).connect(noiseGain).connect(master)
  noise.start()
  engineFilter = noiseFilter
  engineGain = noiseGain
  lfo.start()
}

export const sound = {
  get enabled() {
    return enabled
  },

  // Must be called from a user gesture (click) the first time.
  setEnabled(on: boolean) {
    enabled = on
    if (on && !ctx) build()
    if (!ctx || !master) return
    if (on && ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value, now)
    master.gain.linearRampToValueAtTime(on ? AMBIENT_LEVEL : 0, now + (on ? 2.5 : 0.6))
  },

  // Engine and drone follow flight speed (0 → 1): the hiss opens up and rises
  // into a roar at warp. Called every frame; only touches audio on real changes.
  setSpeed(v: number) {
    if (!enabled || !ctx || !engineFilter || !engineGain || !droneFilter) return
    if (Math.abs(v - lastSpeed) < 0.015) return
    lastSpeed = v
    const now = ctx.currentTime
    engineFilter.frequency.setTargetAtTime(500 + v * 1900, now, 0.12)
    engineGain.gain.setTargetAtTime(0.35 + v * 0.75, now, 0.12)
    droneFilter.Q.setTargetAtTime(6 + v * 6, now, 0.2)
  },

  // Soft two-note bell when the ship arrives at a chapter.
  chime(index: number) {
    if (!enabled || !ctx || !master) return
    const now = ctx.currentTime
    // Flying past several chapters at once: keep chimes at least 0.3 s apart.
    if (now - lastChime < 0.3) return
    lastChime = now
    // A pentatonic step per chapter so the journey climbs.
    const scale = [0, 2, 4, 7, 9, 12, 14]
    const base = 392 * Math.pow(2, scale[index % scale.length] / 12)
    ;[base, base * 1.5].forEach((f, i) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.type = 'triangle'
      o.frequency.value = f
      const t = now + i * 0.09
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
      o.connect(g).connect(master!)
      o.start(t)
      o.stop(t + 1.7)
    })
  },

  // UFO arrival: the classic sci-fi warble (a sine with fast vibrato swooping
  // up and settling), over a soft shimmering chord. About 3 seconds.
  ufoArrive() {
    if (!enabled || !ctx || !master) return
    const c = ctx
    const now = c.currentTime
    const o = c.createOscillator()
    const g = c.createGain()
    const vib = c.createOscillator()
    const vibGain = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(180, now)
    o.frequency.exponentialRampToValueAtTime(980, now + 0.9)
    o.frequency.exponentialRampToValueAtTime(520, now + 2.6)
    vib.frequency.setValueAtTime(7, now)
    vib.frequency.linearRampToValueAtTime(11, now + 2.6)
    vibGain.gain.value = 38
    vib.connect(vibGain).connect(o.frequency)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.3)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3)
    o.connect(g).connect(master)
    o.start(now)
    vib.start(now)
    o.stop(now + 3.1)
    vib.stop(now + 3.1)
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const s = c.createOscillator()
      const sg = c.createGain()
      s.type = 'sine'
      s.frequency.value = f
      const t = now + 0.6 + i * 0.12
      sg.gain.setValueAtTime(0.0001, t)
      sg.gain.exponentialRampToValueAtTime(0.05, t + 0.4)
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 3.2)
      s.connect(sg).connect(master!)
      s.start(t)
      s.stop(t + 3.3)
    })
  },

  // UFO zipping away: a quick rising whoop.
  ufoZip() {
    if (!enabled || !ctx || !master) return
    const now = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(300, now)
    o.frequency.exponentialRampToValueAtTime(2200, now + 0.45)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.18, now + 0.04)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6)
    o.connect(g).connect(master)
    o.start(now)
    o.stop(now + 0.65)
  },

  // Warp jump: wind and a tone that climb for `seconds`, then drop away.
  // Times are seconds from now: the tear, going in, coming out, the end.
  warp(tear: number, enter: number, exit: number, end: number) {
    this.warpStop()
    if (!enabled || !ctx || !master) return
    const c = ctx
    const now = c.currentTime
    const bus = c.createGain()
    bus.connect(master)
    warpBus = bus
    const stop = now + end + 0.8

    // Wind: gathers, swells through the dive, goes muffled inside, opens up on the way out.
    const wind = brownNoise(c)
    const lp = c.createBiquadFilter()
    const wg = c.createGain()
    lp.type = 'lowpass'
    lp.Q.value = 2
    const freq: [number, number][] = [[0, 90], [tear, 260], [enter - 0.05, 3200], [enter + 0.25, 420], [exit - 0.2, 900], [exit + 0.15, 3600], [end + 0.6, 160]]
    const gain: [number, number][] = [[0, 0.0001], [tear, 0.35], [enter - 0.05, 1], [enter + 0.25, 0.55], [exit, 0.95], [end + 0.6, 0.0001]]
    freq.forEach(([t, v], k) => (k ? lp.frequency.exponentialRampToValueAtTime(v, now + t) : lp.frequency.setValueAtTime(v, now)))
    gain.forEach(([t, v], k) => (k ? wg.gain.exponentialRampToValueAtTime(v, now + t) : wg.gain.setValueAtTime(v, now)))
    wind.connect(lp).connect(wg).connect(bus)
    wind.start(now)
    wind.stop(stop)

    // A tone that climbs until the ship goes in, then again to the way out.
    const rise = (from: number, to: number, a: number, b: number, level: number) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(a, now + from)
      o.frequency.exponentialRampToValueAtTime(b, now + to)
      g.gain.setValueAtTime(0.0001, now + from)
      g.gain.exponentialRampToValueAtTime(level, now + to - 0.05)
      g.gain.exponentialRampToValueAtTime(0.0001, now + to + 0.15)
      o.connect(g).connect(bus)
      o.start(now + from)
      o.stop(now + to + 0.2)
    }
    rise(0, tear, 60, 240, 0.06)
    rise(tear + 0.2, enter, 80, 640, 0.07)
    rise(enter + 0.6, exit, 70, 420, 0.06)

    // Deep hits: the tear, going in, coming out.
    const hit = (at: number, level: number) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.frequency.setValueAtTime(110, now + at)
      o.frequency.exponentialRampToValueAtTime(30, now + at + 0.7)
      g.gain.setValueAtTime(0.0001, now + at)
      g.gain.exponentialRampToValueAtTime(level, now + at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + 1.1)
      o.connect(g).connect(bus)
      o.start(now + at)
      o.stop(now + at + 1.2)
    }
    hit(tear, 0.55)
    hit(enter, 0.4)
    hit(exit, 0.5)
  },
  /** Fade the wormhole out early (skipped, or called off). */
  warpStop() {
    if (!warpBus || !ctx) return
    const bus = warpBus
    warpBus = null
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.15)
    setTimeout(() => bus.disconnect(), 1200)
  },

  // Laser hit on a drone: a fast falling "pew" with a metallic ping.
  zap() {
    if (!enabled || !ctx || !master) return
    const now = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'square'
    o.frequency.setValueAtTime(1800, now)
    o.frequency.exponentialRampToValueAtTime(140, now + 0.16)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    o.connect(g).connect(master)
    o.start(now)
    o.stop(now + 0.2)
    const p = ctx.createOscillator()
    const pg = ctx.createGain()
    p.type = 'triangle'
    p.frequency.value = 2600 + Math.random() * 600
    pg.gain.setValueAtTime(0.0001, now + 0.03)
    pg.gain.exponentialRampToValueAtTime(0.06, now + 0.04)
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3)
    p.connect(pg).connect(master)
    p.start(now + 0.03)
    p.stop(now + 0.32)
  },

  // Drone destroyed: a low thump plus a crackling noise burst.
  boom() {
    if (!enabled || !ctx || !master) return
    const now = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(150, now)
    o.frequency.exponentialRampToValueAtTime(38, now + 0.6)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.5, now + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9)
    o.connect(g).connect(master)
    o.start(now)
    o.stop(now + 0.95)
    const n = brownNoise(ctx)
    const f = ctx.createBiquadFilter()
    const ng = ctx.createGain()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(3200, now)
    f.frequency.exponentialRampToValueAtTime(220, now + 1.1)
    ng.gain.setValueAtTime(0.0001, now)
    ng.gain.exponentialRampToValueAtTime(0.9, now + 0.015)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.2)
    n.connect(f).connect(ng).connect(master)
    n.start(now)
    n.stop(now + 1.25)
  },

  // Black hole collapse (about 9.6 s). Built to be heard on laptop speakers,
  // not just subwoofers: a growling rumble with harmonics, a rising suction
  // wind, a falling "pull" tone and a throb that speeds up as the hole feeds.
  collapse() {
    if (!enabled || !ctx || !master) return
    const c = ctx
    const now = c.currentTime
    const end = now + 9.6
    const bus = c.createGain()
    bus.gain.setValueAtTime(0.0001, now)
    bus.gain.exponentialRampToValueAtTime(1, now + 1.2)
    bus.gain.setValueAtTime(1, end - 1.1)
    bus.gain.exponentialRampToValueAtTime(0.0001, end)
    // The throb: a tremolo from 3 to 11 pulses a second.
    const trem = c.createGain()
    trem.gain.value = 0.75
    const lfo = c.createOscillator()
    const lfoDepth = c.createGain()
    lfo.frequency.setValueAtTime(3, now)
    lfo.frequency.exponentialRampToValueAtTime(11, end - 1)
    lfoDepth.gain.value = 0.25
    lfo.connect(lfoDepth).connect(trem.gain)
    trem.connect(bus).connect(master)
    lfo.start(now)
    lfo.stop(end)

    // 1. Rumble: detuned saws, a lowpass that opens up so the growl gets harsher.
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 6
    lp.frequency.setValueAtTime(180, now)
    lp.frequency.exponentialRampToValueAtTime(900, end - 1.5)
    const rg = c.createGain()
    rg.gain.value = 0.16
    lp.connect(rg).connect(trem)
    for (const [f0, f1] of [[73, 41], [73.8, 41.4], [110, 55]]) {
      const o = c.createOscillator()
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(f0, now)
      o.frequency.exponentialRampToValueAtTime(f1, end)
      o.connect(lp)
      o.start(now)
      o.stop(end)
    }

    // 2. Suction wind: noise through a resonant band that sweeps upward.
    const n = brownNoise(c)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 4
    bp.frequency.setValueAtTime(260, now)
    bp.frequency.exponentialRampToValueAtTime(2600, end - 1)
    const ng = c.createGain()
    ng.gain.setValueAtTime(0.0001, now)
    ng.gain.exponentialRampToValueAtTime(1.6, end - 1.2)
    n.connect(bp).connect(ng).connect(bus)
    n.start(now)
    n.stop(end)

    // 3. The pull: two tones sliding down, slightly apart, so they beat.
    for (const [f0, f1, lvl] of [[440, 110, 0.05], [446, 108, 0.04]]) {
      const o = c.createOscillator()
      const g = c.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(f0, now + 1)
      o.frequency.exponentialRampToValueAtTime(f1, end - 0.6)
      g.gain.setValueAtTime(0.0001, now + 1)
      g.gain.exponentialRampToValueAtTime(lvl, now + 3)
      g.gain.exponentialRampToValueAtTime(0.0001, end)
      o.connect(g).connect(bus)
      o.start(now + 1)
      o.stop(end)
    }
  },

  // Something is swallowed: a whoosh sucked in, then a deep gulp. 0..1 = small..planet.
  absorb(size = 0.5) {
    if (!enabled || !ctx || !master) return
    const c = ctx
    const now = c.currentTime
    const whoosh = 0.22 + size * 0.25
    // Whoosh: noise swelling up as it's pulled in (a reversed swell).
    const n = brownNoise(c)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 2.5
    bp.frequency.setValueAtTime(600 + size * 400, now)
    bp.frequency.exponentialRampToValueAtTime(3200, now + whoosh)
    const ng = c.createGain()
    ng.gain.setValueAtTime(0.0001, now)
    ng.gain.exponentialRampToValueAtTime(0.5 + size * 0.6, now + whoosh)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + whoosh + 0.06)
    n.connect(bp).connect(ng).connect(master)
    n.start(now)
    n.stop(now + whoosh + 0.1)
    // Gulp: a pitch drop, lower and longer for bigger things.
    const t = now + whoosh
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(320 - size * 170, t)
    o.frequency.exponentialRampToValueAtTime(45, t + 0.35 + size * 0.4)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.25 + size * 0.35, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45 + size * 0.5)
    // A little grit on top so the gulp cuts through on small speakers.
    const sh = c.createWaveShaper()
    const curve = new Float32Array(256)
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * 2 - 1
      curve[i] = Math.tanh(x * 3)
    }
    sh.curve = curve
    o.connect(sh).connect(g).connect(master)
    o.start(t)
    o.stop(t + 1)
  },

  // A new beginning: a bright swell after the dark.
  bang() {
    if (!enabled || !ctx || !master) return
    const now = ctx.currentTime
    for (const [p, d] of [[261.6, 0], [392, 0.05], [523.3, 0.1], [784, 0.16]]) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = p
      g.gain.setValueAtTime(0.0001, now + d)
      g.gain.exponentialRampToValueAtTime(0.12, now + d + 0.08)
      g.gain.exponentialRampToValueAtTime(0.0001, now + d + 2.4)
      o.connect(g).connect(master)
      o.start(now + d)
      o.stop(now + d + 2.5)
    }
    this.boom()
  },

  // Short interface blip for clicks.
  blip(pitch = 880) {
    if (!enabled || !ctx || !master) return
    const now = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(pitch, now)
    o.frequency.exponentialRampToValueAtTime(pitch * 1.5, now + 0.08)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(0.25, now + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    o.connect(g).connect(master)
    o.start(now)
    o.stop(now + 0.2)
  },
}

