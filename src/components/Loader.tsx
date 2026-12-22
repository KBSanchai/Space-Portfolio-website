import { useEffect, useState } from 'react'
import { loadProgress } from '../lib/loadProgress'

const STATUS = ['Fuelling engines', 'Aligning star charts', 'Checking life support', 'All systems nominal']

type Props = {
  onEnter: (withSound: boolean) => void
  reducedMotion: boolean
  /** No 3D scene to wait for (WebGL unavailable). */
  skipAssets?: boolean
}

// Launch countdown: counts to 100, then asks how to enter.
export function Loader({ onEnter, reducedMotion, skipAssets = false }: Props) {
  const [value, setValue] = useState(0)
  const [ready, setReady] = useState(false)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const duration = reducedMotion ? 500 : 2600
    const start = performance.now()
    let fontsDone = false
    let raf = 0
    document.fonts.ready.then(() => (fontsDone = true))

    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - t, 3)
      // 3D models: real download progress. Give up waiting after 20 s so a slow
      // or failed download never traps the visitor on this screen.
      const { active, loaded, total } = loadProgress
      const timedOut = now - start > 20000
      const assetsDone = skipAssets || (!active && total > 0) || timedOut
      const assetFrac = total > 0 ? loaded / total : 0
      const v = Math.round(Math.min(eased, assetsDone ? 1 : assetFrac) * 100)
      // Hold at 99 until fonts and models are in, so the reveal is clean.
      const ready = fontsDone && assetsDone
      setValue(ready ? v : Math.min(v, 99))
      if (t >= 1 && ready) {
        setReady(true)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reducedMotion, skipAssets])

  const enter = (withSound: boolean) => {
    setLeaving(true)
    onEnter(withSound)
  }

  // Dev only (stripped from builds): ?shot skips this screen, for capturing the social preview image.
  useEffect(() => {
    if (import.meta.env.DEV && ready && new URLSearchParams(location.search).has('shot')) enter(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  const status = STATUS[Math.min(Math.floor((value / 100) * STATUS.length), STATUS.length - 1)]

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-void/85 px-4 backdrop-blur-[2px] transition-all duration-1000 ease-[cubic-bezier(.7,0,.2,1)] ${
        leaving ? 'pointer-events-none -translate-y-full opacity-0' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="Launch"
    >
      <p className="mb-6 text-[11px] tracking-[0.35em] text-dim uppercase">Sanchai — Mission Log</p>

      <div className="font-display text-[clamp(5rem,22vw,14rem)] leading-none font-extrabold tabular-nums">
        {String(value).padStart(3, '0')}
      </div>

      <div className="mt-8 h-px w-[min(320px,80vw)] bg-line">
        <div className="h-px bg-flare transition-[width] duration-100" style={{ width: `${value}%` }} />
      </div>

      <p className="mt-4 h-4 text-[11px] tracking-[0.25em] text-dim uppercase" aria-live="polite">
        {ready ? 'Ready for launch' : status}
      </p>

      <div
        className={`mt-12 flex flex-col items-center gap-5 transition-all duration-700 ${
          ready ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <div className="flex flex-wrap justify-center gap-3">
          <button
            onClick={() => enter(true)}
            disabled={!ready}
            className="rounded-full bg-ink px-7 py-3 text-xs font-medium tracking-[0.2em] text-void uppercase transition-colors hover:bg-flare"
          >
            Enter with sound
          </button>
          <button
            onClick={() => enter(false)}
            disabled={!ready}
            className="rounded-full border border-line px-7 py-3 text-xs tracking-[0.2em] text-ink uppercase transition-colors hover:border-ink"
          >
            Enter muted
          </button>
        </div>
        <p className="text-[11px] tracking-[0.2em] text-dim uppercase">Best with headphones</p>
      </div>
    </div>
  )
}
