import R1Model from './model/R1Model.jsx'
import R5Model from './model/R5Model.jsx'
import { DIMENSIONS, FRAME_BOUNDS, PART_ANCHORS } from './model/parts.js'
import { R5_ANCHORS, R5_BOUNDS, R5_DIMENSIONS } from './model/r5Parts.js'
import { toBox } from './scene/views.js'

/**
 * Robots of the technical overview: model, where its markers and dimension lines go, and which tools
 * (ids in data/toolSpecs.js) it offers. Its texts and figures come from data/robotDataSource.js.
 */
export const ROBOTS = {
  r1v2: {
    id: 'r1v2',
    name: 'R1V2',
    Model: R1Model,
    anchors: PART_ANCHORS,
    dimensions: DIMENSIONS,
    bounds: toBox(FRAME_BOUNDS),
    tools: ['rotavator', 'cultivator-blade', 'cultivator-duck-foot', 'seeder', 'sprayer', 'trailer-hydraulic', 'trailer-static', 'mower'],
  },
  r5: {
    id: 'r5',
    name: 'R5',
    Model: R5Model,
    anchors: R5_ANCHORS,
    dimensions: R5_DIMENSIONS,
    bounds: toBox(R5_BOUNDS),
    tools: ['r5-mower', 'sprayer'],
  },
}

/** '#/robot' or '#/robot/r5' */
export const robotFromHash = (hash) => ROBOTS[hash.split('/')[2]]?.id ?? 'r1v2'
