import { useEffect, useRef } from 'react'
import { scrollState } from '../lib/scrollState'

// Small HUD readout driven by scroll. Writes to the DOM directly to avoid re-renders.
export function Telemetry() {
  const alt = useRef<HTMLSpanElement>(null)
  const vel = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    let shownVel = 0
    const tick = () => {
      shownVel += (Math.abs(scrollState.velocity) * 0.9 - shownVel) * 0.08
      if (alt.current) alt.current.textContent = Math.round(scrollState.progress * 384400).toLocaleString('en-US').padStart(7, '0')
      if (vel.current) vel.current.textContent = (7.8 + shownVel).toFixed(1)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div
      className="fixed bottom-8 left-8 z-30 hidden flex-col gap-1 text-[10px] tracking-[0.2em] text-dim uppercase tabular-nums lg:flex"
      aria-hidden="true"
    >
      <span>
        DIST <span ref={alt} className="text-ink">0000000</span> km
      </span>
      <span>
        VEL <span ref={vel} className="text-ink">7.8</span> km/s
      </span>
    </div>
  )
}
