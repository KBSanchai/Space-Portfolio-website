// 3D download progress, shared without importing three.js: the 3D scene is
// loaded lazily, and the launch loader must not pull it into the first download.
// Written by the scene (from drei's useProgress), read by the Loader.
export const loadProgress = { active: false, loaded: 0, total: 0 }
