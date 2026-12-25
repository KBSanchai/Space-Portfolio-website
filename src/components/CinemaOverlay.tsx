import { useEffect, useRef, useState } from 'react'
import { useCinema } from '../lib/cinema'

// Screen layer for cinematic moments: letterbox bars, a typed caption, and
// full-screen flashes. While a cinematic is active the page UI fades out
// (body.cinematic, see index.css).
export function CinemaOverlay() {
  const { active, caption, flashId, flashColor, flashStrength, black } = useCinema()

  useEffect(() => {
    document.body.classList.toggle('cinematic', active)
  }, [active])

  // Type the caption out, one character at a time.
  const [typed, setTyped] = useState('')
  useEffect(() => {
    if (!caption) {
      setTyped('')
      return
    }
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setTyped(caption.slice(0, i))
      if (i >= caption.length) window.clearInterval(id)
    }, 38)
    return () => window.clearInterval(id)
  }, [caption])

  // Replay the flash animation each time a new flash is fired.
  const flash = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = flash.current
    if (!el || flashId === 0) return
    el.animate([{ opacity: flashStrength }, { opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.2,.7,.3,1)' })
  }, [flashId, flashStrength])

  return (
    <div className="pointer-events-none fixed inset-0 z-40" aria-hidden={!active && !caption}>
      <div className={`absolute inset-0 bg-black transition-opacity duration-[900ms] ease-in ${black ? 'opacity-100' : 'opacity-0'}`} />
      <div ref={flash} className="absolute inset-0 opacity-0 mix-blend-screen" style={{ background: flashColor }} />
      <div className={`letterbox letterbox-top ${active ? 'is-on' : ''}`} />
      <div className={`letterbox letterbox-bottom ${active ? 'is-on' : ''}`}>
        <p
          role="status"
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-[11px] tracking-[0.25em] sm:tracking-[0.45em] text-[#5ef2ff] uppercase sm:text-xs"
        >
          {typed}
          {caption && typed.length < caption.length && <span className="animate-pulse">▍</span>}
        </p>
      </div>
    </div>
  )
}
