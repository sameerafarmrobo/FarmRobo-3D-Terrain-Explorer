import { fbm2D, smoothstep, valueNoise2D } from './noise.js'
import { getTerrainMeshHeight, TERRAIN_SEGMENTS, TERRAIN_SIZE } from './heightField.js'
import { COURSE } from '../../sim/obstacleCourse.js'
import { fieldHeight } from '../../fields/fieldGround.js'
import { isField } from '../../fields/fieldSetup.js'

// Fine surface relief for each terrain type, added on top of the base hills.
// It exists inside the "detail patch" around the test path, where the ground
// is rendered at high resolution; it fades to zero at the patch border so the
// patch joins the coarse base terrain without cracks.

const CELL = TERRAIN_SIZE / TERRAIN_SEGMENTS
const HALF = TERRAIN_SIZE / 2
const snapDown = (v) => -HALF + Math.floor((v + HALF) / CELL) * CELL
const snapUp = (v) => -HALF + Math.ceil((v + HALF) / CELL) * CELL

/** Patch rectangle, snapped to base-terrain cell edges (base mesh leaves a hole here). */
export const DETAIL_PATCH = {
  minX: snapDown(COURSE.corridor.minX),
  maxX: snapUp(COURSE.corridor.maxX),
  minZ: snapDown(-5.5),
  maxZ: snapUp(5.5),
  spacing: 0.08, // m between patch vertices
}
const FADE = 1.2 // m over which relief fades out at the patch border

/** 1 inside the patch, fading to 0 at its border. */
export function patchMask(x, z) {
  const p = DETAIL_PATCH
  const d = Math.min(x - p.minX, p.maxX - x, z - p.minZ, p.maxZ - z)
  return d <= 0 ? 0 : smoothstep(0, FADE, d)
}

// Puddle hollows in the mud terrain: { x, z, r (m), depth (m) }
export const MUD_PUDDLES = [
  { x: -10.5, z: 0.4, r: 1.5, depth: 0.09 },
  { x: -2.0, z: -0.7, r: 1.2, depth: 0.08 },
  { x: 5.5, z: 0.9, r: 1.8, depth: 0.1 },
  { x: 13.0, z: -0.3, r: 1.4, depth: 0.085 },
  { x: 8.5, z: -3.4, r: 1.1, depth: 0.07 },
  { x: -6.5, z: 3.2, r: 1.3, depth: 0.07 },
]
const RUT_Z = [-0.64, 0.64] // old wheel ruts from earlier vehicles, along the path
const RUT_HALF_WIDTH = 0.16

function sandDetail(x, z) {
  // Wind ripples (~0.55 m wavelength) bending gently, on low dune swells.
  const bend = fbm2D(x * 0.08, z * 0.08, { octaves: 2, seed: 901 }) * 2.2
  const ripples = Math.sin((x * 0.92 + z * 0.39) * (2 * Math.PI / 0.55) + bend) * 0.012
  const swells = fbm2D(x * 0.07, z * 0.11, { octaves: 3, seed: 902 }) * 0.22
  const soft = fbm2D(x * 0.8, z * 0.8, { octaves: 2, seed: 903 }) * 0.012
  return swells + ripples * (0.6 + 0.4 * valueNoise2D(x * 0.3, z * 0.3, 904)) + soft
}

function mudDetail(x, z) {
  let h = fbm2D(x * 0.35, z * 0.35, { octaves: 3, seed: 911 }) * 0.035 // clods and lumps
  // Ruts: shallow grooves with raised lips, wandering slightly
  const wander = fbm2D(x * 0.05, 3.1, { octaves: 2, seed: 912 }) * 0.25
  for (const rz of RUT_Z) {
    const d = Math.abs(z - rz - wander) / RUT_HALF_WIDTH
    const depth = 0.05 * (0.7 + 0.3 * valueNoise2D(x * 0.4, rz, 913))
    if (d < 1) h -= depth * (1 - d * d)
    else if (d < 1.8) h += 0.015 * Math.sin(((d - 1) / 0.8) * Math.PI) // squeezed-up lip
  }
  for (const p of MUD_PUDDLES) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r
    if (d < 1) h -= p.depth * (1 - smoothstep(0.35, 1, d))
  }
  return h
}

function grassDetail(x, z) {
  // Tussocks: clumpy bumps a few cm high plus gentle undulation.
  const clumps = Math.max(0, fbm2D(x * 1.4, z * 1.4, { octaves: 3, seed: 921 }) + 0.1) * 0.06
  const gentle = fbm2D(x * 0.18, z * 0.18, { octaves: 2, seed: 922 }) * 0.05
  return clumps + gentle
}

const DETAIL = { rock: null, sand: sandDetail, mud: mudDetail, grass: grassDetail }

/** Relief height (m) to add to the base terrain at (x, z) for a terrain type (analytic). */
export function getDetailHeight(terrainId, x, z) {
  const fn = DETAIL[terrainId]
  if (!fn) return 0
  const m = patchMask(x, z)
  return m === 0 ? 0 : fn(x, z) * m
}

export const hasDetail = (terrainId) => !!DETAIL[terrainId]

// ---------------------------------------------------------------------------
// Patch height grid: computed once per terrain and shared by the patch mesh
// and the physics, so wheels touch exactly the rendered triangles (and the
// physics never re-evaluates noise per wheel sample).

const PATCH_NX = Math.round((DETAIL_PATCH.maxX - DETAIL_PATCH.minX) / DETAIL_PATCH.spacing)
const PATCH_NZ = Math.round((DETAIL_PATCH.maxZ - DETAIL_PATCH.minZ) / DETAIL_PATCH.spacing)
const PATCH_DX = (DETAIL_PATCH.maxX - DETAIL_PATCH.minX) / PATCH_NX
const PATCH_DZ = (DETAIL_PATCH.maxZ - DETAIL_PATCH.minZ) / PATCH_NZ
const patchCache = new Map()

/**
 * Ground heights at every patch vertex for a terrain with relief:
 * { heights, nx, nz, dx, dz } with index = ix + iz * nx (x and z increasing).
 */
export function getPatchGrid(terrainId) {
  if (!hasDetail(terrainId)) return null
  if (patchCache.has(terrainId)) return patchCache.get(terrainId)
  const nx = PATCH_NX + 1
  const nz = PATCH_NZ + 1
  const heights = new Float32Array(nx * nz)
  for (let iz = 0; iz < nz; iz++) {
    const z = DETAIL_PATCH.minZ + iz * PATCH_DZ
    for (let ix = 0; ix < nx; ix++) {
      const x = DETAIL_PATCH.minX + ix * PATCH_DX
      heights[ix + iz * nx] = getTerrainMeshHeight(x, z) + getDetailHeight(terrainId, x, z)
    }
  }
  const grid = { heights, nx, nz, dx: PATCH_DX, dz: PATCH_DZ }
  patchCache.set(terrainId, grid)
  return grid
}

/** Height on the patch grid, using the patch mesh's triangle split (a,b,d)/(b,c,d). */
function samplePatchGrid(g, x, z) {
  const fx = Math.min((x - DETAIL_PATCH.minX) / g.dx, g.nx - 1 - 1e-6)
  const fz = Math.min((z - DETAIL_PATCH.minZ) / g.dz, g.nz - 1 - 1e-6)
  const ix = Math.floor(fx)
  const iz = Math.floor(fz)
  const u = fx - ix
  const v = fz - iz
  const h = g.heights
  const a = h[ix + iz * g.nx]
  const d = h[ix + 1 + iz * g.nx]
  const b = h[ix + (iz + 1) * g.nx]
  const c = h[ix + 1 + (iz + 1) * g.nx]
  if (u + v <= 1) return a + u * (d - a) + v * (b - a)
  return c + (1 - u) * (b - c) + (1 - v) * (d - c)
}

/** Rendered soil height (no rocks) at (x, z) for a terrain type. */
export function getGroundHeight(terrainId, x, z) {
  if (isField(terrainId)) return fieldHeight(terrainId, x, z)
  const p = DETAIL_PATCH
  if (x > p.minX && x < p.maxX && z > p.minZ && z < p.maxZ) {
    const g = getPatchGrid(terrainId)
    if (g) return samplePatchGrid(g, x, z)
  }
  return getTerrainMeshHeight(x, z)
}

/** Wetness 0..1 (mud puddle centres / ruts) used for colouring. */
export function getMudWetness(x, z) {
  let w = 0
  for (const p of MUD_PUDDLES) {
    const d = Math.hypot(x - p.x, z - p.z) / p.r
    w = Math.max(w, 1 - smoothstep(0.5, 1.15, d))
  }
  for (const rz of RUT_Z) w = Math.max(w, (1 - smoothstep(0.6, 1.4, Math.abs(z - rz) / RUT_HALF_WIDTH)) * 0.6)
  return w * patchMask(x, z)
}
