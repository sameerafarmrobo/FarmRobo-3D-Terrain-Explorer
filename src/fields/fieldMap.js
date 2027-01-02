import { depthInside, seederWidth } from './fieldSetup.js'
import { isSprayer, SEEDER_SPACING, workWidth } from './machines.js'
import { rowSpans } from './plants.js'

// Map of the worked area in 5 cm squares: what has to be worked, and what is done. Counts area without
// counting overlaps twice, tells the planner what is left, and is drawn on the ground and in the small map.

export const CELL = 0.05
export const NONE = 0 // not part of the job
export const TODO = 1
export const DONE = 2
export const OBSTACLE = 3 // inside the field, but taken up by an obstacle

/** Ground kept free around an obstacle (m), which therefore cannot be worked. */
export const OBSTACLE_CLEARANCE = 0.25

/** Ground this tool has to work in this field. */
function wanted(layout, tool, x, z) {
  const { rows, crop } = layout
  if (!crop) return true
  if (isSprayer(tool)) {
    // Vertical arms spray the outer rows from the inside only
    if (crop.arms === 'vertical' && (z < rows[0] || z > rows.at(-1))) return false
    return rowSpans(layout).rows.some((r) => Math.abs(z - r.z) <= r.half && x > r.from && x < r.to)
  }
  // Other tools: the soil between two rows, as wide as the tool
  const half = Math.min(0.45, workWidth(tool) / 2 - 0.02)
  for (let i = 1; i < rows.length; i++) if (Math.abs(z - (rows[i] + rows[i - 1]) / 2) <= half) return true
  return false
}

export function createFieldMap(layout, tool, isObstacle) {
  const { box, work, obstacles } = layout
  const nx = Math.round((box.maxX - box.minX) / CELL)
  const nz = Math.round((box.maxZ - box.minZ) / CELL)
  const cells = new Uint8Array(nx * nz)
  const rocks = obstacles.filter(isObstacle)
  let total = 0
  for (let k = 0; k < nz; k++) {
    const z = box.minZ + (k + 0.5) * CELL
    for (let i = 0; i < nx; i++) {
      const x = box.minX + (i + 0.5) * CELL
      if (!tool || !wanted(layout, tool, x, z) || depthInside(work, x, z) < 0) continue
      const taken = rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + OBSTACLE_CLEARANCE)
      cells[k * nx + i] = taken ? OBSTACLE : TODO
      if (!taken) total++
    }
  }
  // Not worked yet: transparent, but in a soil colour, so that the smoothed edges do not turn black
  const color = new Uint8Array(nx * nz * 4)
  for (let c = 0; c < color.length; c += 4) color.set([95, 72, 48], c)
  return { cells, nx, nz, minX: box.minX, minZ: box.minZ, total, done: 0, version: 0, color }
}

/** Colour (sRGB) and opacity a tool leaves behind; across: distance from the middle of the pass. */
const LOOK = {
  rotavator: () => [66, 43, 28, 205],
  cultivator: () => [74, 50, 34, 185],
  trailer: () => [95, 72, 48, 0], // leaves only its wheel tracks
  mower: () => [176, 160, 98, 165],
  r5Mower: () => [176, 160, 98, 165],
  sprayer: () => [52, 36, 25, 110],
  r5Sprayer: () => [52, 36, 25, 110],
  seeder: (across, units) => {
    const rows = units === 2 ? [-SEEDER_SPACING, SEEDER_SPACING] : [-SEEDER_SPACING, 0, SEEDER_SPACING]
    const d = Math.min(...rows.map((r) => Math.abs(across - r)))
    return d < 0.045 ? [48, 30, 19, 235] : d < 0.12 ? [116, 82, 56, 150] : [104, 74, 50, 90]
  },
}

/** Marks the ground between two positions of the tool as done. sides, optional: { left, right }, which half is working. */
export function markWork(map, tool, from, to, halfWidth, units, sides) {
  const len = Math.hypot(to.x - from.x, to.z - from.z)
  if (len < 1e-4 || len > 1) return
  const dx = (to.x - from.x) / len
  const dz = (to.z - from.z) / len
  const { cells, nx, nz, minX, minZ, color } = map
  const reach = halfWidth + CELL
  const i0 = Math.max(0, Math.floor((Math.min(from.x, to.x) - reach - minX) / CELL))
  const i1 = Math.min(nx - 1, Math.floor((Math.max(from.x, to.x) + reach - minX) / CELL))
  const k0 = Math.max(0, Math.floor((Math.min(from.z, to.z) - reach - minZ) / CELL))
  const k1 = Math.min(nz - 1, Math.floor((Math.max(from.z, to.z) + reach - minZ) / CELL))
  let changed = false
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) {
      const c = k * nx + i
      if (cells[c] !== TODO) continue
      const x = minX + (i + 0.5) * CELL - from.x
      const z = minZ + (k + 0.5) * CELL - from.z
      const along = x * dx + z * dz
      const across = z * dx - x * dz
      if (along < -CELL || along > len + CELL || Math.abs(across) > halfWidth || (sides && !(across > 0 ? sides.right : sides.left))) continue
      cells[c] = DONE
      map.done++
      const [r, g, b, a] = LOOK[tool](across, units)
      const tone = 0.86 + Math.random() * 0.28
      color[c * 4] = Math.min(255, r * tone)
      color[c * 4 + 1] = Math.min(255, g * tone)
      color[c * 4 + 2] = Math.min(255, b * tone)
      color[c * 4 + 3] = a
      changed = true
    }
  }
  if (changed) map.version++
}

/** Half the width (m) one pass of a tool covers. Horizontal arms cover both rows, vertical ones the near half of them. */
export function workHalfWidth(tool, width, layout) {
  if (tool === 'seeder') return seederWidth() / 2
  return layout.crop && isSprayer(tool) ? layout.crop.spacing / 2 + (layout.crop.arms === 'horizontal' ? layout.crop.width / 2 : 0) + 0.05 : width / 2
}
