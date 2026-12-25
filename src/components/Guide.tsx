import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { findTopic, greeting, GUIDE_NAME, topics, tourStops, type GuideAction, type Topic } from '../data/guide'
import { keysBusy } from '../lib/cinema'
import { prefersReducedMotion } from '../lib/scrollState'
import { sound } from '../lib/sound'
import { SceneBoundary } from './SceneBoundary'
import { GuideTour } from './GuideTour'
import { Transmission } from './StationChat'

const GuideBot = lazy(() => import('../scenes/GuideBot'))

const SEEN = 'sanchai-guide'
const LOST = `I only know how the ship works. If it's about the pilot, the Station AI can answer.`

type Props = { entered: boolean; scene3d: boolean; goTo: (chapter: number) => void; onAction: (action: GuideAction) => void }

const hasPart = (name: string) => [...document.querySelectorAll(`[data-tour="${name}"]`)].some((el) => el.getClientRects().length)

/** The robot's face, for before it loads and for devices without 3D. */
const Face = () => (
  <svg viewBox="0 0 48 48" className="h-3/5 w-3/5" aria-hidden="true">
    <path d="M24 6c10 0 17 7 17 17s-7 19-17 19S7 33 7 23 14 6 24 6Z" fill="#11151f" stroke="#5ef2ff" strokeWidth="1.5" />
    <circle cx="24" cy="23" r="6" fill="none" stroke="#5ef2ff" strokeWidth="2.5" />
    <circle cx="24" cy="23" r="1.8" fill="#5ef2ff" />
  </svg>
)

/** Rivet: click the robot and it flies around the site explaining what's what. It also answers questions. */
export function Guide({ entered, scene3d, goTo, onAction }: Props) {
  const [open, setOpen] = useState(false)
  const [touring, setTouring] = useState(false)
  const [talking, setTalking] = useState(false)
  const [topic, setTopic] = useState<Topic | null>(null)
  const [lost, setLost] = useState(false)
  const [draft, setDraft] = useState('')
  const [said, setSaid] = useState(false)
  const [hint, setHint] = useState(false)
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const advance = useRef(() => {})
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const [still] = useState(prefersReducedMotion)
  const list = useMemo(() => topics.filter((t) => scene3d || !t.needs3d), [scene3d])
  const stops = useMemo(
    () => tourStops.filter((t) => (scene3d || !t.needs3d) && (!t.target || t.chapter !== undefined || hasPart(t.target))),
    // Which parts are on screen depends on its size: look again for each tour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene3d, touring],
  )
  const onReady = useCallback(() => setReady(true), [])

  const say = (t: Topic | null, notFound = false) => {
    setSaid(false)
    setTopic(t)
    setLost(notFound)
    panel.current?.scrollTo({ top: 0 })
  }
  const toggle = useCallback((next: boolean) => {
    setOpen(next)
    setHint(false)
    if (next) {
      setSaid(false)
      setTopic(null)
      setLost(false)
      try {
        localStorage.setItem(SEEN, '1')
      } catch {
        /* private mode: the hint just shows again next time */
      }
    }
    sound.blip(next ? 700 : 420)
  }, [])

  const startTour = useCallback(() => {
    toggle(true) // also remembers that they've met
    setOpen(false)
    setTalking(false)
    setTouring(true)
  }, [toggle])
  const endTour = useCallback(
    (ask: boolean) => {
      setTouring(false)
      setTalking(false)
      if (ask) toggle(true)
      else button.current?.focus({ preventScroll: true })
    },
    [toggle],
  )
  const press = useCallback(() => {
    if (touring) advance.current()
    else if (open) toggle(false)
    else startTour()
  }, [touring, open, toggle, startTour])

  // H does the same as clicking it, Esc closes it (before Esc reaches anything else).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open && !document.querySelector('dialog[open], :popover-open')) {
        e.stopImmediatePropagation()
        toggle(false)
        button.current?.focus()
      }
      if (e.key.toLowerCase() !== 'h' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (keysBusy(e.target) || root.current?.closest('[inert]')) return
      if (document.documentElement.dataset.warping || document.documentElement.dataset.scanning) return
      press()
    }
    window.addEventListener('keydown', key, { capture: true })
    return () => window.removeEventListener('keydown', key, { capture: true })
  }, [open, toggle, press])

  // Presses here shouldn't also reach the 3D scene behind.
  useEffect(() => {
    const stop = (e: Event) => e.stopPropagation()
    const el = root.current
    el?.addEventListener('pointerdown', stop)
    return () => el?.removeEventListener('pointerdown', stop)
  }, [])

  // Introduce itself once, after the drone hunt's hint has gone.
  useEffect(() => {
    if (!entered) return
    try {
      if (localStorage.getItem(SEEN)) return
    } catch {
      /* private mode */
    }
    const show = setTimeout(() => setHint(true), 11000)
    const hide = setTimeout(() => setHint(false), 21000)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [entered])

  const act = (action: GuideAction) => {
    toggle(false)
    onAction(action)
  }
  const next = topic && list[(list.indexOf(topic) + 1) % list.length]
  const chip = 'rounded-full border px-3 py-1.5 text-[11px] transition-colors'

  return (
    <div ref={root} data-guide className="guide">
      {open && (
        <section
          ref={panel}
          data-lenis-prevent
          aria-label={`${GUIDE_NAME}, the ship's guide`}
          className="guide-panel fixed inset-x-3 bottom-49 z-30 max-h-[calc(100svh-17rem)] overflow-y-auto overscroll-contain rounded-sm border border-[#5ef2ff]/40 bg-void/95 p-5 backdrop-blur-sm sm:left-auto sm:w-96 lg:right-34 lg:bottom-34 lg:max-h-[calc(100svh-15rem)]"
        >
          <div className="flex items-center justify-between gap-4">
            <p className="text-[10px] tracking-[0.25em] text-[#5ef2ff] uppercase">{GUIDE_NAME} · ship guide</p>
            <button type="button" onClick={() => toggle(false)} aria-label="Close the guide" className="-my-2 -mr-2 grid h-10 w-10 place-items-center text-dim hover:text-flare">
              ✕
            </button>
          </div>
          {topic && <h2 className="font-display text-xl font-bold">{topic.title}</h2>}
          {/* Read out whole, not letter by letter. */}
          <p role="status" className="sr-only">
            {topic ? `${topic.text} ${topic.how ?? ''}` : lost ? LOST : greeting}
          </p>
          <p aria-hidden="true" className="mt-2 text-[13px] leading-relaxed text-ink/90">
            <Transmission key={topic?.id ?? String(lost)} text={topic?.text ?? (lost ? LOST : greeting)} onDone={() => setSaid(true)} />
          </p>
          {topic?.how && (
            <p aria-hidden="true" className={`mt-3 border-l-2 border-flare pl-3 text-[13px] leading-relaxed transition-opacity duration-500 ${said ? 'opacity-100' : 'opacity-0'}`}>
              {topic.how}
            </p>
          )}

          {topic ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {topic.action && (
                <button type="button" onClick={() => act(topic.action!.run)} className={`${chip} border-flare bg-flare font-semibold text-void hover:bg-transparent hover:text-flare`}>
                  {topic.action.label}
                </button>
              )}
              <button type="button" onClick={() => say(null)} className={`${chip} border-line hover:border-[#5ef2ff] hover:text-[#5ef2ff]`}>
                All topics
              </button>
              {next && (
                <button type="button" onClick={() => say(next)} className={`${chip} border-line hover:border-[#5ef2ff] hover:text-[#5ef2ff]`}>
                  Next: {next.title}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={startTour} className={`${chip} border-flare bg-flare font-semibold text-void hover:bg-transparent hover:text-flare`}>
                Show me around
              </button>
              {lost && (
                <button type="button" onClick={() => act('station')} className={`${chip} border-flare text-flare hover:bg-flare hover:text-void`}>
                  Ask the Station AI
                </button>
              )}
              {list.map((t) => (
                <button key={t.id} type="button" onClick={() => say(t)} className={`${chip} border-[#5ef2ff]/35 hover:border-[#5ef2ff] hover:text-[#5ef2ff]`}>
                  {t.title}
                </button>
              ))}
            </div>
          )}

          <form
            className="mt-4 flex gap-2 border-t border-line pt-4"
            onSubmit={(e) => {
              e.preventDefault()
              const q = draft.trim()
              if (!q) return
              const t = findTopic(q, list)
              say(t, !t)
              setDraft('')
              sound.blip(t ? 820 : 300)
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Ask the guide"
              placeholder="What is spacetime?"
              autoComplete="off"
              maxLength={120}
              className="min-w-0 flex-1 rounded-full border border-line bg-transparent px-4 py-2 text-base text-ink placeholder:text-dim focus:border-[#5ef2ff] focus:outline-none sm:text-[13px]"
            />
            <button type="submit" disabled={!draft.trim()} className="rounded-full bg-[#5ef2ff] px-4 text-[11px] font-semibold tracking-[0.15em] text-void uppercase disabled:opacity-40">
              Ask
            </button>
          </form>
        </section>
      )}

      {touring && <GuideTour robot={button} stops={stops} goTo={goTo} advance={advance} onTalking={setTalking} onEnd={endTour} />}
      {hint && !open && !touring && (
        <p className="guide-hint pointer-events-none fixed right-24 bottom-34 z-30 w-44 rounded-sm rounded-br-none border border-[#5ef2ff]/40 bg-void/90 px-3 py-2 text-[11px] leading-relaxed lg:right-34 lg:bottom-44">
          I'm {GUIDE_NAME}. New here? Click me and I'll show you around.
        </p>
      )}
      <button
        ref={button}
        type="button"
        onClick={press}
        aria-label={`${GUIDE_NAME}, the ship's guide: ${touring ? 'next stop' : open ? 'close' : 'take the tour'}`}
        aria-keyshortcuts="H"
        className={`guide-bot fixed right-3 bottom-28 z-30 grid h-20 w-20 place-items-center rounded-full lg:right-7 lg:bottom-32 lg:h-26 lg:w-26 ${touring ? 'is-touring' : ''}`}
      >
        {(!ready || broken) && <Face />}
        {entered && scene3d && !broken && (
          <span className="absolute inset-0">
            <SceneBoundary onError={() => setBroken(true)}>
              <Suspense fallback={null}>
                <GuideBot talking={touring ? talking : open && !said} still={still} onReady={onReady} />
              </Suspense>
            </SceneBoundary>
          </span>
        )}
        <span className="absolute bottom-0 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 text-[10px] tracking-[0.2em] whitespace-nowrap uppercase lg:flex">
          Guide <span className="rounded-xs border border-line bg-void/70 px-1 tracking-normal text-dim">H</span>
        </span>
      </button>
    </div>
  )
}
