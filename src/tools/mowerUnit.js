import { ACTUATOR_HOLE_LOW, LOW_PIN } from './hitch.js'

// Stubble mower: measurements read from Stubble Mower.stp, in metres, in the frame of the
// converted model: origin on the lower hitch pin, -X backwards, +Y up, +Z the robot's right.

export const MOWER_URL = '/models/stubble-mower.glb'

const ARM = 0.375 // parallel arms, pin to pin
const DRAWN = 0.2407 // rad the arms point up from level in the CAD
export const ROTOR_X = -0.6069 // axis of the flail rotor, arms as drawn
export const ROLLER = { x: -0.8069, bottom: -0.2222, radius: 0.045 } // rolls on the ground, arms as drawn
/** Height the flails leave stubble at with the skids in the drawn position (they can be bolted higher). */
export const CUT_HEIGHT = 0.014
export const CUT_HALF_WIDTH = 0.32
export const EYE_FRONT = { x: ACTUATOR_HOLE_LOW[0], y: ACTUATOR_HOLE_LOW[1] } // lift actuator, robot end: a hole of the hitch mast
const EYE_ROD = { x: -0.3052, y: 0.1447 } // lift actuator, housing end, arms as drawn
/** Arm angles the actuator can hold: rod just inside its tube, and fully retracted (369 mm, as on the rotavator). */
const ANGLE = { min: -0.2, max: 0.385 }
export const PIVOTS = { front: [[-0.069, 0.185], [-0.069, -0.015]], rear: [[-0.4332, 0.2744], [-0.4332, 0.0744]] }

const REACH = Math.hypot(EYE_ROD.x - EYE_FRONT.x, EYE_ROD.y - EYE_FRONT.y)

/** Where the mechanism is now. Mutable, changes every frame. */
export const mowerPose = {
  angle: DRAWN, // rad the arms point up from level
  turn: 0, // the same, from the position in the CAD
  back: 0, // m the housing has moved from its place in the CAD (negative = backwards)
  up: 0,
  actuator: 0, // rad
  stretch: 1, // length between the actuator eyes / length as drawn
}

/** lift: how far (m) the tool must run above level ground under the robot. */
export function stepMower({ lift }) {
  const up = lift - (LOW_PIN[1] + ROLLER.bottom)
  const p = mowerPose
  const sine = Math.sin(DRAWN) + up / ARM
  p.angle = Math.max(ANGLE.min, Math.min(ANGLE.max, Math.asin(Math.max(-1, Math.min(1, sine)))))
  p.turn = p.angle - DRAWN
  p.back = ARM * (Math.cos(DRAWN) - Math.cos(p.angle))
  p.up = ARM * (Math.sin(p.angle) - Math.sin(DRAWN))
  const dx = EYE_ROD.x + p.back - EYE_FRONT.x
  const dy = EYE_ROD.y + p.up - EYE_FRONT.y
  p.actuator = Math.atan2(dy, dx) - Math.atan2(EYE_ROD.y - EYE_FRONT.y, EYE_ROD.x - EYE_FRONT.x)
  if (p.actuator > Math.PI) p.actuator -= 2 * Math.PI
  if (p.actuator < -Math.PI) p.actuator += 2 * Math.PI
  p.stretch = Math.hypot(dx, dy) / REACH
}
