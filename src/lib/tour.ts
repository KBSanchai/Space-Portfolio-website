// The guide's tour: the page (GuideTour) says which thing in the scene to point
// at; the 3D side (TourProbe) reports where it is on screen every frame, and the
// robot (GuideBot) looks at it. No three.js imports.

export type Spot = 'drone' | 'crystals' | 'moons' | 'station' | 'blackHole'

export const tour = {
  spot: null as Spot | null,
  /** The spot on screen, in CSS pixels. `on`: it's in view. */
  at: { x: 0, y: 0, r: 0, on: false },
  /** Where the robot looks (null = at the pointer). */
  look: null as { x: number; y: number } | null,
  /** -1..1: how hard it leans into its flight. */
  lean: 0,
  rest() {
    tour.spot = null
    tour.at.on = false
    tour.look = null
    tour.lean = 0
  },
}
