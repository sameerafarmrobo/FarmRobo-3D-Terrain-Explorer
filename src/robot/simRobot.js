import { HITCH, R1, STRUT, WHEELS } from '../explorer/model/parts.js'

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

  /** Where tools are fitted (src/tools). x: origin of the tool frame, 1 cm ahead of the hitch pins. */
  rearHitch: { x: HITCH.x + 0.01 },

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
