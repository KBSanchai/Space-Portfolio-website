import { useEffect, useRef } from 'react'
import { cinema, keysBusy } from '../lib/cinema'
import { gravity, useGravity } from '../lib/gravity'
import { sound } from '../lib/sound'

const INTERACTIVE = 'a, button, summary, [role="button"], input, textarea, select, label, dialog, [popover], [data-guide]'

const toggle = (on: boolean) => {
  if (on === gravity.get().on) return
  sound.blip(on ? 220 : 160)
  gravity.toggle(on)
}

/** The Spacetime button, its G key, and clicks that drop stars on the grid. */
export function Spacetime() {
  const { on, drops } = useGravity()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (keysBusy(e.target)) return
      if (e.key === 'Escape') return toggle(false)
      if (e.key.toLowerCase() !== 'g' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (root.current?.closest('[inert]') || document.documentElement.dataset.warping) return
      toggle(!gravity.get().on)
    }
    window.addEventListener('keydown', key)
    // Presses on the button shouldn't also reach the 3D scene behind it.
    const stop = (e: Event) => e.stopPropagation()
    const el = root.current
    el?.addEventListener('pointerdown', stop)
    return () => {
      window.removeEventListener('keydown', key)
      el?.removeEventListener('pointerdown', stop)
      gravity.toggle(false)
    }
  }, [])

  useEffect(() => {
    if (!on) return
    document.documentElement.dataset.spacetime = 'on'
    let press: { x: number; y: number } | null = null
    const down = (e: PointerEvent) => {
      const x = (e.clientX / innerWidth) * 2 - 1
      const y = 1 - (e.clientY / innerHeight) * 2
      const free = e.isPrimary && e.button === 0 && !(e.target as Element).closest?.(INTERACTIVE) && !gravity.busyAt?.(x, y)
      press = free ? { x: e.clientX, y: e.clientY } : null
    }
    // A real click only: not a drag, a scroll, or the end of a text selection.
    const click = (e: MouseEvent) => {
      const p = press
      press = null
      if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8 || getSelection()?.toString()) return
      gravity.drop((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
      sound.blip(120)
    }
    // Cinematics and wormhole trips take over the view, so clear it away.
    const off = cinema.subscribe(() => cinema.get().active && gravity.toggle(false))
    const mo = new MutationObserver(() => document.documentElement.dataset.warping && gravity.toggle(false))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-warping'] })
    window.addEventListener('pointerdown', down, { capture: true })
    window.addEventListener('click', click)
    return () => {
      off()
      mo.disconnect()
      window.removeEventListener('pointerdown', down, { capture: true })
      window.removeEventListener('click', click)
      delete document.documentElement.dataset.spacetime
    }
  }, [on])

  return (
    <div ref={root}>
      <button
        type="button"
        data-tour="spacetime"
        onClick={() => toggle(!on)}
        aria-pressed={on}
        aria-label="Bend spacetime"
        aria-keyshortcuts="G"
        className={`fixed top-14 right-84 z-30 hidden h-9 items-center gap-2 text-[11px] tracking-[0.25em] uppercase transition-colors hover:text-flare lg:flex ${on ? 'text-flare' : ''}`}
      >
        <span className="tracking-normal text-flare" aria-hidden="true">▦</span>
        Spacetime
        <span className="rounded-xs border border-line px-1.5 text-[10px] tracking-normal text-dim">G</span>
      </button>
      <button
        type="button"
        data-tour="spacetime"
        onClick={() => toggle(!on)}
        aria-pressed={on}
        aria-label="Bend spacetime"
        className={`warp-button fixed bottom-16 left-41 z-30 grid h-10 w-12 place-items-center rounded-full border border-flare/50 text-sm backdrop-blur-sm lg:hidden ${
          on ? 'bg-flare text-void' : 'bg-void/75 text-flare'
        }`}
      >
        ▦
      </button>
      <p
        role="status"
        key={`${on}-${drops > 0}`}
        className={on ? 'spacetime-note pointer-events-none fixed left-4 right-24 bottom-30 lg:right-4 z-30 mx-auto w-fit max-w-sm rounded-sm border border-line bg-void/80 px-4 py-2 text-center text-[11px] leading-relaxed lg:bottom-8 lg:max-w-2xl' : 'sr-only'}
      >
        {on && (drops ? 'Einstein’s idea: mass bends space, and moving things follow the bend.' : 'Click or tap anywhere to drop a star. Watch the rocks curve around it.')}
      </p>
    </div>
  )
}
