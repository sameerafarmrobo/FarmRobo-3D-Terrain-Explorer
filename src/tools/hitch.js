import { HITCH } from '../explorer/model/parts.js'
import { SIM_ROBOT } from '../robot/simRobot.js'
import { once, pieces, TOOL_COLORS as C } from './buildGeometry.js'

/**
 * Lower hitch pin on the robot, in the ToolMount frame. All the designers' tools hang on two pins
 * 170 mm apart. Its height is a placeholder, see HITCH.
 */
export const LOW_PIN = [HITCH.x - SIM_ROBOT.rearHitch.x, HITCH.lowPin, 0]

/** Holes for the front eye of a lift actuator, and the power take-off, from the lower pin. */
export const [ACTUATOR_HOLE_TOP, , ACTUATOR_HOLE_LOW] = HITCH.holes
export const SHAFT_OUT = [0, HITCH.shaftY]

/** Pin through the hitch mast that holds the actuator, with its lynch pin. Origin: the hole. */
export const actuatorPin = once(() =>
  pieces()
    .cyl(0.0065, 0.165, [0, 0, 0.004], 'z', C.steel, { finish: 'metal' })
    .cyl(0.011, 0.006, [0, 0, -0.072], 'z', C.steel, { finish: 'metal' })
    .cyl(0.002, 0.034, [0, 0, 0.079], 'y', C.steel, { finish: 'metal' })
    .ring(0.013, 0.0018, [0.004, -0.02, 0.079], 'z', C.steel, { finish: 'metal' })
    .build(),
)

/** Bolts of the parallel arms: on the designers' drawing, but not in the STP file. */
export const armBolts = (pivots) => once(() => {
  const p = pieces()
  for (const [x, y] of pivots) {
    for (const s of [-1, 1]) {
      const z = s * 0.095
      p.cyl(0.005, 0.064, [x, y, z], 'z', C.steel, { finish: 'metal' })
      for (const e of [-1, 1]) {
        p.cyl(0.01, 0.002, [x, y, z + e * 0.025], 'z', C.steel, { finish: 'metal' })
        p.cyl(0.0085, 0.0065, [x, y, z + e * 0.029], 'z', C.steel, { finish: 'metal', seg: 6 })
      }
    }
  }
  return p.build()
})
