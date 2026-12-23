import { useEffect, useRef, useState } from 'react'
import { SCAN_COUNT, SCAN_MS, scan, useScan } from '../lib/scan'
import { ending, scans } from '../data/scans'
import { chapters } from '../data/chapters'
import { cinema } from '../lib/cinema'
import { scrollState } from '../lib/scrollState'
import { sound } from '../lib/sound'

const here = () => Math.round(scrollState.progress * (SCAN_COUNT - 1))

/** Keys shouldn't scan while typing, or behind a dialog, popup or cinematic. */
const busy = (t: EventTarget | null) =>
  cinema.get().active ||
  !!document.querySelector('dialog[open], :popover-open') ||
  (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))

function begin() {
  sound.blip(420)
  scan.start(here())
}

// Hold S, or tap the button, to scan the world in the current chapter.
export function ScanMode() {
  const { phase, chapter, found } = useScan()
  const frame = useRef<HTMLDivElement>(null)
  const pct = useRef<HTMLSpanElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const entry = scans[chapter]
  const [tab, setTab] = useState<'world' | 'story'>('world')
  const complete = found.size >= SCAN_COUNT

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && scan.get().phase !== 'idle') return scan.close()
      if (e.key.toLowerCase() !== 's' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (root.current?.closest('[inert]') || busy(e.target)) return
      if (scan.get().phase === 'done') scan.close()
      else begin()
    }
    const up = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 's') scan.release()
    }
    const blur = () => scan.release()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    // The 3D scene listens for presses on the whole page: keep presses on this
    // panel from also reaching the station or black hole behind it.
    const stop = (e: Event) => e.stopPropagation()
    const el = root.current
    el?.addEventListener('pointerdown', stop)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      el?.removeEventListener('pointerdown', stop)
      scan.close()
    }
  }, [])

  // Drive the scan and keep the frame on its world.
  useEffect(() => {
    if (phase === 'idle') return
    document.documentElement.dataset.scanning = 'on'
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(now - last, 100)
      last = now
      // Flying on to another chapter, or a cinematic, ends the scan.
      if (here() !== scan.get().chapter || cinema.get().active) return scan.close()
      if (scan.get().phase === 'scanning') {
        scan.progress = Math.min(1, scan.progress + dt / SCAN_MS)
        if (pct.current) pct.current.textContent = `Scanning ${Math.round(scan.progress * 100)}%`
        if (scan.progress >= 1) {
          sound.blip(990)
          setTab('world')
          scan.finish()
        }
      }
      const { x, y, r } = scan.target
      const w = window.innerWidth
      const h = window.innerHeight
      if (frame.current && r > 0) {
        const half = Math.min(Math.max(r * 1.25, 36), Math.min(w, h) * 0.42)
        const cx = Math.min(Math.max(x, half + 8), w - half - 8)
        const cy = Math.min(Math.max(y, half + 72), h - half - 40)
        frame.current.style.width = frame.current.style.height = `${half * 2}px`
        frame.current.style.transform = `translate(${cx - half}px, ${cy - half}px)`
        frame.current.style.opacity = '1'
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      delete document.documentElement.dataset.scanning
    }
  }, [phase])

  const corner = 'absolute h-5 w-5 border-[#5ef2ff]'
  // The card goes on the side the chapter's text isn't.
  const side = chapters[chapter].align === 'right' ? 'lg:left-[14vw] lg:right-auto' : 'lg:right-8 lg:left-auto'

  return (
    <div ref={root} data-needs-3d>
      {phase !== 'idle' && (
        <div ref={frame} aria-hidden="true" className="pointer-events-none fixed top-0 left-0 z-20 opacity-0">
          <span className={`${corner} top-0 left-0 border-t-2 border-l-2`} />
          <span className={`${corner} top-0 right-0 border-t-2 border-r-2`} />
          <span className={`${corner} bottom-0 left-0 border-b-2 border-l-2`} />
          <span className={`${corner} right-0 bottom-0 border-r-2 border-b-2`} />
          <span
            ref={pct}
            className="absolute top-full left-1/2 mt-2 -translate-x-1/2 bg-void/70 px-2 py-0.5 text-[10px] tracking-[0.2em] whitespace-nowrap text-[#5ef2ff] uppercase tabular-nums"
          >
            {phase === 'done' ? 'Scan complete' : 'Scanning 0%'}
          </span>
        </div>
      )}

      <div role="status">
        {phase === 'done' && (
          <section
            data-lenis-prevent
            tabIndex={0}
            aria-label={`Scan result: ${entry.name}`}
            className={`dossier-body fixed inset-x-4 bottom-16 z-30 rounded-sm border border-[#5ef2ff]/40 bg-void/90 p-5 backdrop-blur-sm max-h-[46svh] overflow-y-auto overscroll-contain lg:bottom-16 lg:max-h-[calc(100svh-9rem)] lg:w-88 ${side}`}
          >
            <div className="sticky -top-5 -mx-5 -mt-5 flex items-start justify-between gap-4 bg-void/95 px-5 pt-5 pb-2">
              <div>
                <p className="text-[10px] tracking-[0.25em] text-[#5ef2ff] uppercase">
                  Fictional log · part {chapter + 1} of {SCAN_COUNT}
                </p>
                <h3 className="mt-1 font-display text-xl font-bold">{entry.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => scan.close()}
                aria-label="Close scan"
                className="-mt-2 -mr-2 grid h-10 w-10 place-items-center text-dim hover:text-flare"
              >
                ✕
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              {(['world', 'story'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                  className={`h-9 flex-1 rounded-xs border text-[10px] tracking-[0.2em] uppercase transition-colors ${
                    tab === t
                      ? 'border-[#5ef2ff] bg-[#5ef2ff]/15 text-[#5ef2ff]'
                      : 'border-line text-dim hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            {tab === 'world' ? (
              <>
                <dl className="mt-3 space-y-1.5 text-[11px]">
                  {[
                    ['Planet type', entry.type],
                    ['Atmosphere', entry.atmosphere],
                    ['Inhabitants', entry.people],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 border-b border-line pb-1.5">
                      <dt className="shrink-0 text-dim">{label}</dt>
                      <dd className="text-right">{value}</dd>
                    </div>
                  ))}
                </dl>
                <h4 className="mt-4 text-[10px] tracking-[0.2em] text-[#5ef2ff] uppercase">How they live</h4>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink/85">{entry.life}</p>
              </>
            ) : (
              <>
                <p className="mt-4 text-[13px] leading-relaxed text-ink/85">{entry.story}</p>
                {complete && (
                  <p className="mt-3 border-l-2 border-flare pl-3 text-[13px] leading-relaxed text-ink">{ending}</p>
                )}
              </>
            )}
            <p className="mt-3 text-[10px] tracking-[0.2em] text-dim uppercase">
              {complete ? 'Every world scanned' : `${found.size} of ${SCAN_COUNT} worlds scanned`}
            </p>
          </section>
        )}
      </div>

      {phase !== 'done' && (
        <button
          type="button"
          onClick={() => (phase === 'idle' ? begin() : scan.close())}
          aria-label={phase === 'idle' ? `Scan this world. ${found.size} of ${SCAN_COUNT} scanned` : 'Cancel scan'}
          aria-keyshortcuts="S"
          className="fixed right-4 bottom-16 z-30 flex h-10 items-center gap-2 rounded-full border border-[#5ef2ff]/50 bg-void/75 px-4 text-[10px] tracking-[0.2em] text-ink uppercase backdrop-blur-sm transition-colors hover:border-[#5ef2ff] hover:text-[#5ef2ff] lg:right-8 lg:bottom-20"
        >
          <span className="text-[#5ef2ff]" aria-hidden="true">
            ⌖
          </span>
          {phase === 'idle' ? 'Scan' : 'Cancel'}
          <span className="text-dim tabular-nums">
            {found.size}/{SCAN_COUNT}
          </span>
          <span className="hidden rounded-xs border border-line px-1.5 text-dim lg:inline">Hold S</span>
        </button>
      )}
    </div>
  )
}
