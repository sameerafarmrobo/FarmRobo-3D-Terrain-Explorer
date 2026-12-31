import * as THREE from 'three'
import { barEnd, barEndDirection, MOUNT, PORTS } from './htpSprayer.js'
import { SIM_ROBOT } from '../robot/simRobot.js'
import { tankSpec } from './waterTank.js'

// Hose routes, tool points (see htpSprayer.js). The CAD has no hoses: their ends sit on the
// connections in the CAD, the way between them follows the reference photo.

export const FERRULE = 0.07 // length of the crimped fitting on a pressure hose

const v = (p) => new THREE.Vector3(...p)

/** Pressure hose from the pump up behind the mast, then in a loose loop to the inner end of an arm. */
export function pressureHose(side) {
  const [x, y, z] = PORTS.pumpOut[side]
  const start = [[x, y, z], [x, y, z - 0.05], [x - 0.05, y - 0.03, z - 0.07]]
  const fixed = side > 0
    ? [...start, [-0.06, 0.62, -0.31], [-0.17, 0.49, -0.24], [-0.24, 0.44, -0.12], [-0.215, 0.43, 0]]
    : [...start, [-0.08, 0.66, -0.29], [-0.17, 0.545, -0.21], [-0.225, 0.485, -0.12]]
  const last = v(fixed.at(-1))
  const out = v(barEndDirection(side))
  const end = v(barEnd(side)).addScaledVector(out, FERRULE)
  const loop = new THREE.CubicBezierCurve3(
    last,
    last.clone().add(v(side > 0 ? [-0.09, 0.01, 0.2] : [-0.09, -0.06, -0.1])),
    end.clone().addScaledVector(out, 0.12).add(v([-0.05, -0.09, 0])),
    end,
  )
  return [...fixed.map(v), ...loop.getPoints(10).slice(1)]
}

/** Clear suction hoses: tank to filter, filter to pump. `feed`: another route for the first. */
export function suctionHoses(litres, feed) {
  const { outlet } = tankSpec(litres)
  const t = [outlet[0] - SIM_ROBOT.rearHitch.x - MOUNT[0], outlet[1] - MOUNT[1], outlet[2]]
  return [
    feed ?? [t, [t[0], t[1] + 0.07, t[2] - 0.005], [t[0] - 0.03, t[1] + 0.13, t[2] - 0.07], [0.19, 0.66, -0.36], [0.13, 0.48, -0.37], [0.07, 0.34, -0.29], [0.03, 0.295, -0.19], PORTS.filterIn],
    [PORTS.filterOut, [-0.235, 0.3, -0.185], [-0.265, 0.36, -0.27], [-0.17, 0.47, -0.35], [-0.02, 0.57, -0.38], [0.06, 0.622, -0.34], [0.073, 0.626, -0.29], PORTS.pumpIn],
  ].map((points) => points.map(v))
}
