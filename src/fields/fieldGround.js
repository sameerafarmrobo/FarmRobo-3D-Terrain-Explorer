import { fbm2D, smoothstep } from '../scene/terrain/noise.js'
import { getTerrainHeight, TERRAIN_SEGMENTS, TERRAIN_SIZE } from '../scene/terrain/heightField.js'
import { depthInside, fieldLayout } from './fieldSetup.js'

// Shape of the ground of the fields: level farm land with a bund round the field, and a fine relief that fits its
// use. As for the test terrains, picture and physics read the same grids.

const GRID_N = TERRAIN_SEGMENTS + 1
const CELL = TERRAIN_SIZE / TERRAIN_SEGMENTS
const HALF = TERRAIN_SIZE / 2
const BUND = { height: 0.24, middle: 0.55, half: 0.5 } // m outside the boundary

const levelLand = (x, z) => fbm2D(x * 0.025, z * 0.025, { octaves: 2, seed: 71 }) * 0.22

let base = null
/** Coarse grid of the whole landscape: level around the field, the usual hills far away. */
export function getFieldBase() {
  if (base) return base
  base = new Float32Array(GRID_N * GRID_N)
  for (let iz = 0; iz < GRID_N; iz++) {
    const z = -HALF + iz * CELL
    for (let ix = 0; ix < GRID_N; ix++) {
      const x = -HALF + ix * CELL
      const hills = smoothstep(45, 100, Math.hypot(x, z))
      base[ix + iz * GRID_N] = levelLand(x, z) + (hills ? getTerrainHeight(x, z) * hills * 0.8 : 0)
    }
  }
  return base
}
const BASE_GRID = { nx: GRID_N, nz: GRID_N, dx: CELL, dz: CELL, minX: -HALF, minZ: -HALF }

/** Height on a grid whose squares are split like the meshes: (a, b, d) and (b, c, d). */
export function sampleGrid(g, h, x, z) {
  const fx = Math.min(Math.max((x - g.minX) / g.dx, 0), g.nx - 1 - 1e-6)
  const fz = Math.min(Math.max((z - g.minZ) / g.dz, 0), g.nz - 1 - 1e-6)
  const ix = Math.floor(fx)
  const iz = Math.floor(fz)
  const u = fx - ix
  const v = fz - iz
  const a = h[ix + iz * g.nx]
  const d = h[ix + 1 + iz * g.nx]
  const b = h[ix + (iz + 1) * g.nx]
  const c = h[ix + 1 + (iz + 1) * g.nx]
  return u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c)
}

function relief(layout, x, z) {
  const depth = depthInside(layout.boundary, x, z)
  const u = (-depth - BUND.middle) / BUND.half
  if (Math.abs(u) < 1) return BUND.height * (1 - u * u) ** 2 * (0.9 + 0.1 * fbm2D(x * 0.8, z * 0.8, { octaves: 2, seed: 72 }))
  if (depth < 0) return fbm2D(x * 0.9, z * 0.9, { octaves: 2, seed: 73 }) * 0.02
  const inWork = smoothstep(-0.2, 0.2, depthInside(layout.work, x, z))
  const rough = fbm2D(x * 1.6, z * 1.6, { octaves: 2, seed: 74 })
  if (layout.id === 'seeding') return rough * 0.012 + inWork * (Math.sin((z * 2 * Math.PI) / 0.24) * 0.007 + fbm2D(x * 5, z * 5, { octaves: 2, seed: 75 }) * 0.014)
  if (layout.id === 'stubble') return rough * 0.016
  // Row crops stand on low beds
  let bed = 0
  for (const r of layout.rows) bed = Math.max(bed, 1 - smoothstep(0.1, 0.3, Math.abs(z - r)))
  return rough * 0.01 + bed * inWork * 0.06
}

const SPACING = 0.09
let patch = null
/** Fine grid over the field, cut to the squares of the coarse grid it replaces. */
export function getFieldPatch(id) {
  const layout = fieldLayout(id)
  if (patch?.key === layout.key) return patch
  const { outerBox: b } = layout
  const down = (v) => -HALF + Math.floor((v + HALF) / CELL) * CELL
  const up = (v) => -HALF + Math.ceil((v + HALF) / CELL) * CELL
  const rect = { minX: down(b.minX - 1.6), maxX: up(b.maxX + 1.6), minZ: down(b.minZ - 1.6), maxZ: up(b.maxZ + 1.6) }
  const nx = Math.round((rect.maxX - rect.minX) / SPACING) + 1
  const nz = Math.round((rect.maxZ - rect.minZ) / SPACING) + 1
  const g = { key: layout.key, ...rect, nx, nz, dx: (rect.maxX - rect.minX) / (nx - 1), dz: (rect.maxZ - rect.minZ) / (nz - 1) }
  g.heights = new Float32Array(nx * nz)
  const land = getFieldBase()
  for (let iz = 0; iz < nz; iz++) {
    const z = g.minZ + iz * g.dz
    for (let ix = 0; ix < nx; ix++) {
      const x = g.minX + ix * g.dx
      const fade = smoothstep(0, 0.6, Math.min(x - rect.minX, rect.maxX - x, z - rect.minZ, rect.maxZ - z))
      g.heights[ix + iz * nx] = sampleGrid(BASE_GRID, land, x, z) + (fade ? relief(layout, x, z) * fade : 0)
    }
  }
  patch = g
  return g
}

export function fieldHeight(id, x, z) {
  const g = getFieldPatch(id)
  return x > g.minX && x < g.maxX && z > g.minZ && z < g.maxZ ? sampleGrid(g, g.heights, x, z) : fieldBaseHeight(x, z)
}
export const fieldBaseHeight = (x, z) => sampleGrid(BASE_GRID, getFieldBase(), x, z)
