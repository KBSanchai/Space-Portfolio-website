import { useEffect, useRef, useState, type RefObject } from 'react'
import { GUIDE_NAME, type TourStop } from '../data/guide'
import { chapters } from '../data/chapters'
import { cinema } from '../lib/cinema'
import { prefersReducedMotion, scrollState } from '../lib/scrollState'
import { sound } from '../lib/sound'
import { tour } from '../lib/tour'
import { Transmission } from './StationChat'

type Props = {
  /** The robot: moved around the screen, away from its corner. */
  robot: RefObject<HTMLButtonElement | null>
  stops: TourStop[]
  goTo: (chapter: number) => void
  /** Filled in here: what clicking the robot does during the tour. */
  advance: RefObject<() => void>
  onTalking: (talking: boolean) => void
  onEnd: (ask: boolean) => void
}

type Box = { left: number; top: number; right: number; bottom: number }
type Side = 'right' | 'left' | 'below' | 'above' | 'middle'

const EDGE = 12
const GAP = 18
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), Math.max(a, b))

/** The part of the page a stop is about: whichever version this screen shows. */
function element(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length)
}

function measure(stop: TourStop): Box | null {
  const { innerWidth: w, innerHeight: h } = window
  if (stop.spot) {
    const { x, y, r, on } = tour.at
    if (!on) return null
    const half = clamp(r, 30, Math.min(w, h) * 0.24)
    return { left: x - half, top: y - half, right: x + half, bottom: y + half }
  }
  const r = stop.target && element(stop.target)?.getBoundingClientRect()
  if (!r || r.bottom < 0 || r.top > h) return null
  return { left: r.left - 8, top: r.top - 6, right: r.right + 8, bottom: r.bottom + 6 }
}

/** The guided tour: the robot flies to each thing, lights it up and explains it. */
export function GuideTour({ robot, stops, goTo, advance, onTalking, onEnd }: Props) {
  const [i, setI] = useState(0)
  const [landed, setLanded] = useState(false)
  const ring = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const stop = stops[i]
  const last = i === stops.length - 1
  const small = window.innerWidth < 1024

  const end = useRef(onEnd)
  end.current = onEnd
  const move = (to: number) => {
    if (to >= stops.length) return end.current(false)
    sound.blip(to > i ? 760 : 560)
    setLanded(false)
    setI(Math.max(to, 0))
  }
  const moveRef = useRef(move)
  moveRef.current = move
  advance.current = () => move(i + 1)

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open], :popover-open') || document.documentElement.dataset.scanning) return
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (step) moveRef.current(i + step)
      else if (e.key === 'Escape') end.current(false)
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, { capture: true })
    return () => window.removeEventListener('keydown', key, { capture: true })
  }, [i])

  // Fly to this stop's chapter, if it has one.
  const here = useRef({ stop, since: 0, side: null as Side | null, landed: false, x: 0, y: 0, calm: 0 })
  const go = useRef(goTo)
  go.current = goTo
  useEffect(() => {
    here.current = { stop, since: performance.now(), side: null, landed: false, x: 0, y: 0, calm: 0 }
    tour.at.on = false
    tour.spot = stop.spot ?? null
    document.documentElement.dataset.touring = stop.spot ? 'scene' : 'page'
    if (stop.chapter !== undefined && Math.abs(scrollState.progress * (chapters.length - 1) - stop.chapter) > 0.04) go.current(stop.chapter)
  }, [stop])

  useEffect(() => {
    onTalking(landed)
    if (landed) nextButton.current?.focus({ preventScroll: true })
  }, [landed, onTalking])

  useEffect(() => {
    const bot = robot.current
    if (!bot) return
    const still = prefersReducedMotion()
    bot.style.transition = 'transform 0.3s'
    // Its corner; it is moved relative to that.
    const at = { x: bot.offsetLeft, y: bot.offsetTop }
    const light = { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 }
    let raf = 0
    let before = performance.now()
    const resize = () => (here.current.side = null)
    window.addEventListener('resize', resize)

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min((now - before) / 1000, 0.1)
      before = now
      // A cinematic or a wormhole trip takes over the screen.
      if (cinema.get().active || document.documentElement.dataset.warping) return end.current(false)
      const say = bubble.current
      const glow = ring.current
      if (!say || !glow) return
      const c = here.current
      const s = c.stop
      const arrived = s.chapter === undefined || Math.abs(scrollState.progress * (chapters.length - 1) - s.chapter) < 0.04
      const box = arrived ? measure(s) : null
      const waited = now - c.since
      // Give the ship time to get there; if the thing never shows, explain it anyway.
      const ready = arrived ? !!box || !(s.target || s.spot) || waited > 5000 : waited > 9000
      // In space, let the camera settle before pointing.
      if (box) {
        const drift = Math.hypot(box.left - c.x, box.top - c.y) / Math.max(dt, 0.001)
        c.x = box.left
        c.y = box.top
        c.calm = drift < 60 ? c.calm + dt : 0
      }
      const steady = ready && (!s.spot || !box || c.calm > 0.3 || waited > 6000 || c.landed)

      const W = innerWidth
      const H = innerHeight
      const R = bot.offsetWidth
      const bw = say.offsetWidth
      const bh = say.offsetHeight
      const stacked = W < 700 // robot above or below its bubble, not beside it
      const w = stacked ? bw : R + 10 + bw
      const h = stacked ? R + 6 + bh : Math.max(R, bh)

      let x = at.x
      let y = at.y
      let bx = 0
      let by = 0
      if (steady) {
        const t = box ?? { left: W / 2, right: W / 2, top: H / 2, bottom: H / 2 }
        const cx = (t.left + t.right) / 2
        const cy = (t.top + t.bottom) / 2
        const room: Record<Side, boolean> = {
          right: t.right + GAP + w < W - EDGE,
          left: t.left - GAP - w > EDGE,
          below: t.bottom + GAP + h < H - EDGE,
          above: t.top - GAP - h > EDGE,
          middle: true,
        }
        // Pick a side, and pick again if the thing has moved and it no longer fits there.
        if (!c.side || (!room[c.side] && (room.right || room.left || room.below || room.above))) {
          const upright: Side[] = cy < H / 2 ? ['below', 'above'] : ['above', 'below']
          const order: Side[] = stacked ? upright : cy < H * 0.2 || cy > H * 0.8 ? [...upright, 'right', 'left'] : ['right', 'left', ...upright]
          c.side = box ? (order.find((o) => room[o]) ?? upright[0]) : 'middle'
        }
        const side = c.side
        let left = side === 'right' ? t.right + GAP : side === 'left' ? t.left - GAP - w : stacked || side === 'middle' || cx < W / 2 ? cx - (side === 'middle' ? w / 2 : R / 2) : cx + R / 2 - w
        let top = side === 'below' ? t.bottom + GAP : side === 'above' ? t.top - GAP - h : cy - h / 2
        left = clamp(left, EDGE, W - EDGE - w)
        top = clamp(top, EDGE, H - EDGE - h)
        // The robot stands at the end nearest the thing.
        if (stacked) {
          const robotLast = side === 'above'
          x = clamp(cx - R / 2, EDGE, W - EDGE - R)
          y = robotLast ? top + bh + 6 : top
          bx = left
          by = robotLast ? top : top + R + 6
        } else {
          const robotRight = side === 'left' || ((side === 'below' || side === 'above') && cx >= W / 2)
          x = robotRight ? left + bw + 10 : left
          y = top + (h - R) / 2
          bx = robotRight ? left : left + R + 10
          by = top + (h - bh) / 2
        }
        say.style.transform = `translate(${bx}px, ${by}px)`
        tour.look = box ? { x: cx, y: cy } : null
      } else tour.look = null

      const k = still ? 1 : 1 - Math.exp(-4.5 * dt)
      const dx = (x - at.x) * k
      at.x += dx
      at.y += (y - at.y) * k
      tour.lean = clamp(dt > 0 ? dx / dt / 900 : 0, -1, 1)
      bot.style.translate = `${at.x - bot.offsetLeft}px ${at.y - bot.offsetTop}px`

      // The light: dims everything except the thing.
      if (steady && box) {
        const l = still || light.w === 0 ? 1 : 1 - Math.exp(-9 * dt)
        light.x += (box.left - light.x) * l
        light.y += (box.top - light.y) * l
        light.w += (box.right - box.left - light.w) * l
        light.h += (box.bottom - box.top - light.h) * l
        glow.style.transform = `translate(${light.x}px, ${light.y}px)`
        glow.style.width = `${light.w}px`
        glow.style.height = `${light.h}px`
        glow.style.borderRadius = s.spot ? '9999px' : '10px'
      }
      glow.style.opacity = steady && box ? '1' : '0'

      if (steady && !c.landed && Math.hypot(x - at.x, y - at.y) < 16) {
        c.landed = true
        setLanded(true)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      tour.rest()
      delete document.documentElement.dataset.touring
      // Home again.
      bot.style.transition = still ? 'none' : 'translate 0.9s cubic-bezier(0.3, 0, 0.2, 1), transform 0.3s'
      bot.style.translate = '0px 0px'
    }
  }, [robot])

  const how = small ? (stop.howPhone ?? stop.how) : stop.how
  const chip = 'rounded-full border px-3.5 py-2 text-[11px] transition-colors'
  return (
    <>
      <div ref={ring} aria-hidden="true" className="guide-light pointer-events-none fixed top-0 left-0 z-35 opacity-0" />
      <section
        ref={bubble}
        aria-label={`Tour with ${GUIDE_NAME}, step ${i + 1} of ${stops.length}`}
        className={`fixed top-0 left-0 z-36 w-[calc(100vw-1.5rem)] rounded-sm border border-[#5ef2ff]/50 bg-void/95 p-4 transition-opacity duration-300 sm:w-86 ${
          landed ? 'opacity-100' : 'pointer-events-none invisible opacity-0'
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="text-[10px] tracking-[0.25em] text-[#5ef2ff] uppercase tabular-nums">
            {GUIDE_NAME} · {i + 1} of {stops.length}
          </p>
          <button type="button" onClick={() => onEnd(false)} aria-label="End the tour" className="-my-2 -mr-2 grid h-10 w-10 place-items-center text-dim hover:text-flare">
            ✕
          </button>
        </div>
        <h2 className="font-display text-lg font-bold">{stop.title}</h2>
        <p role="status" className="sr-only">
          {landed ? `${stop.title}. ${stop.text} ${how ?? ''}` : ''}
        </p>
        {/* The full text holds the space, so the bubble doesn't grow as it types. */}
        <p aria-hidden="true" className="relative mt-1.5 text-[13px] leading-relaxed text-ink/90">
          <span className="invisible">{stop.text}</span>
          <span className="absolute inset-0">{landed && <Transmission key={stop.id} text={stop.text} onDone={() => onTalking(false)} />}</span>
        </p>
        {how && <p aria-hidden="true" className="mt-2.5 border-l-2 border-flare pl-3 text-[13px] leading-relaxed">{how}</p>}
        <div className="mt-4 flex items-center gap-2">
          {i > 0 && (
            <button type="button" onClick={() => move(i - 1)} className={`${chip} border-line hover:border-[#5ef2ff] hover:text-[#5ef2ff]`}>
              Back
            </button>
          )}
          <button ref={nextButton} type="button" onClick={() => move(i + 1)} className={`${chip} border-flare bg-flare px-5 font-semibold text-void hover:bg-transparent hover:text-flare`}>
            {last ? 'Finish' : i === 0 ? 'Show me around' : 'Next'}
          </button>
          <button type="button" onClick={() => onEnd(true)} className="ml-auto py-2 text-[11px] text-dim underline decoration-line underline-offset-4 hover:text-[#5ef2ff]">
            Ask a question
          </button>
        </div>
      </section>
    </>
  )
}
