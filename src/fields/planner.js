import { CELL, OBSTACLE, TODO } from './fieldMap.js'
import { seederWidth } from './fieldSetup.js'
import { isSprayer } from './machines.js'

// Covers the worked polygon with straight passes along X, driven up and down, side by side. The planner reads the
// map, so the same function plans a new field, the rest of a half-finished one, and the last gaps.

const JOIN = 1 // m; gaps between two stretches that are not worth lifting the tool for
const MIN_LENGTH = 0.3

/** Middle lines of the passes (z). */
export function lanes(layout, tool, width, overlap) {
  const { rows, crop, box } = layout
  if (crop) {
    const between = rows.slice(1).map((r, i) => (r + rows[i]) / 2)
    // Horizontal arms cover the whole row on either side, so every other gap is enough. Never outside the outer rows:
    // there one arm would spray bare soil.
    return isSprayer(tool) && crop.arms === 'horizontal' ? between.filter((_, i) => i % 2 === 0) : between
  }
  const size = box.maxZ - box.minZ
  if (tool === 'seeder') {
    // Seed rows must keep their distance from pass to pass, so nothing may overlap
    const w = seederWidth()
    const n = Math.ceil(size / w - 0.15)
    return Array.from({ length: n }, (_, i) => (box.minZ + box.maxZ) / 2 + (i - (n - 1) / 2) * w)
  }
  const n = Math.max(1, Math.ceil((size - width) / (width - overlap)) + 1)
  const step = n > 1 ? (size - width) / (n - 1) : 0
  return Array.from({ length: n }, (_, i) => box.minZ + width / 2 + i * step)
}

/** Stretches [from, to] of a lane where at least `share` of the width is still to do. */
export function openStretches(map, z, halfWidth, share, minLength = MIN_LENGTH) {
  const k0 = Math.max(0, Math.round((z - halfWidth - map.minZ) / CELL))
  const k1 = Math.min(map.nz, Math.round((z + halfWidth - map.minZ) / CELL))
  const result = []
  let last = -Infinity
  let bridged = false // only an obstacle since the last open square
  for (let i = 0; i < map.nx; i++) {
    let open = 0
    let blocked = 0
    let wanted = 0
    for (let k = k0; k < k1; k++) {
      const c = map.cells[k * map.nx + i]
      if (c) wanted++
      if (c === TODO) open++
      else if (c === OBSTACLE) blocked++
    }
    const x = map.minX + i * CELL
    if (wanted && open / wanted >= share) {
      if (result.length && (x - last <= JOIN || bridged)) result.at(-1)[1] = x + CELL
      else result.push([x, x + CELL])
      last = x
      bridged = true
    } else if (!blocked) bridged = false
  }
  return result.filter(([a, b]) => b - a >= minLength)
}

/**
 * Passes { z, from, to, dir } in driving order, starting at the corner nearest to (x, z).
 * share: how much of a lane's width has to be open to drive it once more.
 */
export function planPasses(map, laneList, halfWidth, share, { x, z }) {
  const open = laneList.map((lane) => ({ z: lane, parts: openStretches(map, lane, halfWidth, share) })).filter((l) => l.parts.length)
  if (!open.length) return []
  if (Math.abs(open.at(-1).z - z) < Math.abs(open[0].z - z)) open.reverse()
  let dir = Math.abs(open[0].parts[0][0] - x) <= Math.abs(open[0].parts.at(-1)[1] - x) ? 1 : -1
  const passes = []
  for (const { z: lane, parts } of open) {
    for (const [a, b] of dir > 0 ? parts : [...parts].reverse()) passes.push({ z: lane, dir, from: dir > 0 ? a : b, to: dir > 0 ? b : a })
    dir = -dir
  }
  return passes
}
