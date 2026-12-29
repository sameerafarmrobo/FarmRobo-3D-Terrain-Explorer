import { getGroundHeight } from '../scene/terrain/terrainDetail.js'
import { getRockHeight } from '../scene/rocks/rockField.js'
import { simControls } from './simStore.js'
import { DEFAULT_TERRAIN } from './terrainTypes.js'

// The active terrain type, shared by physics sampling and rendering helpers.
let activeTerrain = DEFAULT_TERRAIN
export const getActiveTerrain = () => activeTerrain
export function setActiveTerrain(id) {
  activeTerrain = id
}

/** Soil surface (no rocks) for a terrain type: base hills + terrain relief. */
export function sampleGround(x, z, terrainId = activeTerrain) {
  return getGroundHeight(terrainId, x, z)
}

const rockHit = { rockId: null }

/**
 * Solid surface height at (x, z) on the active terrain: the higher of the soil
 * surface and any rock top. `out.rockId` is set to the rock id, or null for soil.
 */
export function sampleSurface(x, z, out) {
  const ground = sampleGround(x, z, activeTerrain)
  const rock = getRockHeight(x, z, rockHit, activeTerrain, simControls.get().pathCleared)
  if (rock > ground) {
    if (out) out.rockId = rockHit.rockId
    return rock
  }
  if (out) out.rockId = null
  return ground
}
