// FarmRobo simulation parameters.
//
// ⚠ PLACEHOLDERS: the real FarmRobo drivetrain, steering geometry, suspension
// and motor limits are NOT confirmed yet. Every value here is an assumption to
// be replaced once the design team confirms the specification. Geometry
// (wheel radius, wheelbase, track, underside) comes from the R1V2 model through
// src/robot/simRobot.js.

import { SIM_ROBOTS } from '../robot/simRobot.js'

export const STEERING_MODES = {
  skid: 'Skid-steer (differential)',
  ackermann: 'Ackermann (front-wheel steer)',
}

export const VEHICLE_CONFIG = {
  // ---- Drivetrain / steering (unconfirmed) -------------------------------
  steeringMode: 'skid', // 'skid' | 'ackermann'
  maxSpeed: 0.8, // m/s forward in autonomous work; manual driving uses speedModes.js
  maxReverseSpeed: 0.4, // m/s
  acceleration: 0.5, // m/s² when speeding up
  braking: 1.2, // m/s² when slowing down / stopping
  maxYawRate: 0.55, // rad/s (skid-steer turn rate at full steer input)
  maxSteerAngleDeg: 28, // ° (Ackermann, centre-equivalent front wheel angle)
  steerRateDegPerSec: 55, // ° / s steering actuator speed (Ackermann)

  // ---- Suspension (unconfirmed) ------------------------------------------
  suspensionBump: 0.07, // m the wheel can rise into the body (compression)
  suspensionDroop: 0.07, // m the wheel can drop below nominal (extension)
  bodyFrequencyHz: 2.0, // body ride frequency (spring stiffness)
  bodyDampingRatio: 0.7, // 1 = critically damped

  // ---- Terrain interaction -----------------------------------------------
  // A wheel can climb while the obstacle contact point stays below this angle
  // from vertical. With r = 0.34 m, 72° ~ a 0.23 m sharp step; rounded rocks
  // of similar height present a gentler angle and are easier to climb.
  maxClimbAngleDeg: 72,
  climbSlowdown: 0.55, // speed reduction (0..1) at the max climb angle
  minBellyClearance: 0.015, // m the chassis underside must keep above ground/rocks
  maxTiltDeg: 28, // stop before pitch/roll exceed this (tip-over protection)

  // ---- Numerics ----------------------------------------------------------
  physicsHz: 240, // fixed simulation step rate
  contactSpacing: 0.015, // m between tyre-profile samples along the rolling direction
  contactSamplesAcross: 3, // samples across the tyre width
}

/** What differs for the R5. */
const R5_CONFIG = {
  steeringMode: 'skid', // published; tracks cannot steer any other way
  maxSpeed: 3.8 / 3.6, // m/s in autonomous work, the published rated speed
  // No suspension is visible in the photos: only the give of rubber and soil (placeholder)
  suspensionBump: 0.015,
  suspensionDroop: 0.015,
}

/** Simulation parameters of one robot, with its dimensions as `robot`. */
export const vehicleConfig = (id) => ({ ...VEHICLE_CONFIG, ...(id === 'r5' && R5_CONFIG), robot: SIM_ROBOTS[id] })
