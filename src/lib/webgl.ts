/** True when this browser can create a WebGL context (the 3D universe needs one). */
export function hasWebGL() {
  // ?no3d forces the lightweight text-only version (handy on weak devices, and for testing).
  if (new URLSearchParams(location.search).has('no3d')) return false
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
