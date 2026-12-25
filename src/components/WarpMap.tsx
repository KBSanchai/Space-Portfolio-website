import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { chapters } from '../data/chapters'
import { keysBusy } from '../lib/cinema'
import { sound } from '../lib/sound'
import { worldGlow } from '../lib/wormhole'

type Props = {
  active: number
  onWarp: (index: number) => void
  onOpenChange: (open: boolean) => void
}

const pad = (n: number) => String(n).padStart(2, '0')

// One stop per chapter, in % of the chart: `wide` for desktops (left to right),
// `tall` for phones (top to bottom). `orb` is the world's look, `size` its scale.
type Stop = { wide: [number, number]; tall: [number, number]; size: number; orb: string; ring?: boolean }
const stops: Stop[] = [
  { wide: [8, 66], tall: [22, 6], size: 0.55, orb: 'radial-gradient(circle at 32% 28%, #e8e2d6, #7d7a78 45%, #1c1c22 85%)' },
  { wide: [20, 26], tall: [78, 18.5], size: 0.85, orb: 'radial-gradient(circle at 32% 28%, #ffd08a, #e2521c 42%, #2a0a06 88%)' },
  { wide: [32, 66], tall: [22, 31], size: 0.95, orb: 'radial-gradient(circle at 32% 28%, #d8f0ff, #2f7fd0 38%, #1f6a4a 58%, #04142a 90%)' },
  { wide: [44, 26], tall: [78, 43.5], size: 0.7, orb: 'radial-gradient(circle at 40% 35%, #ffe6ff, #b45cf0 38%, #3a1d7a 70%, #0a0620 95%)' },
  { wide: [56, 66], tall: [22, 56], size: 0.8, ring: true, orb: 'linear-gradient(168deg, #f0c89a 12%, #c26a3a 34%, #fff1dc 46%, #8a3d2b 62%, #2a1008 92%)' },
  { wide: [68, 26], tall: [78, 68.5], size: 0.9, orb: 'radial-gradient(circle at 32% 28%, #e4ffd0, #4f9a4a 40%, #1f5a3a 62%, #06181c 92%)' },
  { wide: [80, 66], tall: [22, 81], size: 0.5, orb: 'radial-gradient(circle, #ffffff 12%, #ffe9a8 40%, #b98a3a 90%)' },
  { wide: [92, 26], tall: [78, 93.5], size: 0.75, orb: 'radial-gradient(circle, #000 56%, #fff0d0 60%, #ff8a3d 70%, transparent 100%)' },
]

/** A smooth line through the first `count` stops. */
function route(key: 'wide' | 'tall', count: number) {
  return stops.slice(0, count).reduce((d, s, i, a) => {
    const [x, y] = s[key]
    if (i === 0) return `M${x} ${y}`
    const [px, py] = a[i - 1][key]
    const c = key === 'wide' ? `${(px + x) / 2} ${py} ${(px + x) / 2} ${y}` : `${px} ${(py + y) / 2} ${x} ${(py + y) / 2}`
    return `${d} C${c} ${x} ${y}`
  }, '')
}

// A star chart of the whole journey: pick a world, and a wormhole takes the ship there.
// Opens from the header, the phone button, or the M key.
export function WarpMap({ active, onWarp, onOpenChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const phoneButton = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  const show = useCallback(() => {
    const d = dialog.current
    if (!d || d.open) return
    sound.blip(560)
    d.showModal()
    // Start on the world you're at, so the Tab key goes on from there.
    d.querySelector<HTMLElement>('[aria-current]')?.focus()
    setOpen(true)
    onOpenChange(true)
  }, [onOpenChange])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'm' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (dialog.current?.open) return dialog.current.close()
      if (phoneButton.current?.closest('[inert]') || keysBusy(e.target)) return
      show()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [show])

  const pick = (i: number) => {
    dialog.current?.close()
    onWarp(i)
  }

  return (
    <>
      <button
        type="button"
        data-tour="map"
        onClick={show}
        aria-haspopup="dialog"
        aria-keyshortcuts="M"
        className="fixed top-14 right-8 z-30 hidden h-9 items-center gap-2 text-[11px] tracking-[0.25em] uppercase transition-colors hover:text-flare lg:flex"
      >
        <span className="text-flare" aria-hidden="true">✦</span>
        Warp map
        <span className="rounded-xs border border-line px-1.5 text-[10px] tracking-normal text-dim">M</span>
      </button>
      <button
        ref={phoneButton}
        type="button"
        data-tour="map"
        onClick={show}
        aria-haspopup="dialog"
        className="warp-button fixed bottom-16 left-4 z-30 flex h-10 items-center gap-2 rounded-full border border-flare/50 bg-void/75 px-4 text-[10px] tracking-[0.2em] uppercase backdrop-blur-sm lg:hidden"
      >
        <span className="text-flare" aria-hidden="true">✦</span>
        Map
      </button>

      {/* Outside #root, so clicks on the chart never reach the 3D scene behind it. */}
      {createPortal(
        <dialog
          ref={dialog}
          aria-labelledby="warp-title"
          onClose={() => {
            setOpen(false)
            onOpenChange(false)
          }}
          className="warp-map m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto overscroll-contain bg-void/85 p-0 backdrop-blur-xl text-ink backdrop:bg-transparent"
        >
          <div className="dossier-grid flex min-h-full flex-col px-4 pt-5 pb-4 sm:px-8 lg:pt-8 lg:pb-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] tracking-[0.3em] text-flare uppercase">Navigation</p>
                <h2 id="warp-title" className="mt-1 font-display text-2xl font-extrabold tracking-tight lg:text-4xl">
                  Warp map
                </h2>
                <p className="mt-1 text-xs text-dim">Pick a world to open a wormhole to it.</p>
              </div>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close warp map"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-dim transition-colors hover:border-flare hover:text-flare"
              >
                ✕
              </button>
            </div>

            <nav aria-label="Warp map" className="relative mt-3 min-h-[34rem] flex-1 lg:min-h-[26rem]">
              {(['wide', 'tall'] as const).map((k) => (
                <svg
                  key={k}
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className={`absolute inset-0 h-full w-full ${k === 'wide' ? 'hidden lg:block' : 'lg:hidden'}`}
                >
                  <path d={route(k, stops.length)} fill="none" stroke="#ece7dc" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 7" vectorEffect="non-scaling-stroke" />
                  <path d={route(k, active + 1)} fill="none" stroke="#ff8a3d" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                </svg>
              ))}
              <ol>
                {chapters.map((c, i) => {
                  const s = stops[i]
                  const here = i === active
                  const right = s.tall[0] > 50
                  const at = {
                    '--wx': `${s.wide[0]}%`,
                    '--wy': `${s.wide[1]}%`,
                    '--ty': `${s.tall[1]}%`,
                    '--tx': `calc(${right ? 100 - s.tall[0] : s.tall[0]}% - 1.5rem)`,
                  } as CSSProperties
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => pick(i)}
                        aria-current={here ? 'location' : undefined}
                        style={at}
                        className={`warp-stop group absolute top-(--ty) flex -translate-y-1/2 items-center gap-3 lg:top-(--wy) lg:right-auto lg:left-(--wx) lg:w-36 lg:-translate-x-1/2 lg:gap-2 lg:text-center ${
                          // Top-row labels sit above their world, clear of the route line.
                          s.wide[1] < 50 ? 'lg:-translate-y-[calc(100%-2rem)] lg:flex-col-reverse' : 'lg:-translate-y-8 lg:flex-col'
                        } ${
                          right ? 'right-(--tx) flex-row-reverse text-right' : 'left-(--tx) text-left'
                        }`}
                      >
                        <span className="relative grid size-12 shrink-0 place-items-center lg:size-16" aria-hidden="true">
                          {here && <span className="absolute inset-0 rounded-full border border-flare" />}
                          {here && open && <span className="warp-here absolute inset-0 rounded-full border border-flare" />}
                          <span
                            className="relative block rounded-full transition-transform duration-300 group-hover:scale-125 group-focus-visible:scale-125"
                            style={{ width: `${s.size * 72}%`, height: `${s.size * 72}%`, background: s.orb, boxShadow: `0 0 22px ${worldGlow[i]}66` }}
                          >
                            {s.ring && (
                              <span className="absolute top-1/2 left-1/2 h-[45%] w-[175%] -translate-1/2 -rotate-12 rounded-[50%] border-2 border-[#d9b08a]/70" />
                            )}
                          </span>
                        </span>
                        <span className="block">
                          <span className="block text-[10px] tracking-[0.2em] uppercase">
                            <span className="text-flare tabular-nums">{pad(i)}</span> <span className="text-dim">{c.kicker}</span>
                          </span>
                          <span className="mt-0.5 block font-display text-sm leading-tight font-bold transition-colors group-hover:text-flare lg:text-base">
                            {c.title}
                          </span>
                          {here && <span className="mt-1 block text-[10px] text-flare">You are here</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </nav>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  )
}
