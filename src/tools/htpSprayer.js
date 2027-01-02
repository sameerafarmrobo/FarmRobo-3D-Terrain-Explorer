import { createStore } from '../sim/simStore.js'
import { LOW_PIN } from './hitch.js'

// HTP Adjustable Sprayer: measurements read from HTP-Adjustable.stp, in metres.
// "Tool points" are in the frame of the converted model: origin on the lower hitch pin,
// midway between the uprights; -X backwards, +Y up, +Z the robot's right.

export const MODEL_URL = '/models/htp-adjustable.glb'

/** Lower hitch pin on the robot, in the ToolMount frame. */
export const MOUNT = LOW_PIN

/** Each arm turns about the axis of its toothed disc, 18 degrees per tooth. */
export const ARM_STEP = 18
export const ARM_MAX = 90 // 0 = horizontal, 90 = vertical with the long end up
const PIVOT = { x: -0.2627, y: 0.863, z: 0.325 }

/**
 * Travel of the 40 mm tube in the 50 mm mast from the position drawn in the CAD: down until
 * just above the mast, up while both clamps still hold it. PLACEHOLDER for the real limits.
 */
export const HEIGHT = { min: -0.15, max: 0.2 }

const DEG = Math.PI / 180

/** What the user asked for. */
export const sprayer = createStore({ arms: 0, height: 0 })
/** Where the mechanism is now; moves towards the settings. Mutable, changes every frame. */
export const sprayerPose = { arms: 0, height: 0, loose: 0 }

const towards = (from, to, step) => (Math.abs(to - from) <= step ? to : from + Math.sign(to - from) * step)

/** Moves the mechanism; clamps are released before the tube slides. Returns true if it moved. */
export function stepSprayer(dt) {
  const goal = sprayer.get()
  const { arms, height, loose } = sprayerPose
  const sliding = height !== goal.height
  sprayerPose.loose = towards(loose, sliding ? 1 : 0, dt * 4)
  sprayerPose.arms = towards(arms, goal.arms, dt * 45)
  if (sprayerPose.loose === 1) sprayerPose.height = towards(height, goal.height, dt * 0.15)
  return arms !== sprayerPose.arms || height !== sprayerPose.height || loose !== sprayerPose.loose
}

/** Tool point of a spot on an arm, given where it is in the CAD (horizontal arms). side: 1 right, -1 left. */
export function armPoint(side, x, y, zOut) {
  const a = sprayerPose.arms * DEG
  const up = y - PIVOT.y
  const out = zOut - PIVOT.z
  return [
    x,
    PIVOT.y + sprayerPose.height + up * Math.cos(a) + out * Math.sin(a),
    side * (PIVOT.z + out * Math.cos(a) - up * Math.sin(a)),
  ]
}

/** Direction the nozzles point: down with horizontal arms, outwards with vertical ones. */
export function sprayDirection(side) {
  const a = sprayerPose.arms * DEG
  return [0, -Math.cos(a), side * Math.sin(a)]
}
/** Direction out of the open inner end of a spray bar. */
export function barEndDirection(side) {
  const a = sprayerPose.arms * DEG
  return [0, -Math.sin(a), -side * Math.cos(a)]
}
export const armRotation = (side) => -side * sprayerPose.arms * DEG

/** Nozzle outlets: side and distance from the middle, arms horizontal. */
export const NOZZLES = [
  ...[0.1925, 0.4675, 0.7855].map((z) => ({ side: 1, z })),
  ...[0.1925, 0.4955, 0.7885].map((z) => ({ side: -1, z })),
]
export const NOZZLE = { x: -0.356, y: 0.72 }
export const nozzlePoint = ({ side, z }) => armPoint(side, NOZZLE.x, NOZZLE.y, z)

/** Middle of the four bolts under the pump unit, on the face it stands on, and their distance from it. */
export const PUMP_BOLTS = { x: 0.073, y: 0.61, z: -0.019, along: 0.0575, across: 0.053 }

/** Connections found in the CAD model. */
export const PORTS = {
  pumpOut: { 1: [0.123, 0.729, -0.256], '-1': [0.023, 0.729, -0.256] }, // one outlet per arm
  pumpIn: [0.073, 0.626, -0.243],
  filterIn: [-0.027, 0.295, -0.179],
  filterOut: [-0.188, 0.296, -0.179],
}
export const barEnd = (side) => armPoint(side, -0.284, 0.782, 0.161)
