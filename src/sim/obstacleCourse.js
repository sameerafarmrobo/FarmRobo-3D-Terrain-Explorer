import { SIM_ROBOT } from '../robot/simRobot.js'

// Stage 2 test course: one straight rocky obstacle-crossing path along +X.
// Rock sizes are in metres; `height` is how far the rock top rises above the soil.
// Left wheels run at z = -trackWidth/2, right wheels at z = +trackWidth/2, so the
// one-sided rocks are placed from the robot's track width, a little outside the wheel
// line so that they do not reach the opposite wheels.
const SIDE = SIM_ROBOT.trackWidth / 2 + 0.1

export const COURSE = {
  start: { x: -16, z: 0, yaw: 0 }, // yaw 0 = facing +X
  finishX: 21,
  // Corridor kept clear of random scatter rocks so only the course rocks matter.
  corridor: { minX: -24, maxX: 28, halfWidth: 3.2 },

  rocks: [
    // 1. Low rock under the LEFT wheels only -> roll to the right side
    { id: 'R1', x: -9, z: -SIDE, yawDeg: 10, length: 0.85, width: 0.62, height: 0.12, variant: 1 },
    // 2. Wide flat rock under BOTH front wheels -> pure pitch, then rear follows
    { id: 'R2', x: -2.5, z: 0.0, yawDeg: 90, length: 1.15, width: 1.9, height: 0.18, variant: 3 },
    // 3. Taller rock under the RIGHT wheels -> strong roll + pitch
    { id: 'R3', x: 4, z: SIDE, yawDeg: -20, length: 1.05, width: 0.72, height: 0.25, variant: 0 },
    // 4. Staggered pair: left then right -> chassis twist (diagonal articulation)
    { id: 'R4a', x: 10.5, z: -SIDE, yawDeg: 35, length: 0.8, width: 0.6, height: 0.17, variant: 4 },
    { id: 'R4b', x: 11.6, z: SIDE, yawDeg: -15, length: 0.8, width: 0.6, height: 0.15, variant: 2 },
    // Not on the path: large boulder for manual collision tests (too tall to climb)
    { id: 'B1', x: 6, z: -4.8, yawDeg: 40, length: 1.9, width: 1.6, height: 1.15, variant: 5 },
  ],
}
