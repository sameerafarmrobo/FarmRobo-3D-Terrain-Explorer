import { createStore } from '../sim/simStore.js'
import { LOW_PIN } from './hitch.js'
import { toolMotion } from './toolMotion.js'

// The two cultivators: measurements read from Cultivator_Blade.stp and Cultivator_Duck_Foot.stp, in
// metres, in the frame of the converted models: origin on the lower hitch pin, -X backwards, +Y up,
// +Z the robot's right. Both hang on the same lifting frame: four parallel arms with the lift
// actuator between them, its motor end on the lower arms and its rod on the upper ones.

const ARM = 0.41 // parallel arms, pin to pin
const SPREAD = 0.2 // upper above lower arm pins
const EYE_LOW = 0.04 // actuator eyes along the arms, from the front pins
const EYE_HIGH = 0.37
/** Arm angles the actuator (369 to 508 mm between its eyes) can hold, with some margin at the top. */
const ANGLE = { min: -0.095, max: 0.75 }

/**
 *   front   lower front arm pin
 *   bottom  lowest edge of the ground tools, arms level as in the CAD
 *   shanks  z of the legs that go through the soil
 *   points  x, z of the ground tools' middle, and halfWidth of each
 *   depth   PLACEHOLDER: working depth, not confirmed
 */
export const CULTIVATORS = {
  blade: {
    label: 'Blade', url: '/models/cultivator-blade.glb', front: [-0.1234, -0.015], bottom: -0.398, depth: 0.05,
    shanks: [-0.1775, 0.1775], points: [{ x: -0.6, z: 0, halfWidth: 0.3 }],
  },
  duckFoot: {
    label: 'Duck Foot', url: '/models/cultivator-duck-foot.glb', front: [-0.087, -0.025], bottom: -0.389, depth: 0.08,
    shanks: [-0.225, 0, 0.225], points: [{ x: -0.51, z: 0, halfWidth: 0.075 }, { x: -0.61, z: -0.225, halfWidth: 0.075 }, { x: -0.61, z: 0.225, halfWidth: 0.075 }],
  },
}

/** Setting chosen in the tool panel. */
export const cultivator = createStore({ type: 'blade' })
export const cultivatorNow = () => CULTIVATORS[cultivator.get().type]

const actuatorAt = (angle) => {
  const x = -(EYE_HIGH - EYE_LOW) * Math.cos(angle)
  const y = SPREAD + (EYE_HIGH - EYE_LOW) * Math.sin(angle)
  return { angle: Math.atan2(y, x), length: Math.hypot(x, y) }
}
const DRAWN = actuatorAt(0)

/** Where the mechanism is now. Mutable, changes every frame. */
export const cultivatorPose = {
  angle: 0, // rad the arms point up from level
  back: 0, // m the rear part has moved from its place in the CAD
  up: 0,
  eye: [0, 0], // m the actuator's motor end has moved
  actuator: 0, // rad
  length: DRAWN.length, // m between the actuator eyes
  depth: 0,
}

/** lift: how far (m) the tool must run above level ground under the robot. */
export function stepCultivator({ lift, engaged }) {
  const { bottom, depth } = cultivatorNow()
  const p = cultivatorPose
  p.depth += ((engaged ? depth : 0) - p.depth) * (1 - Math.exp(-toolMotion.dt * 7))
  const up = lift - p.depth - (LOW_PIN[1] + bottom)
  p.angle = Math.max(ANGLE.min, Math.min(ANGLE.max, Math.asin(Math.max(-1, Math.min(1, up / ARM)))))
  const c = Math.cos(p.angle)
  const s = Math.sin(p.angle)
  p.back = ARM * (1 - c)
  p.up = ARM * s
  p.eye = [EYE_LOW * (1 - c), EYE_LOW * s]
  const now = actuatorAt(p.angle)
  p.actuator = now.angle - DRAWN.angle
  p.length = now.length
}
