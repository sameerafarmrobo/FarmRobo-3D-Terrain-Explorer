import { ACTUATOR_HOLE_TOP, LOW_PIN } from './hitch.js'

// Three-row seeder: measurements read from seeder.stp, in metres, in the frame of the converted
// model: origin on the lower hitch pin, -X backwards, +Y up, +Z the robot's right.

export const SEEDER_URL = '/models/seeder.glb'

export { LOW_PIN as SEEDER_MOUNT }

export const HINGE = { x: -0.155, y: 0.337 } // rod the frame swings on
export const AXLE = { x: -0.7671, y: 0.401 } // of the planting wheels, frame raised as drawn
export const EYE_FRONT = { x: ACTUATOR_HOLE_TOP[0], y: ACTUATOR_HOLE_TOP[1] } // lift actuator, robot end: top of the hitch mast
const EYE_ROD = { x: -0.0742, y: 0.7591 } // lift actuator, frame end, as drawn
const DISC_RADIUS = 0.21 // rolls on the soil; only the beaks go in
const BEAKS = 7
const FIRST_BEAK = (140 * Math.PI) / 180 // direction of one beak in the CAD
const MAX_LOWERED = 1.05 // rad; beyond this the actuator rod would leave its tube
export const SEED_ROWS = [-0.4572, 0, 0.4572]

const PITCH = (2 * Math.PI) / BEAKS
const ARM = Math.hypot(AXLE.x - HINGE.x, AXLE.y - HINGE.y)
const DRAWN = Math.atan2(AXLE.y - HINGE.y, HINGE.x - AXLE.x)
/** How far the frame is lowered on level ground: the seed boxes stand upright there. */
export const LEVEL = DRAWN + Math.asin((LOW_PIN[1] + HINGE.y - DISC_RADIUS) / ARM)
const REACH = Math.hypot(EYE_ROD.x - EYE_FRONT.x, EYE_ROD.y - EYE_FRONT.y)

/** Where the mechanism is now. Mutable, changes every frame. */
export const seederPose = {
  lowered: 0, // rad the frame is swung down from the raised position of the CAD
  roll: 0, // rad, planting wheels
  planted: 0, // beaks per wheel that reached the bottom this frame
  actuator: 0, // rad
  stretch: 1, // length between the actuator eyes / length as drawn
}

const beakCount = () => Math.floor((FIRST_BEAK + seederPose.lowered + seederPose.roll + Math.PI / 2) / -PITCH)

/** lift: how far (m) the wheels must run above level ground under the robot; step: metres driven. */
export function stepSeeder({ lift, step, engaged }) {
  const before = beakCount()
  const drop = LOW_PIN[1] + HINGE.y - (DISC_RADIUS + lift)
  const lowered = DRAWN + Math.asin(Math.max(-1, Math.min(1, drop / ARM)))
  seederPose.lowered = Math.max(0, Math.min(MAX_LOWERED, lowered))
  if (engaged) seederPose.roll -= step / DISC_RADIUS
  seederPose.planted = engaged ? Math.max(0, Math.min(2, beakCount() - before)) : 0

  const c = Math.cos(seederPose.lowered)
  const s = Math.sin(seederPose.lowered)
  const x = EYE_ROD.x - HINGE.x
  const y = EYE_ROD.y - HINGE.y
  const dx = HINGE.x + x * c - y * s - EYE_FRONT.x
  const dy = HINGE.y + x * s + y * c - EYE_FRONT.y
  seederPose.actuator = Math.atan2(dy, dx) - Math.atan2(EYE_ROD.y - EYE_FRONT.y, EYE_ROD.x - EYE_FRONT.x)
  seederPose.stretch = Math.hypot(dx, dy) / REACH
}

/** Distance (m) of the wheel axle behind the hitch plate, negative as in the tool frame. */
export const axleX = () => LOW_PIN[0] + HINGE.x - ARM * Math.cos(DRAWN - seederPose.lowered)
