import { HITCH, R1, STRUT, WHEELS } from '../explorer/model/parts.js'
import { R5, R5_PUBLISHED } from '../explorer/model/r5Parts.js'

/**
 * Dimensions (metres) the vehicle simulation needs, taken from the R1V2 model so the
 * physics always matches what is drawn. Robot frame: forward +X, up +Y, right +Z,
 * origin on the ground midway between the axles.
 *
 * These are proportions of the 3D model, not confirmed engineering data. Speeds,
 * steering and suspension limits are placeholders in src/sim/vehicleConfig.js.
 */
export const SIM_ROBOT = {
  id: 'r1v2',
  name: 'R1V2',
  viewHeight: 0.65, // m above ground the follow camera looks at
  wheelRadius: R1.wheelRadius,
  wheelWidth: R1.wheelWidth,
  wheelBase: 2 * R1.wheelX,
  trackWidth: 2 * R1.wheelZ,
  strutLength: STRUT.length,

  /** Order: front left, front right, rear left, rear right. */
  wheelMounts: WHEELS.map(({ id, x, side }) => ({ id, position: [x, R1.wheelRadius, side * R1.wheelZ] })),

  /** Where tools are fitted (src/tools). x: origin of the tool frame, 1 cm ahead of the hitch pins. */
  rearHitch: { x: HITCH.x + 0.01 },
  toolX: HITCH.x + 0.01,

  /** Lowest solid points of the body, checked against rocks and ground. [x, y, z] */
  undersidePoints: [
    // Skid plate
    ...[-0.31, -0.155, 0, 0.155, 0.31].flatMap((x) => [-0.12, 0, 0.12].map((z) => [x, 0.17, z])),
    // Tube bumper: lowest line and front edge
    ...[-0.3, -0.15, 0, 0.15, 0.3].flatMap((z) => [[0.71, 0.303, z], [0.752, 0.345, z]]),
    // Rear hitch
    ...[-0.022, 0.09].flatMap((x) => [-0.066, 0.066].map((z) => [HITCH.x + x, HITCH.lowPin - 0.05, z])),
  ],
}

const T = R5.track
const trackWheel = (id, { x, r }, side) => ({ id, position: [x, r, side * T.z] })

/**
 * The same for the tracked R5. Its four "wheels" are the front and rear wheel of each track; the
 * rollers between them (`trackRollers`) carry the robot across bumps the wheels do not touch.
 */
export const SIM_R5 = {
  id: 'r5',
  name: 'R5',
  viewHeight: 0.3,
  tracked: true,
  wheelRadius: T.rear.r, // height of the axis the body tilts about
  wheelWidth: T.width,
  wheelBase: T.front.x - T.rear.x,
  trackWidth: 2 * T.z,
  wheelMounts: [trackWheel('frontLeft', T.front, -1), trackWheel('frontRight', T.front, 1), trackWheel('rearLeft', T.rear, -1), trackWheel('rearRight', T.rear, 1)],
  toolX: R5.mount.x, // the mower goes on the front mount, the sprayer behind the robot (r5SprayerUnit.js)
  trackRollers: { x: [-0.14, 0.02, 0.18], radius: T.front.r },
  undersidePoints: [
    ...[-0.36, -0.18, 0, 0.18, 0.36].flatMap((x) => [-0.12, 0, 0.12].map((z) => [x, R5_PUBLISHED.clearance, z])),
    ...[-0.12, 0.12].map((z) => [R5.bay.rear, R5.bay.bottom, z]),
    ...[-R5.mount.z, R5.mount.z].map((z) => [R5.mount.x, 0.15, z]),
  ],
}

export const SIM_ROBOTS = { r1v2: SIM_ROBOT, r5: SIM_R5 }
