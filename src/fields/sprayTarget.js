import { simControls } from '../sim/simStore.js'
import { fieldLayout } from './fieldSetup.js'
import { rowSpans } from './plants.js'

// In row crops a nozzle only sprays while there are plants in front of it: nothing goes on the bare soil between
// the rows, at their ends or while turning.

const THROW = 1.2 // m a nozzle that points sideways reaches
const EDGE = 0.12 // m the spray fan is wider than its middle line

/** Sides of the robot whose arm is reaching plants: read by the field map. Mutable. */
export const spraying = { left: true, right: true }

export const inCrops = () => simControls.get().terrain === 'crops'

/**
 * How far (m) sideways the spray of a nozzle goes until it is stopped by the plants, or null if it reaches none. at(x, y, z): tool frame -> world. z: of the nozzle in the tool frame,
 * side: direction it points to (+1 right, -1 left), sideways: 0 pointing down .. 1 level.
 */
export function reachesPlants(at, x, z, side, sideways) {
  const { rows } = rowSpans(fieldLayout('crops'))
  const reach = THROW * sideways
  const steps = Math.ceil(reach / 0.15)
  for (let i = 0; i <= steps; i++) {
    const p = at(x, 0, z + side * (steps ? (reach * i) / steps : 0))
    const row = rows.find((r) => Math.abs(p.z - r.z) < r.half + EDGE && p.x > r.from - EDGE && p.x < r.to + EDGE)
    if (row) return (steps ? (reach * i) / steps : 0) + 2 * row.half
  }
  return null
}
