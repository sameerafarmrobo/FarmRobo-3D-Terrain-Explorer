import * as THREE from 'three'
import { barEnd, barEndDirection, MOUNT, PORTS } from './htpSprayer.js'
import { SIM_ROBOT } from '../robot/simRobot.js'
import { tankSpec } from './waterTank.js'

// Hose routes, tool points (see htpSprayer.js). The CAD has no hoses: their ends sit on the
// connections in the CAD, the way between them follows the reference photo.

export const FERRULE = 0.07 // length of the crimped fitting on a pressure hose

const v = (p) => new THREE.Vector3(...p)

/** A point on the pump unit, which may have been moved by `pump`, see r5Carrier(). */
export const onPump = (point, pump) => (pump ? point.map((c, i) => c + pump.shift[i]) : point)

/** From a connection on the moved pump unit round the front of the tank and along its side, to where the tank ends. */
function pastTank([x, y, z], height, { side, back }) {
  const points = [[x, y, z], [x, y, z - 0.05]]
  if (side + 0.07 < z - 0.12) points.push([x, y, side + 0.07])
  return [...points, [x - 0.05, (y + height) / 2, side], [x - 0.13, height, side], [back + 0.1, height, side], [back, height, side]]
}

/**
 * Pressure hose from the pump up behind the mast, then in a loose loop to the inner end of an arm.
 * `pump`: for a pump unit that stands on a carrier, in front of the tank.
 */
export function pressureHose(side, pump) {
  const [x, y, z] = onPump(PORTS.pumpOut[side], pump)
  const start = [[x, y, z], [x, y, z - 0.05], [x - 0.05, y - 0.03, z - 0.07]]
  const fixed = pump ? [...pastTank([x, y, z], side > 0 ? 0.47 : 0.515, pump), ...(side > 0
    ? [[-0.03, 0.47, -0.25], [-0.15, 0.46, -0.235], [-0.24, 0.44, -0.12], [-0.215, 0.43, 0]]
    : [[-0.03, 0.515, -0.24], [-0.15, 0.52, -0.21], [-0.225, 0.5, -0.12]])] : side > 0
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

/** Clear suction hoses: tank to filter, filter to pump. `feed`: another route for the first, `pump`: see pressureHose(). */
export function suctionHoses(litres, feed, pump) {
  const { outlet } = tankSpec(litres)
  const t = [outlet[0] - SIM_ROBOT.rearHitch.x - MOUNT[0], outlet[1] - MOUNT[1], outlet[2]]
  const [x, y, z] = onPump(PORTS.pumpIn, pump)
  const toPump = pump
    ? [[-0.235, 0.3, -0.185], [-0.26, 0.335, -0.26], [-0.16, 0.36, -0.31], [-0.02, 0.37, Math.min(pump.side, -0.29)], ...pastTank([x, y, z], y, pump).reverse()]
    : [[-0.235, 0.3, -0.185], [-0.265, 0.36, -0.27], [-0.17, 0.47, -0.35], [-0.02, 0.57, -0.38], [0.06, 0.622, -0.34], [0.073, 0.626, -0.29], PORTS.pumpIn]
  return [
    feed ?? [t, [t[0], t[1] + 0.07, t[2] - 0.005], [t[0] - 0.03, t[1] + 0.13, t[2] - 0.07], [0.19, 0.66, -0.36], [0.13, 0.48, -0.37], [0.07, 0.34, -0.29], [0.03, 0.295, -0.19], PORTS.filterIn],
    [PORTS.filterOut, ...toPump],
  ].map((points) => points.map(v))
}
