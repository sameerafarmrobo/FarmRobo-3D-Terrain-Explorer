import { createStore, simControls } from '../sim/simStore.js'
import { CROPS } from './crops.js'
import { isSprayer, machine, machineHalfWidth, OUTER_NOZZLE, SEEDER_SPACING, sprayArms } from './machines.js'
import { DEFAULT_LITRES } from '../tools/r5SprayerUnit.js'

// The three agricultural fields: what the user chose, and the layout that follows from it. Metres, world
// frame: passes and crop rows run along X. No React and no Three.js here, so it also runs in Node tests.
//
//   work      polygon that is worked: seeded, mown, or planted with crop rows
//   boundary  edge of the field (bund and fence), HEADLAND outside `work`: room to turn. The robot stays inside.

/** `tools`: what each field is made for; the first one is fitted when it is opened. */
export const FIELDS = {
  seeding: { label: 'Seeding land', title: 'Plain land · Seeding', tools: { r1v2: ['seeder'], r5: [] } },
  stubble: { label: 'Stubble field', title: 'Plain field · Stubble mowing', tools: { r1v2: ['mower'], r5: ['r5Mower'] } },
  crops: { label: 'Row crops', title: 'Row crops · Spraying and rotavator', tools: { r1v2: ['sprayer', 'rotavator'], r5: ['r5Sprayer'] } },
}
export const FIELD_IDS = Object.keys(FIELDS)

/** Room around the worked area. The longest combination, R1V2 with seeder, needs 3.5 m to turn, more at slanting sides. */
export const HEADLAND = 4.2
/** Row crops also fill the land beside the worked area: the robot turns at the ends of the rows, not beside them. */
export const CROP_EXTRA = 7
export const SIZES = { small: ['Small', 12, 8], medium: ['Medium', 20, 12] }
export const SHAPES = { rectangle: 'Rectangle', irregular: 'Irregular' }
export const MAX_ROW_SPACING = 4
/** Free space (m) kept between the machine and the crop on each side. PLACEHOLDER. */
export const CROP_CLEARANCE = 0.1

/** `tool` follows the fitted tool (tools/toolStore.js). tankLitres: water tank of the R5. obstacles: rocks, stones and a shrub on the fields; off, the fields are clear. */
export const fieldSetup = createStore({ size: 'small', shape: 'rectangle', crop: 'tomato', stage: 'growing', rowSpacing: 0, seederUnits: 3, tool: null, tankLitres: DEFAULT_LITRES, obstacles: false })

export const cropSize = ({ crop, stage }) => CROPS[crop].stages[stage]
/** Height (m) the spray arms have to clear. */
export const topOf = (size) => size.posts ?? size.height
const cropTools = (setup, robot) => (setup.tool ? [setup.tool] : FIELDS.crops.tools[robot])

/** Rows can never be closer than the widest part of the robot and its tool, the clearance on both sides and the crop itself. */
export function minRowSpacing(setup = fieldSetup.get(), robot = simControls.get().robot) {
  const size = cropSize(setup)
  const { width } = size
  const half = Math.max(...cropTools(setup, robot).map((tool) => machineHalfWidth(robot, tool, { cropHeight: topOf(size), litres: setup.tankLitres })))
  return Math.ceil((2 * (half + CROP_CLEARANCE) + width) * 20) / 20 // full 5 cm
}

/** The sprayer stands between two rows: both have to be within reach of its arms. */
export function maxRowSpacing(setup = fieldSetup.get(), robot = simControls.get().robot) {
  if (!isSprayer(setup.tool)) return MAX_ROW_SPACING
  const size = cropSize(setup)
  const reach = sprayArms(topOf(size)) === 'horizontal' ? 2 * OUTER_NOZZLE : 2.7 + size.width
  return Math.max(minRowSpacing(setup, robot), Math.min(MAX_ROW_SPACING, Math.floor(reach * 20) / 20))
}
/** Rows this far apart are right under the two outer nozzles of each horizontal arm. */
const UNDER_ARMS = 1.25

/** The spacing in use: what the user chose, or what is usual for the crop, but never below the minimum or out of reach. */
export function rowSpacing(setup = fieldSetup.get(), robot = simControls.get().robot) {
  const usual = Math.max(CROPS[setup.crop].spacing, isSprayer(setup.tool) ? UNDER_ARMS : 0)
  return Math.min(maxRowSpacing(setup, robot), Math.max(minRowSpacing(setup, robot), setup.rowSpacing || usual))
}

// ---- Polygons -------------------------------------------------------------------------

const OUTLINES = {
  // Corners as shares of half the length and half the width
  rectangle: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
  irregular: [[-1, -0.55], [-0.35, -1], [0.8, -1], [1, 0.35], [0.45, 1], [-0.9, 1]],
}

/** Distance from (x, z) to the outline of a polygon, positive inside. */
export function depthInside(polygon, x, z) {
  let inside = false
  let nearest = Infinity
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, az] = polygon[j]
    const [bx, bz] = polygon[i]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
    nearest = Math.min(nearest, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)))
  }
  return inside ? nearest : -nearest
}

/** A convex polygon (corners in the order above) with every side moved outwards by `d`, or by d(nz) where nz is 1 for a side along X. */
export function grow(polygon, d) {
  const n = polygon.length
  const sides = polygon.map(([ax, az], i) => {
    const [bx, bz] = polygon[(i + 1) % n]
    const len = Math.hypot(bx - ax, bz - az)
    const [nx, nz] = [(bz - az) / len, -(bx - ax) / len] // outwards
    return { nx, nz, c: nx * ax + nz * az + (typeof d === 'function' ? d(Math.abs(nz)) : d) }
  })
  return sides.map((s, i) => {
    const p = sides[(i + n - 1) % n]
    const det = p.nx * s.nz - p.nz * s.nx
    return [(p.c * s.nz - s.c * p.nz) / det, (p.nx * s.c - s.nx * p.c) / det]
  })
}

export function boxOf(polygon) {
  const xs = polygon.map((p) => p[0])
  const zs = polygon.map((p) => p[1])
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
}

export function areaOf(polygon) {
  return Math.abs(polygon.reduce((sum, [x, z], i) => {
    const [nx, nz] = polygon[(i + 1) % polygon.length]
    return sum + x * nz - nx * z
  }, 0)) / 2
}

// ---- Obstacles ------------------------------------------------------------------------

/**
 * Per field, as shares of half the length and width of the worked area. r: radius, height: above the soil.
 * Stones low enough are driven over (see OBSTACLE_HEIGHT in sensor.js); rocks and shrubs are not.
 * In row crops, `lane` puts an obstacle between two rows: 0 is the first gap.
 */
const OBSTACLES = {
  seeding: [
    { kind: 'rock', x: -0.25, z: -0.3, r: 0.42, height: 0.4, variant: 0 },
    { kind: 'rock', x: 0.5, z: 0.42, r: 0.3, height: 0.26, variant: 3 },
    { kind: 'stone', x: 0.1, z: 0.05, r: 0.07, height: 0.03, variant: 1 },
    { kind: 'stone', x: -0.62, z: 0.55, r: 0.08, height: 0.035, variant: 2 },
    { kind: 'stone', x: 0.62, z: -0.55, r: 0.06, height: 0.03, variant: 4 },
  ],
  stubble: [
    { kind: 'rock', x: 0.3, z: -0.25, r: 0.45, height: 0.45, variant: 5 },
    { kind: 'shrub', x: -0.42, z: 0.28, r: 0.45, height: 0.85 },
    { kind: 'stone', x: 0, z: 0.5, r: 0.08, height: 0.035, variant: 2 },
    { kind: 'stone', x: -0.6, z: -0.5, r: 0.07, height: 0.03, variant: 1 },
  ],
  crops: [
    { kind: 'rock', lane: 1, x: 0.2, r: 0.32, height: 0.32, variant: 3 },
    { kind: 'stone', lane: 0, x: -0.3, r: 0.07, height: 0.03, variant: 1 },
    { kind: 'stone', lane: 2, x: 0.4, r: 0.07, height: 0.03, variant: 4 },
  ],
}

// ---- Layout ---------------------------------------------------------------------------

function buildLayout(id, setup, spacing) {
  const [, length, landWidth] = SIZES[setup.size]
  const crop = id === 'crops' ? { id: setup.crop, stage: setup.stage, spacing, inRow: CROPS[setup.crop].inRow, ...cropSize(setup) } : null
  let rows = []
  let width = landWidth
  let sides = HEADLAND // m from the worked area to the boundary beside the passes
  let ends = HEADLAND //  and at their ends
  let reach = 0
  if (crop) {
    const { robot } = simControls.get()
    crop.arms = isSprayer(setup.tool) ? sprayArms(topOf(crop)) : null
    reach = Math.max(...cropTools(setup, robot).map((tool) => machine(robot, tool, { cropHeight: topOf(crop), litres: setup.tankLitres }).reach))
    let count = Math.floor((landWidth + CROP_EXTRA - crop.width) / spacing + 1e-6) + 1
    // Horizontal arms spray two whole rows at a time
    if (crop.arms === 'horizontal') count -= count % 2
    rows = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * spacing)
    // The fence follows the outer rows, with room for the tool to swing round
    width = (count - 1) * spacing + crop.width + 0.1
    sides = Math.max(0.7, reach + 0.1 - spacing / 2 - crop.width / 2)
    ends = 2 * reach + crop.width / 2 + 0.4
  }
  const work = OUTLINES[setup.shape].map(([x, z]) => [(x * length) / 2, (z * width) / 2])
  const boundary = grow(work, (nz) => (nz > 0.99 ? sides : ends))
  const obstacles = (setup.obstacles ? OBSTACLES[id] : [])
    .filter((o) => o.lane === undefined || o.lane < rows.length - 1)
    .map((o, i) => ({
      ...o,
      id: `F${i + 1}`,
      x: (o.x * length) / 2,
      z: o.lane === undefined ? (o.z * width) / 2 : (rows[o.lane] + rows[o.lane + 1]) / 2,
    }))
  const box = boxOf(work)
  // Beside the first corner, facing along the passes
  const start = { x: box.minX - (setup.tool === 'trailer' ? 1.3 : 1.8), z: work[0][1] + 0.5, yaw: 0 } // the trailer needs the room behind
  if (crop) {
    // In front of the gap between two rows
    const gaps = rows.slice(1).map((r, i) => (r + rows[i]) / 2)
    start.x = box.minX - reach - crop.width / 2 - 0.1
    start.z = gaps.reduce((a, b) => (Math.abs(b - work[0][1]) < Math.abs(a - work[0][1]) ? b : a))
  }
  return { id, work, boundary, box, outerBox: boxOf(boundary), area: areaOf(work), rows, crop, obstacles, start }
}

const cache = new Map()
let now = {} // the physics asks for the layout thousands of times a second: answer from here while nothing changes

/** What the layout of a field depends on. Changes whenever something in it does. */
export const layoutKey = (id) => fieldLayout(id).key

export function fieldLayout(id) {
  const s = fieldSetup.get()
  const { robot } = simControls.get()
  if (now.id !== id || now.setup !== s || now.robot !== robot) now = { id, setup: s, robot, layout: findLayout(id, s) }
  return now.layout
}

function findLayout(id, s) {
  const base = `${id} ${s.size} ${s.shape} ${s.obstacles}`
  const key = id === 'crops' ? `${base} ${s.crop} ${s.stage} ${rowSpacing(s).toFixed(2)} ${s.tool} ${simControls.get().robot} ${s.tankLitres}` : `${base} ${s.tool === 'trailer'}`
  if (!cache.has(key)) {
    if (cache.size > 30) cache.clear() // moving the spacing slider makes many
    cache.set(key, { key, ...buildLayout(id, fieldSetup.get(), rowSpacing()) })
  }
  return cache.get(key)
}

/** Width (m) of one pass of the seeder: its rows continue at the same distance in the next pass. Two units leave out the middle one. */
export const seederWidth = ({ seederUnits } = fieldSetup.get()) => (seederUnits === 2 ? 4 : 3) * SEEDER_SPACING
