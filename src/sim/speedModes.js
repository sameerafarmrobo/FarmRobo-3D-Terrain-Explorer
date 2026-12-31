// Speed modes for manual driving, and the limit for driving on its own, per robot. km/h.
//
// These are the speeds intended for the simulator, NOT confirmed hardware figures. The R5 product page gives
// a rated speed of about 3.8 km/h; nothing is published for the R1V2.
//
// cruise: 100 % of the cruise speed in the FarmRobo app. Limited until the real operating speed is confirmed.

const INTENDED = { slow: 2, medium: 4.3, high: 6, autonomous: 4.3, cruise: 4.3 }

/** confirmedMax: enter the real top speed here once it is known. No mode can then go faster. */
export const ROBOT_SPEEDS = {
  r1v2: { ...INTENDED, confirmedMax: null },
  r5: { ...INTENDED, confirmedMax: null },
}

export const SPEED_MODES = { slow: 'Slow', medium: 'Medium', high: 'High' }

export const KMH = 3.6 // km/h in 1 m/s

/** Speed (km/h) of 'slow', 'medium', 'high', 'autonomous' or 'cruise' for a robot. */
export function speedOf(robot, mode) {
  const { [mode]: speed, confirmedMax } = ROBOT_SPEEDS[robot]
  return Math.min(speed, confirmedMax ?? Infinity)
}
