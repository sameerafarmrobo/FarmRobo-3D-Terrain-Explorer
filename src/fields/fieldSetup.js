import { createStore, simControls } from '../sim/simStore.js'
import { CROPS } from './crops.js'
import { machineHalfWidth, SEEDER_SPACING } from './machines.js'

// The three agricultural fields: what the user chose, and the layout that follows from it. Metres, world
// frame: passes and crop rows run along X. No React and no Three.js here, so it also runs in Node tests.
//
//   work      polygon that is worked: seeded, mown, or planted with crop rows
//   boundary  edge of the field (bund and fence), HEADLAND outside `work`: room to turn. The robot stays inside.

export const FIELDS = {
  seeding: { label: 'Seeding land', title: 'Plain land · Seeding', action: 'seeded', tools: { r1v2: ['seeder'], r5: [] } },
  stubble: { label: 'Stubble field', title: 'Plain field · Stubble mowing', action: 'mown', tools: { r1v2: ['mower'], r5: ['r5Mower'] } },
  crops: { label: 'Row crops', title: 'Row crops · Spraying and rotavator', action: 'worked', tools: { r1v2: ['sprayer', 'rotavator'], r5: ['r5Sprayer'] } },
}
export const FIELD_IDS = Object.keys(FIELDS)
export const isField = (terrain) => Object.hasOwn(FIELDS, terrain)

/** Room around the worked area. The longest combination, R1V2 with seeder, needs 3.5 m to turn, more at slanting sides. */
export const HEADLAND = 4.2
export const SIZES = { small: ['Small', 12, 8], medium: ['Medium', 20, 12] }
export const SHAPES = { rectangle: 'Rectangle', irregular: 'Irregular' }
export const MAX_ROW_SPACING = 4
/** Free space (m) kept between the machine and the crop on each side. PLACEHOLDER. */
export const CROP_CLEARANCE = 0.1

/** `tool` follows the fitted tool (tools/toolStore.js). obstacles: rocks, stones and a shrub on the fields; off, the fields are clear. */
export const fieldSetup = createStore({ size: 'small', shape: 'rectangle', crop: 'tomato', stage: 'growing', rowSpacing: 0, seederUnits: 3, tool: null, obstacles: false })

export const cropSize = ({ crop, stage }) => CROPS[crop].stages[stage]

/** Rows can never be closer than the widest part of the robot and its tool, the clearance on both sides and the crop itself. */
export function minRowSpacing(setup = fieldSetup.get(), robot = simControls.get().robot) {
  const { height, width } = cropSize(setup)
  const tools = setup.tool ? [setup.tool] : FIELDS.crops.tools[robot]
  const half = Math.max(...tools.map((tool) => machineHalfWidth(robot, tool, { cropHeight: height })))
  return Math.ceil((2 * (half + CROP_CLEARANCE) + width) * 20) / 20 // full 5 cm
}

/** The spacing in use: what the user chose, or what is usual for the crop, but never below the minimum. */
export function rowSpacing(setup = fieldSetup.get(), robot = simControls.get().robot) {
  return Math.min(MAX_ROW_SPACING, Math.max(minRowSpacing(setup, robot), setup.rowSpacing || CROPS[setup.crop].spacing))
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

/** A convex polygon (corners in the order above) with every side moved outwards by `d`. */
export function grow(polygon, d) {
  const n = polygon.length
  const sides = polygon.map(([ax, az], i) => {
    const [bx, bz] = polygon[(i + 1) % n]
    const len = Math.hypot(bx - ax, bz - az)
    const [nx, nz] = [(bz - az) / len, -(bx - ax) / len] // outwards
    return { nx, nz, c: nx * ax + nz * az + d }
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
  const [, length, width] = SIZES[setup.size]
  const work = OUTLINES[setup.shape].map(([x, z]) => [(x * length) / 2, (z * width) / 2])
  const boundary = grow(work, HEADLAND)
  const crop = id === 'crops' ? { id: setup.crop, stage: setup.stage, spacing, inRow: CROPS[setup.crop].inRow, ...cropSize(setup) } : null
  let rows = []
  if (crop) {
    const usable = width - Math.min(crop.width, 0.6)
    const count = Math.floor(usable / spacing + 1e-6) + 1
    rows = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * spacing)
  }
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
  const start = { x: box.minX - (crop ? 1.9 + crop.width / 2 : 1.8), z: work[0][1] + 0.5, yaw: 0 }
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
  const key = id === 'crops' ? `${base} ${s.crop} ${s.stage} ${rowSpacing(s).toFixed(2)}` : base
  if (!cache.has(key)) {
    if (cache.size > 30) cache.clear() // moving the spacing slider makes many
    cache.set(key, { key, ...buildLayout(id, fieldSetup.get(), rowSpacing()) })
  }
  return cache.get(key)
}

/** Width (m) of one pass of the seeder: its rows continue at the same distance in the next pass. Two units leave out the middle one. */
export const seederWidth = ({ seederUnits } = fieldSetup.get()) => (seederUnits === 2 ? 4 : 3) * SEEDER_SPACING
