// Water tank on the robot's rear deck. It belongs to the robot, not to the sprayer, so other
// sizes can be fitted without touching the sprayer. Robot frame, metres.

/**
 * PLACEHOLDER: only the capacity is confirmed (100 l standard, other sizes on request).
 * The outside dimensions are not: the footprint fills the deck between its rails and the
 * height follows from the volume. Replace with real sizes, or a CAD model, when available.
 */
const FOOTPRINT = { front: -0.165, back: -0.58, foot: 0.5, body: 0.62 } // foot: width between the side rails
const DECK_Y = 0.615
const STEP_Y = 0.715 // the body widens above the rails (0.709)
const FILL = 0.95 // share of the outside volume that holds water

export const STANDARD_LITRES = 100

export function tankSpec(litres = STANDARD_LITRES) {
  const { front, back, foot, body } = FOOTPRINT
  const length = front - back
  const volume = litres / 1000 / FILL
  const top = STEP_Y + Math.max(0.05, (volume - length * foot * (STEP_Y - DECK_Y)) / (length * body))
  return {
    litres, length, foot, body, top,
    x: (front + back) / 2,
    deckY: DECK_Y,
    stepY: STEP_Y,
    outlet: [back + 0.09, top, -0.2], // hose connection on top, as in the reference photo
  }
}
