import { useEffect, useRef } from 'react'

const INTERACTIVE = 'a, button, summary, [role="button"], input, textarea, select, label'

// Custom cursor: a dot that tracks the pointer exactly and a ring that trails
// behind it. The ring swells over anything clickable (links, buttons, and 3D
// moons, which set body[data-cursor="hover"]) and squeezes on press.
// Only on devices with a real mouse; touch screens keep their default behaviour.
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    if (!fine.matches) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.documentElement.classList.add('custom-cursor')

    const target = { x: innerWidth / 2, y: innerHeight / 2 }
    const pos = { ...target }
    let visible = false
    let raf = 0

    const setState = (el: Element | null) => {
      const hover = !!el?.closest(INTERACTIVE) || document.body.dataset.cursor === 'hover'
      ring.current?.classList.toggle('is-hover', hover)
      dot.current?.classList.toggle('is-hover', hover)
    }

    const onMove = (e: PointerEvent) => {
      target.x = e.clientX
      target.y = e.clientY
      if (!visible) {
        visible = true
        pos.x = target.x
        pos.y = target.y
        dot.current?.classList.add('is-visible')
        ring.current?.classList.add('is-visible')
      }
      if (dot.current) dot.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`
      setState(e.target as Element)
      // Modal dialogs and popovers sit in the browser's top layer, above anything we
      // can draw, so hand back the native cursor while one is open.
      const topLayer = !!document.querySelector('dialog[open], :popover-open')
      document.documentElement.classList.toggle('custom-cursor', !topLayer)
      dot.current?.classList.toggle('is-hidden', topLayer)
      ring.current?.classList.toggle('is-hidden', topLayer)
    }
    const onLeave = () => {
      visible = false
      dot.current?.classList.remove('is-visible')
      ring.current?.classList.remove('is-visible')
    }
    const onDown = () => ring.current?.classList.add('is-down')
    const onUp = () => ring.current?.classList.remove('is-down')

    const tick = () => {
      // Ease the ring toward the pointer (snaps straight there with reduced motion).
      const k = reduced ? 1 : 0.18
      pos.x += (target.x - pos.x) * k
      pos.y += (target.y - pos.y) * k
      if (ring.current) ring.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    // The 3D moons toggle body[data-cursor]; reflect that without a pointer move.
    const mo = new MutationObserver(() => setState(null))
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-cursor'] })

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      mo.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.documentElement.classList.remove('custom-cursor')
    }
  }, [])

  return (
    <>
      <div ref={ring} className="cursor-ring" aria-hidden="true">
        <span />
      </div>
      <div ref={dot} className="cursor-dot" aria-hidden="true">
        <span />
      </div>
    </>
  )
}
