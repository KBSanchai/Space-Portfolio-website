import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
// The 3D scene (three.js, ~1 MB of script) loads in parallel with the page,
// so the launch screen's text shows without waiting for it.
const Universe = lazy(() => import('./scenes/Universe').then((m) => ({ default: m.Universe })))
import { Loader } from './components/Loader'
import { SceneBoundary } from './components/SceneBoundary'
import { hasWebGL } from './lib/webgl'
import { Header } from './components/Header'
import { ChapterNav } from './components/ChapterNav'
import { Telemetry } from './components/Telemetry'
import { ChapterSection } from './chapters/ChapterSection'
import { ProjectDialog } from './components/ProjectDialog'
import { chapters } from './data/chapters'
import { profile } from './data/profile'
import { prefersReducedMotion, scrollState } from './lib/scrollState'
import { sound } from './lib/sound'
import { Cursor } from './components/Cursor'
import { BeaconHuntOverlay } from './components/BeaconHunt'
import { reward } from './lib/beacons'
import { cinema } from './lib/cinema'
import { collapse } from './lib/collapse'
import { CinemaOverlay } from './components/CinemaOverlay'
import { StationChat } from './components/StationChat'
import { ScanMode } from './components/ScanMode'


export default function App() {
  const [reducedMotion] = useState(prefersReducedMotion)
  const [entered, setEntered] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const [active, setActive] = useState(0)
  // No WebGL (or the scene crashed): skip the 3D universe, keep the content.
  const [scene3d, setScene3d] = useState(hasWebGL)
  // Lets CSS hide 3D-only UI (the drone hunt) when there's no scene.
  useEffect(() => {
    document.documentElement.dataset.scene = scene3d ? 'on' : 'off'
  }, [scene3d])
  const [seen, setSeen] = useState<Set<number>>(() => new Set())
  const lenis = useRef<Lenis | null>(null)
  const sections = useRef<(HTMLElement | null)[]>([])
  // Scroll position at which each chapter is centred on screen. The flight path
  // reaches chapter i's waypoint exactly there, whatever the section heights.
  const anchors = useRef<number[]>([])

  // Smooth scrolling (native scroll when reduced motion is on).
  useEffect(() => {
    document.documentElement.classList.add('is-locked')
    window.scrollTo(0, 0)

    const measure = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const n = sections.current.length
      anchors.current = sections.current.map((el, i) => {
        if (!el) return 0
        if (i === 0) return 0
        if (i === n - 1) return max
        // Centre the section; if it is taller than the screen, line up its top
        // instead, so the title is visible when the ship arrives.
        const a =
          el.offsetHeight > window.innerHeight
            ? el.offsetTop
            : el.offsetTop + el.offsetHeight / 2 - window.innerHeight / 2
        return Math.min(Math.max(a, 0), max)
      })
    }
    const toProgress = (y: number) => {
      const a = anchors.current
      const n = a.length
      if (n < 2) return 0
      if (y <= a[0]) return 0
      for (let i = 0; i < n - 1; i++) {
        if (y <= a[i + 1]) {
          const span = a[i + 1] - a[i]
          return (i + (span > 0 ? (y - a[i]) / span : 1)) / (n - 1)
        }
      }
      return 1
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)

    const update = () => {
      scrollState.progress = toProgress(window.scrollY)
    }

    if (reducedMotion) {
      window.addEventListener('scroll', update, { passive: true })
      return () => {
        window.removeEventListener('scroll', update)
        ro.disconnect()
      }
    }

    const l = new Lenis({ lerp: 0.08, wheelMultiplier: 0.9 })
    l.stop()
    l.on('scroll', (e: Lenis) => {
      scrollState.progress = toProgress(e.scroll)
      scrollState.velocity = e.velocity
    })
    let raf = 0
    const loop = (t: number) => {
      l.raf(t)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    lenis.current = l
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      l.destroy()
      lenis.current = null
    }
  }, [reducedMotion])

  // Chime when the ship arrives at a new chapter (not on the very first one).
  const lastChime = useRef(0)
  useEffect(() => {
    if (!entered || active === lastChime.current) return
    lastChime.current = active
    sound.chime(active)
  }, [active, entered])

  // Track which chapter is in the middle of the screen. Measured from the
  // sections' positions (not IntersectionObserver entry order, which can leave
  // the wrong chapter marked after a fast jump across several chapters).
  useEffect(() => {
    let raf = 0
    const check = () => {
      raf = 0
      const mid = window.innerHeight / 2
      const i = sections.current.findIndex((s) => {
        if (!s) return false
        const r = s.getBoundingClientRect()
        return r.top <= mid && r.bottom > mid
      })
      if (i < 0) return
      setActive(i)
      setSeen((prev) => (prev.has(i) ? prev : new Set(prev).add(i)))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const handleEnter = (withSound: boolean) => {
    sound.setEnabled(withSound)
    setSoundOn(withSound)
    document.documentElement.classList.remove('is-locked')
    lenis.current?.start()
    // Let the loader slide away before the first chapter text arrives.
    setTimeout(() => setEntered(true), reducedMotion ? 0 : 500)
  }

  const toggleSound = () => {
    const next = !soundOn
    sound.setEnabled(next)
    setSoundOn(next)
    if (next) sound.blip(660)
  }

  const onDialogChange = useCallback((open: boolean) => {
    if (open) lenis.current?.stop()
    else if (document.documentElement.classList.contains('is-locked') === false) lenis.current?.start()
  }, [])

  const goTo = useCallback(
    (i: number) => {
      sound.blip(520 + i * 60)
      const y = anchors.current[i]
      if (y === undefined) return
      if (lenis.current) lenis.current.scrollTo(y, { duration: 2.2 })
      else window.scrollTo({ top: y })
    },
    [],
  )

  // Cinematics hold the camera: pause scrolling until they end.
  useEffect(
    () =>
      cinema.subscribe(() => {
        if (cinema.get().active) lenis.current?.stop()
        else if (!document.documentElement.classList.contains('is-locked')) lenis.current?.start()
      }),
    [],
  )

  // Clicking the black hole swallows everything: while the screen is dark,
  // jump straight back to chapter 00.
  useEffect(
    () =>
      collapse.on((e) => {
        if (e !== 'black') return
        if (lenis.current) lenis.current.scrollTo(0, { immediate: true, force: true })
        else window.scrollTo({ top: 0 })
        scrollState.progress = 0
      }),
    [],
  )

  // Beacon Hunt reward: fly to the final chapter, then summon the UFO.
  const activeRef = useRef(active)
  activeRef.current = active
  useEffect(() => {
    let timer = 0
    const off = reward.on((e) => {
      if (e !== 'request') return
      const last = chapters.length - 1
      const already = activeRef.current === last
      goTo(last)
      clearTimeout(timer)
      timer = window.setTimeout(() => reward.summon(), already ? 400 : 2700)
    })
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [goTo])

  return (
    <>
      {scene3d ? (
        <SceneBoundary onError={() => setScene3d(false)}>
          <Suspense fallback={null}>
            <Universe entered={entered} reducedMotion={reducedMotion} />
          </Suspense>
        </SceneBoundary>
      ) : (
        <div className="static-sky" aria-hidden="true" />
      )}
      <div className="vignette" />
      <div className="grain" />

      <Loader onEnter={handleEnter} reducedMotion={reducedMotion} skipAssets={!scene3d} />

      <div data-hud inert={!entered} className={`transition-opacity duration-1000 ${entered ? 'opacity-100' : 'opacity-0'}`}>
        <Header soundOn={soundOn} onToggleSound={toggleSound} onHome={() => goTo(0)} />
        <ChapterNav active={active} onSelect={goTo} />
        <Telemetry />
        {scene3d && <ScanMode />}

        {/* Scroll hint */}
        <div
          className={`fixed bottom-8 left-1/2 z-30 hidden -translate-x-1/2 flex-col items-center gap-3 text-[10px] tracking-[0.3em] text-dim uppercase transition-opacity duration-700 lg:flex ${
            active === 0 ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden="true"
        >
          Scroll
          <span className="h-10 w-px bg-gradient-to-b from-ink to-transparent" />
        </div>

        {/* Contact links */}
        <ul className="fixed right-8 bottom-8 z-30 hidden gap-6 text-[11px] tracking-[0.2em] uppercase lg:flex">
          {profile.links.map((l) => (
            <li key={l.label}>
              <a href={l.href} target="_blank" rel="noreferrer" className="text-dim transition-colors hover:text-flare">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <ProjectDialog onOpenChange={onDialogChange} />
      <StationChat onOpenChange={onDialogChange} />
      {scene3d && <BeaconHuntOverlay entered={entered} />}
      <CinemaOverlay />
      <Cursor />

      <main inert={!entered} className="relative z-10">
        {chapters.map((c, i) => (
          <ChapterSection
            key={c.id}
            ref={(el) => {
              sections.current[i] = el
            }}
            chapter={c}
            index={i}
            visible={entered && (seen.has(i) || active === i)}
          />
        ))}
      </main>
    </>
  )
}
