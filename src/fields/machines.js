import { SIM_ROBOTS } from '../robot/simRobot.js'
import { HEIGHT } from '../tools/htpSprayer.js'
import { r5Carrier, REAR_MOUNT } from '../tools/r5SprayerUnit.js'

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
  cultivator: { front: REAR, rear: REAR - 0.72, half: 0.34, workX: REAR - 0.62, width: 0.6, overlap: 0.06 },
  trailer: { front: REAR, rear: REAR - 1.86, half: 0.64, workX: REAR, width: 1.27, overlap: 0 }, // the longer one, standing straight
  sprayer: { front: REAR, rear: REAR - 0.6, workX: REAR - 0.37, width: 1.6, overlap: 0.1 },
  r5Mower: { front: FRONT + 0.52, rear: FRONT, half: 0.475, workX: FRONT + 0.35, width: 0.61, overlap: 0.09 },
  r5Sprayer: { front: REAR_MOUNT, rear: REAR_MOUNT - 0.47, workX: REAR_MOUNT - 0.42, width: 1.6, overlap: 0.1 },
}
const SPRAY_ARMS = { vertical: 0.5 } // half width of the HTP sprayer with the arms up
/** Horizontal arms pass above crops up to this height, raised where needed. */
export const LOW_CROP = 0.9

export const isSprayer = (tool) => tool === 'sprayer' || tool === 'r5Sprayer'
/** Nozzles of the horizontal arms at height setting 0: above the ground, and the outer one from the middle. */
const NOZZLE_HEIGHT = { sprayer: 1.02, r5Sprayer: 0.9 }
export const OUTER_NOZZLE = 0.7855
const ABOVE_CROP = 0.2

/** Tall crops are sprayed from the side, low ones from above. */
export const sprayArms = (cropHeight) => (cropHeight > LOW_CROP ? 'vertical' : 'horizontal')
/** Height setting (m) of the arms: horizontal ones stay clear above the crop, vertical ones go down to it. */
export const sprayHeight = (tool, cropHeight) => (sprayArms(cropHeight) === 'vertical' ? HEIGHT.min
  : Math.min(HEIGHT.max, Math.max(0, Math.round((cropHeight + ABOVE_CROP - NOZZLE_HEIGHT[tool]) * 100) / 100)))

/** Tools that fit each robot. All of them can be tried on every field. */
export const ROBOT_TOOLS = {
  r1v2: ['rotavator', 'seeder', 'sprayer', 'cultivator', 'trailer', 'mower'],
  r5: ['r5Mower', 'r5Sprayer'],
}

/** Width (m) a tool works; that of the seeder follows from its rows. */
export const workWidth = (tool) => TOOLS[tool].width ?? 3 * SEEDER_SPACING

/** Half the width (m) that has to fit between the rows. */
export function machineHalfWidth(robot, tool, { cropHeight = Infinity, litres } = {}) {
  let body = BODIES[robot].half
  if (tool === 'r5Sprayer') {
    const { half, floor } = r5Carrier(litres)
    if (cropHeight > floor - 0.1) body = Math.max(body, half) // the carrier passes above low plants
  }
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
  if (tool === 'r5Sprayer') {
    const { rear, bed } = r5Carrier(options?.litres)
    outlines.push({ front: bed.front + 0.02, rear, half })
  }
  return { ...t, half, outlines, reach: Math.max(...outlines.flatMap((o) => [Math.hypot(o.front, o.half), Math.hypot(o.rear, o.half)])) }
}
