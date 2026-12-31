import { R5 } from '../explorer/model/r5Parts.js'
import { PORTS } from './htpSprayer.js'
import { tankSpec } from './waterTank.js'

// HTP Adjustable Sprayer on the R5: the CAD model, turned round to stand on the front mount.
//
// PROVISIONAL: we have no photo or drawing of a sprayer on an R5. The front mount is the only tool
// mount seen on the robot, and the adapter between it and the sprayer is ours. To move the sprayer,
// change SPRAYER_AT.

/** Where the sprayer's lower pin sits, in the frame of the front mount (x forward). */
export const SPRAYER_AT = [0.075, 0.175]

/** Point of the sprayer (htpSprayer.js, -X away from the robot) in the frame of the front mount. */
export const onR5 = ([x, y, z]) => [SPRAYER_AT[0] - x, SPRAYER_AT[1] + y, -z]
const fromRobot = ([x, y, z]) => [SPRAYER_AT[0] - (x - R5.mount.x), y - SPRAYER_AT[1], -z]

/** Tank on the cover of the rear bay. 30 l is published; its shape and place on the cover are PLACEHOLDERS. */
export const R5_TANK = tankSpec(30, {
  footprint: { front: -0.185, back: -0.535, foot: 0.24, body: 0.36 },
  deckY: R5.bay.top,
  stepY: R5.bay.top + 0.04,
  lid: { r: 0.075, z: -0.06 },
  outlet: { fromBack: 0.29, z: 0.12 },
})

/** Suction hose from the tank along the right side of the hood to the filter, in the sprayer's frame. */
export const R5_FEED = (() => {
  const [x, y, z] = R5_TANK.outlet
  return [
    ...[[x, y, z], [x + 0.01, y + 0.05, z], [x + 0.1, y + 0.03, 0.15], [0.02, 0.5, 0.185], [0.2, 0.478, 0.19], [0.38, 0.49, 0.195], [0.5, 0.51, 0.21]].map(fromRobot),
    [PORTS.filterIn[0] + 0.05, PORTS.filterIn[1], PORTS.filterIn[2] - 0.004],
    PORTS.filterIn,
  ]
})()
