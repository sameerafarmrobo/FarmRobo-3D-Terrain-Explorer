import { R1, STRUT, WHEELS } from '../explorer/model/parts.js'

/**
 * Dimensions (metres) the vehicle simulation needs, taken from the R1V2 model so the
 * physics always matches what is drawn. Robot frame: forward +X, up +Y, right +Z,
 * origin on the ground midway between the axles.
 *
 * These are proportions of the 3D model, not confirmed engineering data. Speeds,
 * steering and suspension limits are placeholders in src/sim/vehicleConfig.js.
 */
export const SIM_ROBOT = {
  wheelRadius: R1.wheelRadius,
  wheelWidth: R1.wheelWidth,
  wheelBase: 2 * R1.wheelX,
  trackWidth: 2 * R1.wheelZ,
  strutLength: STRUT.length,

  /** Order: front left, front right, rear left, rear right. */
  wheelMounts: WHEELS.map(({ id, x, side }) => ({ id, position: [x, R1.wheelRadius, side * R1.wheelZ] })),

  /** Lowest solid points of the body, checked against rocks and ground. [x, y, z] */
  undersidePoints: [
    // Skid plate
    ...[-0.31, -0.155, 0, 0.155, 0.31].flatMap((x) => [-0.12, 0, 0.12].map((z) => [x, 0.17, z])),
    // Front bumper
    ...[-0.3, -0.15, 0, 0.15, 0.3].map((z) => [0.715, 0.305, z]),
    // Rear lift frame
    ...[-0.085, 0.085].map((z) => [-0.8, 0.2, z]),
  ],
}
