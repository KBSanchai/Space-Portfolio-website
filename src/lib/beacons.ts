import { useSyncExternalStore } from 'react'
import { chapters } from '../data/chapters'

// Beacon Hunt: one hidden beacon per chapter. Found beacons are remembered on
// this device so a returning visitor keeps their progress.
export const BEACON_COUNT = chapters.length
const KEY = 'sanchai-beacons'

function load(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n) && n >= 0 && n < BEACON_COUNT) : []
  } catch {
    return []
  }
}

let found: ReadonlySet<number> = new Set(load())
let epoch = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...found]))
  } catch {
    /* private mode: progress just isn't kept */
  }
}

export const beacons = {
  get: () => found,
  has: (i: number) => found.has(i),
  find(i: number) {
    if (found.has(i)) return
    found = new Set([...found, i])
    save()
    emit()
  },
  /** Counts resets, so destroyed drones are rebuilt from scratch. */
  epoch: () => epoch,
  reset() {
    found = new Set()
    epoch++
    save()
    emit()
  },
  subscribe(f: () => void) {
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  },
}

export const useBeacons = () => useSyncExternalStore(beacons.subscribe, beacons.get)
export const useBeaconEpoch = () => useSyncExternalStore(beacons.subscribe, beacons.epoch)

// The Beacon Hunt reward (the UFO) summoning.
//   request(): someone wants to see it (last beacon found, or "Summon again").
//              App answers by flying to the last chapter, then calls summon().
//   summon():  the UFO scene starts its sequence (stamps a new id).
//   settled(): the UFO has finished its entrance.
type RewardEvent = 'request' | 'summon' | 'settled'
const rewardSubs = new Set<(e: RewardEvent) => void>()
let summonId = 0
export const reward = {
  request: () => rewardSubs.forEach((f) => f('request')),
  summon() {
    summonId++
    rewardSubs.forEach((f) => f('summon'))
  },
  settled: () => rewardSubs.forEach((f) => f('settled')),
  /** 0 until summoned this visit. */
  id: () => summonId,
  on(f: (e: RewardEvent) => void) {
    rewardSubs.add(f)
    return () => {
      rewardSubs.delete(f)
    }
  },
}
