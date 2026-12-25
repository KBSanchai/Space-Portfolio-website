import { useSyncExternalStore } from 'react'

// Cinematic moments: camera shake, a camera that turns to look at something,
// a slow zoom, letterbox bars, captions and screen flashes.
// The 3D side (camera rig, scenes) reads and writes the mutable fields every
// frame; the DOM overlay subscribes to `scene` changes. No three.js imports,
// so the page shell can use it without pulling in the 3D bundle.

type Scene = {
  /** Letterbox on, page UI hidden, scrolling paused. */
  active: boolean
  caption: string
  /** Bumped on every flash so the overlay can replay its animation. */
  flashId: number
  flashColor: string
  flashStrength: number
  /** Screen held fully dark. */
  black: boolean
}

let scene: Scene = { active: false, caption: '', flashId: 0, flashColor: '#ffffff', flashStrength: 0, black: false }
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export const cinema = {
  /** Camera shake "trauma", 0..1. Decays in the camera rig. */
  shake: 0,
  /** World point the camera turns toward while `on`. */
  focus: { on: false, x: 0, y: 0, z: 0 },
  /** Degrees to narrow the field of view (a slow push-in). */
  zoom: 0,

  kick(amount: number) {
    cinema.shake = Math.min(1, cinema.shake + amount)
  },
  look(on: boolean, x = 0, y = 0, z = 0) {
    cinema.focus.on = on
    cinema.focus.x = x
    cinema.focus.y = y
    cinema.focus.z = z
  },
  flash(color: string, strength: number) {
    scene = { ...scene, flashId: scene.flashId + 1, flashColor: color, flashStrength: strength }
    emit()
  },
  blackout(on: boolean) {
    if (scene.black === on) return
    scene = { ...scene, black: on }
    emit()
  },
  start() {
    if (scene.active) return
    scene = { ...scene, active: true }
    emit()
  },
  caption(text: string) {
    if (scene.caption === text) return
    scene = { ...scene, caption: text }
    emit()
  },
  end() {
    cinema.look(false)
    cinema.zoom = 0
    scene = { ...scene, active: false, caption: '', black: false }
    emit()
  },
  get: () => scene,
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

/** Shortcut keys shouldn't fire while typing, or behind a dialog, popup or cinematic. */
export const keysBusy = (t: EventTarget | null) =>
  scene.active ||
  !!document.querySelector('dialog[open], :popover-open') ||
  (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))

export function useCinema() {
  return useSyncExternalStore(cinema.subscribe, cinema.get)
}
