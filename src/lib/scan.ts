import { useSyncExternalStore } from 'react'
import { chapters } from '../data/chapters'

// Scan mode: hold S (or tap the Scan button) to scan the current chapter's
// world and read a few facts. The 3D side (ScanProbe) writes `target` every
// frame; the DOM overlay reads it. No three.js imports.

export const SCAN_COUNT = chapters.length
export const SCAN_MS = 1500
const KEY = 'sanchai-scans'

type Phase = 'idle' | 'scanning' | 'done'
type State = { phase: Phase; chapter: number; found: ReadonlySet<number> }

function load(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n) && n >= 0 && n < SCAN_COUNT) : []
  } catch {
    return []
  }
}

let state: State = { phase: 'idle', chapter: 0, found: new Set(load()) }
const subs = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  subs.forEach((f) => f())
}

export const scan = {
  /** On-screen position of the world being scanned, in pixels. */
  target: { x: 0, y: 0, r: 0 },
  /** 0..1 while scanning, 1 when done. */
  progress: 0,

  get: () => state,
  start(chapter: number) {
    scan.progress = 0
    set({ phase: 'scanning', chapter })
  },
  /** Letting go early cancels; a finished scan stays open. */
  release() {
    if (state.phase === 'scanning') scan.close()
  },
  finish() {
    if (state.phase !== 'scanning') return
    scan.progress = 1
    const found = new Set([...state.found, state.chapter])
    try {
      localStorage.setItem(KEY, JSON.stringify([...found]))
    } catch {
      /* private mode: progress just isn't kept */
    }
    set({ phase: 'done', found })
  },
  close() {
    if (state.phase === 'idle') return
    scan.progress = 0
    set({ phase: 'idle' })
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

export const useScan = () => useSyncExternalStore(scan.subscribe, scan.get)
