import { ACTUATOR_HOLE_TOP, LOW_PIN, SHAFT_OUT } from './hitch.js'

// Rotavator: measurements read from Rotavator.stp, in metres, in the frame of the converted
// model: origin on the lower hitch pin, -X backwards, +Y up, +Z the robot's right.

export const ROTAVATOR_URL = '/models/rotavator.glb'

const ARM = 0.36 // parallel arms, pin to pin
const ROTOR = { y: -0.2066, radius: 0.1941 } // axis with the arms level, blade tips
const EYE_DRAWN = { x: -0.0334, y: 0.5545 } // lift actuator, robot end: drawn loose in the CAD
export const EYE_FRONT = { x: ACTUATOR_HOLE_TOP[0], y: ACTUATOR_HOLE_TOP[1] } // pinned to the top of the hitch mast (field photo)
const EYE_ROD = { x: -0.4446, y: 0.2665 } // lift actuator, rear plate end, arms level
/** Drive shaft: joint at the robot, and joint in front of the gearbox shaft with the arms level. */
export const JOINT_FRONT = [SHAFT_OUT[0] - 0.02, SHAFT_OUT[1]]
export const JOINT_REAR = [-0.372, 0.065]
/** Arm angles the actuator can hold: rod just inside its tube; at the top it could go a little further. */
const ANGLE = { min: -0.28, max: 0.6 }
/** PLACEHOLDER: working depth of the blades, not confirmed. The arms allow up to about 0.13 m. */
const DEPTH = 0.09

const REACH = Math.hypot(EYE_ROD.x - EYE_DRAWN.x, EYE_ROD.y - EYE_DRAWN.y)

/** Where the mechanism is now. Mutable, changes every frame. */
export const rotavatorPose = {
  angle: 0, // rad the arms point up from level
  back: 0, // m the rear part has moved from its place in the CAD
  up: 0,
  actuator: 0, // rad
  stretch: 1, // length between the actuator eyes / length as drawn
}

/** lift: how far (m) the tool must run above level ground under the robot. */
export function stepRotavator({ lift }) {
  const tipWhenLevel = LOW_PIN[1] + ROTOR.y - ROTOR.radius
  const up = lift - DEPTH - tipWhenLevel
  const p = rotavatorPose
  p.angle = Math.max(ANGLE.min, Math.min(ANGLE.max, Math.asin(Math.max(-1, Math.min(1, up / ARM)))))
  p.back = ARM * (1 - Math.cos(p.angle))
  p.up = ARM * Math.sin(p.angle)
  const dx = EYE_ROD.x + p.back - EYE_FRONT.x
  const dy = EYE_ROD.y + p.up - EYE_FRONT.y
  p.actuator = Math.atan2(dy, dx) - Math.atan2(EYE_ROD.y - EYE_DRAWN.y, EYE_ROD.x - EYE_DRAWN.x)
  if (p.actuator > Math.PI) p.actuator -= 2 * Math.PI
  if (p.actuator < -Math.PI) p.actuator += 2 * Math.PI
  p.stretch = Math.hypot(dx, dy) / REACH
}
