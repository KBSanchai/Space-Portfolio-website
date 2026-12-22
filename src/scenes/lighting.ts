import * as THREE from 'three'

// Direction *towards* the sun. Ahead-left and above, so planets on either side of
// the flight path show a lit face and a crescent terminator.
export const SUN_DIR = new THREE.Vector3(-0.75, 0.32, -1).normalize()

// Worlds fade into the dark between these view distances, so only the
// current chapter's world reads clearly.
export const FADE_NEAR = 120
export const FADE_FAR = 230

// uFadeOpen (0..1) switches the fade off: the black hole collapse needs every
// world visible as it falls in from far away. Each material using this adds
// `...fadeUniform()` to its uniforms; Swallow drives the value.
export const distanceFadeGLSL = /* glsl */ `
  uniform float uFadeOpen;
  float distanceFade(float d) {
    return mix(1.0 - smoothstep(${FADE_NEAR.toFixed(1)}, ${FADE_FAR.toFixed(1)}, d), 1.0, uFadeOpen);
  }
`
export const fadeUniform = () => ({ uFadeOpen: { value: 0 } })
