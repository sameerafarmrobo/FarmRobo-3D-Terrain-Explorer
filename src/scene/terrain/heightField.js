import { fbm2D, smoothstep } from './noise.js'

// Single source of truth for the ground shape. Everything that sits on the
// ground (rocks, grass, the robot) samples this function.

export const TERRAIN_SIZE = 400 // metres, square (edges hidden by fog)
export const TERRAIN_SEGMENTS = 440 // ~0.9 m grid resolution
export const TERRAIN_SEED = 7

// Radius around the origin that is kept fairly level as the robot's work area.
const WORK_AREA_INNER = 3.5
const WORK_AREA_OUTER = 22

/** Ground height (metres) at world position (x, z). */
export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z)

  // Broad rolling hills across the whole field.
  const hills = fbm2D(x * 0.012, z * 0.012, { octaves: 4, seed: TERRAIN_SEED }) * 9

  // Medium undulations: ruts, mounds and dips a robot would have to cross.
  const mounds = fbm2D(x * 0.09, z * 0.09, { octaves: 3, seed: TERRAIN_SEED + 100 }) * 0.55

  // Fine surface roughness.
  const rough = fbm2D(x * 0.6, z * 0.6, { octaves: 2, seed: TERRAIN_SEED + 200 }) * 0.04

  // Hills fade in away from the work area; the work area stays near y = 0
  // but keeps its small bumps, so the ground around the robot is uneven.
  const hillMask = smoothstep(WORK_AREA_INNER, WORK_AREA_OUTER * 2.5, r)
  const moundMask = 0.25 + 0.75 * smoothstep(WORK_AREA_INNER * 0.5, WORK_AREA_OUTER, r)

  return hills * hillMask + mounds * moundMask + rough
}

// ---------------------------------------------------------------------------
// Rendered-mesh height grid
// The ground mesh is a grid of (SEGMENTS + 1)^2 vertices. Physics samples the
// same grid with the same triangle split, so wheels touch exactly what is drawn.

const GRID_N = TERRAIN_SEGMENTS + 1
const CELL = TERRAIN_SIZE / TERRAIN_SEGMENTS
const HALF = TERRAIN_SIZE / 2
let gridCache = null

/** Heights at every mesh vertex, row-major: index = ix + iz * GRID_N (x and z increasing). */
export function getTerrainGrid() {
  if (gridCache) return gridCache
  gridCache = new Float32Array(GRID_N * GRID_N)
  for (let iz = 0; iz < GRID_N; iz++) {
    const z = -HALF + iz * CELL
    for (let ix = 0; ix < GRID_N; ix++) {
      gridCache[ix + iz * GRID_N] = getTerrainHeight(-HALF + ix * CELL, z)
    }
  }
  return gridCache
}

/** Height of the rendered terrain mesh at (x, z), matching its triangulation. */
export function getTerrainMeshHeight(x, z) {
  const grid = getTerrainGrid()
  const fx = Math.min(Math.max((x + HALF) / CELL, 0), TERRAIN_SEGMENTS - 1e-6)
  const fz = Math.min(Math.max((z + HALF) / CELL, 0), TERRAIN_SEGMENTS - 1e-6)
  const ix = Math.floor(fx)
  const iz = Math.floor(fz)
  const u = fx - ix
  const v = fz - iz
  const a = grid[ix + iz * GRID_N] // (x0, z0)
  const d = grid[ix + 1 + iz * GRID_N] // (x1, z0)
  const b = grid[ix + (iz + 1) * GRID_N] // (x0, z1)
  const c = grid[ix + 1 + (iz + 1) * GRID_N] // (x1, z1)
  // PlaneGeometry splits each cell into (a, b, d) and (b, c, d)
  if (u + v <= 1) return a + u * (d - a) + v * (b - a)
  return c + (1 - u) * (b - c) + (1 - v) * (d - c)
}

/** Approximate surface normal via central differences. Returns [nx, ny, nz]. */
export function getTerrainNormal(x, z, eps = 0.25) {
  const hl = getTerrainHeight(x - eps, z)
  const hr = getTerrainHeight(x + eps, z)
  const hd = getTerrainHeight(x, z - eps)
  const hu = getTerrainHeight(x, z + eps)
  const nx = hl - hr
  const ny = 2 * eps
  const nz = hd - hu
  const len = Math.hypot(nx, ny, nz)
  return [nx / len, ny / len, nz / len]
}
