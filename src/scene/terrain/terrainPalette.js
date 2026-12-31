import * as THREE from 'three'
import { fbm2D, smoothstep } from './noise.js'
import { TERRAIN_SEED } from './heightField.js'
import { getMudWetness } from './terrainDetail.js'
import { depthInside } from '../../fields/fieldSetup.js'

// Ground colour per terrain type. Used for both the coarse base terrain and the
// high-resolution detail patch, so the two meet without a visible seam.

const C = (hex) => new THREE.Color(hex)
const P = {
  rock: { soilDark: C('#5a4330'), soilLight: C('#8a6a4a'), dryGrass: C('#8f8a4f'), greenGrass: C('#4d6b2e'), rocky: C('#7b7368') },
  sand: { light: C('#dcc49a'), dark: C('#b9976a'), crest: C('#e8d6b0'), scrub: C('#9c9264'), compact: C('#a88a62') },
  mud: { wet: C('#2e2219'), dark: C('#45321f'), dry: C('#6e543a'), crust: C('#857055'), moss: C('#4b5228') },
  grass: { dark: C('#3b5e24'), mid: C('#557f31'), light: C('#78993f'), dry: C('#9a9455'), soil: C('#6b5238') },
}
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

/**
 * Writes the ground colour at (x, z) into `out`.
 * slope: 0 = flat, larger = steeper (1 − normal.y). relief: local relief height (m), patch only.
 */
export function groundColor(terrainId, x, z, slope, out, relief = 0) {
  const r = Math.hypot(x, z)
  const fb = (fx, oct, seed) => fbm2D(x * fx, z * fx, { octaves: oct, seed: TERRAIN_SEED + seed })

  switch (terrainId) {
    case 'sand': {
      const p = P.sand
      const tone = fb(0.04, 4, 600) * 0.5 + 0.5
      out.copy(p.dark).lerp(p.light, smoothstep(0.2, 0.8, tone))
      out.lerp(p.crest, smoothstep(0.02, 0.12, relief) * 0.5) // sunlit ripple crests / swells
      const scrub = smoothstep(0.35, 0.6, fb(0.03, 4, 300))
      out.lerp(p.scrub, scrub * 0.45)
      out.lerp(p.compact, smoothstep(0.08, 0.3, slope) * 0.6)
      return out
    }
    case 'mud': {
      const p = P.mud
      const tone = fb(0.06, 4, 610) * 0.5 + 0.5
      out.copy(p.dark).lerp(p.dry, smoothstep(0.35, 0.8, tone))
      out.lerp(p.crust, smoothstep(0.65, 0.9, tone) * 0.5) // dried crust patches
      const wet = Math.max(smoothstep(0.1, 0.45, fb(0.09, 3, 620)) * 0.6, getMudWetness(x, z))
      out.lerp(p.wet, wet)
      const moss = smoothstep(0.3, 0.55, fb(0.03, 4, 300)) // weedy margins
      out.lerp(p.moss, moss * 0.55)
      return out
    }
    case 'grass': {
      const p = P.grass
      const lush = fb(0.05, 3, 400) * 0.5 + 0.5
      const fine = fb(0.6, 2, 630) * 0.5 + 0.5
      out.copy(p.dark).lerp(p.mid, smoothstep(0.2, 0.7, lush))
      out.lerp(p.light, smoothstep(0.55, 0.9, fine) * 0.45)
      out.lerp(p.dry, smoothstep(0.35, 0.65, fb(0.025, 4, 640)) * 0.35)
      out.lerp(p.soil, smoothstep(0.12, 0.35, slope) * 0.5) // bare earth on steep banks
      return out
    }
    default: {
      // Rock terrain: the Stage 1/2 soil and grass field, unchanged.
      const p = P.rock
      const vegetation = smoothstep(-0.15, 0.35, fb(0.03, 4, 300))
      const lushness = smoothstep(-0.3, 0.5, fb(0.05, 3, 400))
      const soilTone = fb(0.25, 2, 500) * 0.5 + 0.5
      out.copy(p.soilDark).lerp(p.soilLight, soilTone)
      const workArea = 1 - smoothstep(6, 16, r)
      const grassAmount = vegetation * (1 - workArea * 0.85)
      tmp.copy(p.dryGrass).lerp(p.greenGrass, lushness)
      out.lerp(tmp, grassAmount * 0.85)
      out.lerp(p.rocky, smoothstep(0.08, 0.3, slope) * 0.7)
      return out
    }
  }
}

/** Material settings per terrain (wet mud is glossier). */
export const GROUND_MATERIAL = {
  rock: { roughness: 0.96, envMapIntensity: 0.6, repeat: 3 },
  sand: { roughness: 0.98, envMapIntensity: 0.55, repeat: 2 },
  mud: { roughness: 0.62, envMapIntensity: 0.9, repeat: 3 },
  grass: { roughness: 0.92, envMapIntensity: 0.5, repeat: 1.5 },
  seeding: { roughness: 0.97, envMapIntensity: 0.5, repeat: 1.6 },
  stubble: { roughness: 0.96, envMapIntensity: 0.5, repeat: 2 },
  crops: { roughness: 0.96, envMapIntensity: 0.5, repeat: 2 },
}
