import * as THREE from 'three'
import { fbm2D, smoothstep } from './noise.js'
import { TERRAIN_SEED } from './heightField.js'
import { depthInside } from '../../fields/fieldSetup.js'

// Ground colour of the fields. Used for both the coarse land and the fine grid of
// the field, so the two meet without a visible seam.

const C = (hex) => new THREE.Color(hex)
const F = {
  soil: { seeding: [C('#6a4a31'), C('#8b6646')], stubble: [C('#8a7044'), C('#a88d58')], crops: [C('#5e432e'), C('#7d5d40')] },
  headland: [C('#7a6040'), C('#94794f')],
  bund: [C('#6f5a3a'), C('#6a7a3a')],
  land: [C('#5d7234'), C('#968a50')],
}
const tmp = new THREE.Color()

/** Ground of a field: worked soil, the headland around it, the grassy bund, and farm land outside. */
export function fieldColor({ id, work, boundary }, x, z, slope, out) {
  const tone = fbm2D(x * 0.5, z * 0.5, { octaves: 3, seed: TERRAIN_SEED + 700 }) * 0.5 + 0.5
  const wide = fbm2D(x * 0.045, z * 0.045, { octaves: 3, seed: TERRAIN_SEED + 710 }) * 0.5 + 0.5
  out.copy(F.land[0]).lerp(F.land[1], smoothstep(0.35, 0.75, wide) * 0.8 + (tone - 0.5) * 0.3)
  const inside = depthInside(boundary, x, z)
  if (inside < -2) return out
  out.lerp(tmp.copy(F.bund[0]).lerp(F.bund[1], tone), smoothstep(-1.4, -1, inside))
  out.lerp(tmp.copy(F.headland[0]).lerp(F.headland[1], tone), smoothstep(-0.2, 0.15, inside))
  if (inside > 0) out.lerp(tmp.copy(F.soil[id][0]).lerp(F.soil[id][1], tone), smoothstep(-0.12, 0.12, depthInside(work, x, z)))
  return out.lerp(F.soil.crops[0], smoothstep(0.05, 0.3, slope) * 0.3)
}

/** Material settings per field. */
export const GROUND_MATERIAL = {
  seeding: { roughness: 0.97, envMapIntensity: 0.5, repeat: 1.6 },
  stubble: { roughness: 0.96, envMapIntensity: 0.5, repeat: 2 },
  crops: { roughness: 0.96, envMapIntensity: 0.5, repeat: 2 },
}
