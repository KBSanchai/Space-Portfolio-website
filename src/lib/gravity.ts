import { useSyncExternalStore } from 'react'

// Bend spacetime: a grid under the scene that sinks around anything heavy.
// Press G (or tap the button), then click to drop stars on it. The DOM side
// (Spacetime) queues drops; the 3D side (SpacetimeGrid) runs them.
// No three.js imports.

type State = { on: boolean; drops: number }
let state: State = { on: false, drops: 0 }
const subs = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  subs.forEach((f) => f())
}

export const gravity = {
  get: () => state,
  /** 0..1: how far the grid has faded in. */
  amount: 0,
  /** Screen points (-1..1) waiting to be turned into stars. */
  queue: [] as { x: number; y: number }[],
  /** Is something clickable (a drone, the black hole...) at this screen point? Set by the 3D side. */
  busyAt: null as ((x: number, y: number) => boolean) | null,

  toggle(on: boolean) {
    if (state.on === on) return
    gravity.queue.length = 0
    set({ on, drops: 0 })
  },
  drop(x: number, y: number) {
    gravity.queue.push({ x, y })
    set({ drops: state.drops + 1 })
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

export const useGravity = () => useSyncExternalStore(gravity.subscribe, gravity.get)
