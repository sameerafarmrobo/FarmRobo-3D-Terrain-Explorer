import { SIM_ROBOTS } from '../robot/simRobot.js'

// Outline and working point of each robot with its tool, for planning and avoiding. Robot frame, metres:
// x forward from the middle of the robot. Read from the models (those of the R5 are provisional).

export const BODIES = {
  r1v2: { front: 0.76, rear: -0.8, half: 0.335 },
  r5: { front: 0.55, rear: -0.56, half: 0.33 },
}

/** Row distance of the seeder CAD. */
export const SEEDER_SPACING = 0.4572

const [REAR, FRONT] = [SIM_ROBOTS.r1v2.toolX, SIM_ROBOTS.r5.toolX]

/**
 *   front, rear, half  outline of the tool
 *   workX    where it touches the soil or the crop
 *   width    width it works, overlap: shared with the pass beside it
 */
const TOOLS = {
  seeder: { front: REAR, rear: REAR - 1.0, half: 0.55, workX: REAR - 0.76, overlap: 0 },
  rotavator: { front: REAR, rear: REAR - 0.87, half: 0.49, workX: REAR - 0.6, width: 0.96, overlap: 0.08 },
  mower: { front: REAR, rear: REAR - 0.88, half: 0.41, workX: REAR - 0.53, width: 0.64, overlap: 0.09 },
  sprayer: { front: REAR, rear: REAR - 0.6, workX: REAR - 0.37 },
  r5Mower: { front: FRONT + 0.52, rear: FRONT, half: 0.475, workX: FRONT + 0.35, width: 0.61, overlap: 0.09 },
  r5Sprayer: { front: FRONT + 0.62, rear: FRONT, workX: FRONT + 0.43 },
}
const SPRAY_ARMS = { vertical: 0.5 } // half width of the HTP sprayer with the arms up
/** Horizontal arms pass above crops up to this height. The nozzles are at 0.9 m on the R5, 1 m on the R1V2. */
export const LOW_CROP = 0.75

export const isSprayer = (tool) => tool === 'sprayer' || tool === 'r5Sprayer'
/** Tall crops are sprayed from the side, low ones from above. */
export const sprayArms = (cropHeight) => (cropHeight > LOW_CROP ? 'vertical' : 'horizontal')

/** Half the width (m) that has to fit between the rows. */
export function machineHalfWidth(robot, tool, { cropHeight = Infinity } = {}) {
  const body = BODIES[robot].half
  if (!tool) return body
  if (!isSprayer(tool)) return Math.max(body, TOOLS[tool].half)
  return cropHeight > LOW_CROP ? Math.max(body, SPRAY_ARMS.vertical) : body
}

/** { body, tool } outlines, half: the widest, reach: farthest point from the middle, which a turn on the spot sweeps. */
export function machine(robot, tool, options) {
  const body = BODIES[robot]
  const half = machineHalfWidth(robot, tool, options)
  const t = TOOLS[tool]
  const outlines = [body, { front: t.front, rear: t.rear, half }]
  return { ...t, half, outlines, reach: Math.max(...outlines.flatMap((o) => [Math.hypot(o.front, o.half), Math.hypot(o.rear, o.half)])) }
}
