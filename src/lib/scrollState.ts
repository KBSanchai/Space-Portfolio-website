// Shared, mutable scroll state read by the 3D scene every frame.
// Kept outside React so scrolling never causes re-renders.
export const scrollState = {
  progress: 0, // 0 → 1 over the whole page
  velocity: 0, // Lenis velocity, roughly px per frame
  warp: 0, // 1 on a wormhole trip: full speed whatever the scroll does
  speed: 0, // smoothed 0 → 1 flight speed (set by the flight rig; drives warp, FOV, sound)
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
