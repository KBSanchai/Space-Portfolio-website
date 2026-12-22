import type { RefObject } from 'react'

// 3D labels (drei <Html>) render into the fixed canvas wrapper. Without this they
// would be mounted into the scrolling page root (the canvas's event source) and
// scroll away with the page.
export const labelLayer = { current: null } as unknown as RefObject<HTMLElement>

// 3D labels drift with the camera, so they can end up on top of page UI (the
// chapter menu, buttons). These checks let a label hide while it overlaps.
const cache = new Map<string, { at: number; rects: DOMRect[] }>()

/** 0 when the label overlaps anything matching `selector`, otherwise 1. */
export function clearOf(el: HTMLElement, selector: string, pad = 12) {
  const now = performance.now()
  let entry = cache.get(selector)
  // Re-measure a few times a second: page UI moves with scrolling.
  if (!entry || now - entry.at > 150) {
    const rects = [...document.querySelectorAll<HTMLElement>(selector)]
      .map((n) => n.getBoundingClientRect())
      // Hidden (display:none) elements have empty boxes, e.g. the menu on phones.
      .filter((r) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight)
    entry = { at: now, rects }
    cache.set(selector, entry)
  }
  if (!entry.rects.length) return 1
  const r = el.getBoundingClientRect()
  const hit = entry.rects.some(
    (u) => r.left < u.right + pad && r.right > u.left - pad && r.bottom > u.top - pad && r.top < u.bottom + pad,
  )
  return hit ? 0 : 1
}

/** 0 when the label overlaps the fixed chapter menu (desktop), otherwise 1. */
export const clearOfNav = (el: HTMLElement) => clearOf(el, 'nav[aria-label="Chapters"]', 16)
