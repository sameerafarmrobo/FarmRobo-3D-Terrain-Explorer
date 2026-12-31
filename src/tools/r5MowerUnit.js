import { R5 } from '../explorer/model/r5Parts.js'

// Stubble mower of the R5, in the frame of its front tool mount: origin on the ground below the
// brackets, +X forward, +Y up, +Z the robot's right. Metres.
//
// There is no CAD of this mower and it is not the R1V2's (that one hangs on the rear hitch). Published:
// cutting width 610 mm, total length and width with the robot 1590 x 730 mm. All other sizes are
// PROVISIONAL, read from photos.

export const R5_CUT_WIDTH = 0.61
/** PLACEHOLDER: height the flails leave stubble at. */
export const R5_CUT_HEIGHT = 0.03

export const PIVOT = [-0.003, 0.262] // upper bolt of the brackets: the mower swings about it
export const ROTOR = { x: 0.27, y: 0.15, r: 0.12 } // r: tip of the flails
export const MOTOR = { x: 0.025, y: 0.325 }
export const WHEEL = { x: 0.47, r: 0.04, z: { right: 0.42, left: -0.455 } } // gauge wheels at the front corners

/** Balance springs: from the hook plates of the hood to the lift arms. */
export const SPRING = { hood: [0.432 - R5.mount.x, 0.418], arm: [0.045, 0.3], z: 0.125 }

const REACH = Math.hypot(WHEEL.x - PIVOT[0], PIVOT[1])
const DRAWN = Math.atan2(-PIVOT[1], WHEEL.x - PIVOT[0])
const ANGLE = { min: -0.22, max: 0.75 } // rad, PLACEHOLDER for the travel of the lift

/** Where the mechanism is now. Mutable, changes every frame. */
export const r5MowerPose = { angle: 0 } // rad the mower is swung up from level

/** lift: how far (m) the gauge wheels must run above level ground under the robot. */
export function stepR5Mower({ lift }) {
  const angle = Math.asin(Math.max(-1, Math.min(1, (lift - PIVOT[1]) / REACH))) - DRAWN
  r5MowerPose.angle = Math.max(ANGLE.min, Math.min(ANGLE.max, angle))
}

/** A point of the mower after swinging by `angle`. */
export function swung([x, y], angle) {
  const [dx, dy] = [x - PIVOT[0], y - PIVOT[1]]
  return [PIVOT[0] + dx * Math.cos(angle) - dy * Math.sin(angle), PIVOT[1] + dx * Math.sin(angle) + dy * Math.cos(angle)]
}
