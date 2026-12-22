import { useSyncExternalStore } from 'react'

// Which project panel is open. Shared by the 3D moons (inside the Canvas)
// and the DOM (project list + detail dialog) without prop drilling.
let current: string | null = null
const listeners = new Set<() => void>()

export const projectStore = {
  open(id: string) {
    current = id
    listeners.forEach((l) => l())
  },
  close() {
    current = null
    listeners.forEach((l) => l())
  },
  get: () => current,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useOpenProject() {
  return useSyncExternalStore(projectStore.subscribe, projectStore.get)
}
