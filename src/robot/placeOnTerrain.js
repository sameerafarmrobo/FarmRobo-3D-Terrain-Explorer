import { getTerrainMeshHeight as getTerrainHeight } from '../scene/terrain/heightField.js'
import { SIM_ROBOT } from './simRobot.js'

/**
 * Quick static pose that rests the robot's four wheels on the soil at (x, z)
 * with heading `yaw` (ignores rocks). Returns { position, rotation } for a
 * three.js group (Euler order 'YZX': yaw, then pitch about Z, then roll about X).
 * Used for initial placement and camera framing; the moving robot is posed by
 * the vehicle simulation in src/sim/vehicleModel.js.
 */
export function placeOnTerrain(x, z, yaw = 0, robot = SIM_ROBOT) {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)

  const h = {}
  for (const { id, position } of robot.wheelMounts) {
    const [lx, , lz] = position
    // Rotate local mount offset by yaw around Y
    const wx = x + lx * cos + lz * sin
    const wz = z - lx * sin + lz * cos
    h[id] = getTerrainHeight(wx, wz)
  }

  const front = (h.frontLeft + h.frontRight) / 2
  const rear = (h.rearLeft + h.rearRight) / 2
  const left = (h.frontLeft + h.rearLeft) / 2
  const right = (h.frontRight + h.rearRight) / 2

  const pitch = Math.atan2(front - rear, robot.wheelBase)
  const roll = Math.atan2(left - right, robot.trackWidth)
  const y = (front + rear) / 2

  return { position: [x, y, z], rotation: [roll, yaw, pitch, 'YZX'] }
}
