import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createRng, valueNoise2D } from '../terrain/noise.js'
import { getGroundHeight } from '../terrain/terrainDetail.js'
import { DEFAULT_TERRAIN, TERRAINS } from '../../sim/terrainTypes.js'
import { COURSE } from '../../sim/obstacleCourse.js'
import { fieldLayout, isField, layoutKey } from '../../fields/fieldSetup.js'

// Single definition of every rock in the world, shared by the renderer
// (Rocks.jsx) and the physics (surface.js). No React here, so it also runs in Node.
// Each terrain type has its own layout: the Rock terrain is exactly the Stage 2
// field; other terrains keep the test boulder and fewer scattered rocks.

const groundAt = (terrainId, x, z) => getGroundHeight(terrainId, x, z)

export const ROCK_VARIANTS = 6
export const ROCK_COLORS = ['#6c6358', '#5a554e', '#756a5b', '#4d4842']

// ---------------------------------------------------------------- geometry

/** Irregular, weathered rock shape: a displaced icosphere with fractured faces. */
function createRockGeometry(seed) {
  const rng = createRng(seed)
  let geometry = new THREE.IcosahedronGeometry(1, 4)
  geometry.deleteAttribute('normal')
  geometry.deleteAttribute('uv')
  geometry = mergeVertices(geometry) // shared vertices => no cracks when displaced

  const pos = geometry.attributes.position
  const v = new THREE.Vector3()
  const stretch = new THREE.Vector3(0.8 + rng() * 0.6, 0.55 + rng() * 0.35, 0.8 + rng() * 0.6)

  // A few random cutting planes give the rock flat, fractured faces.
  const planes = Array.from({ length: 5 }, () => {
    const n = new THREE.Vector3(rng() - 0.5, rng() - 0.3, rng() - 0.5).normalize()
    return { n, d: 0.65 + rng() * 0.25 }
  })

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const dir = v.clone().normalize()
    const n1 = valueNoise2D(dir.x * 2.2 + dir.y * 1.3 + seed, dir.z * 2.2 - dir.y * 0.7, seed)
    const n2 = valueNoise2D(dir.x * 6 + seed * 0.1, dir.z * 6 + dir.y * 6, seed + 9)
    v.multiplyScalar(1 + n1 * 0.22 + n2 * 0.06)
    for (const { n, d } of planes) {
      const dist = v.dot(n)
      if (dist > d) v.addScaledVector(n, -(dist - d))
    }
    v.multiply(stretch)
    if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.3 // flatter underside
    pos.setXYZ(i, v.x, v.y, v.z)
  }

  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  return geometry
}

let geometryCache = null
/** The shared rock shape variants (created once). */
export function getRockGeometries() {
  if (!geometryCache) {
    geometryCache = Array.from({ length: ROCK_VARIANTS }, (_, i) => createRockGeometry(101 + i * 17))
  }
  return geometryCache
}

// ------------------------------------------------------------------ layout

function insideCorridor(x, z, margin = 0) {
  const c = COURSE.corridor
  return x > c.minX - margin && x < c.maxX + margin && Math.abs(z) < c.halfWidth + margin
}

function createScatterRocks(rocks, terrainId) {
  const rng = createRng(4242)
  const keepRng = createRng(977) // separate stream: thinning never changes the Stage 2 layout
  const density = TERRAINS[terrainId].rockScatter
  const place = (count, minR, maxR, minS, maxS) => {
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2
      const radius = minR + Math.sqrt(rng()) * (maxR - minR)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      const s = minS + Math.pow(rng(), 2.2) * (maxS - minS)
      const variant = Math.floor(rng() * ROCK_VARIANTS)
      const color = Math.floor(rng() * ROCK_COLORS.length)
      const rotation = [(rng() - 0.5) * 0.4, rng() * Math.PI * 2, (rng() - 0.5) * 0.4]
      const scale = [s * (0.8 + rng() * 0.4), s * (0.7 + rng() * 0.5), s * (0.8 + rng() * 0.4)]
      // Keep the test path clear (random values are still drawn, so the rest of the layout is stable).
      const keep = keepRng() < density
      if (insideCorridor(x, z, s * 1.5) || !keep) continue
      rocks.push({ id: `S${rocks.length}`, variant, color, position: [x, groundAt(terrainId, x, z) - s * 0.12, z], rotation, scale })
    }
  }
  place(22, 2.6, 9, 0.08, 0.45) // small stones near the work area
  place(30, 9, 30, 0.15, 0.9) // scattered stones
  place(55, 30, 140, 0.4, 3.2) // boulders across the field
}

const COURSE_EMBED = 0.06 // how deep course rocks sit in the soil (m)

/** Course rocks are sized from their spec so their top is exactly `height` above the soil. */
function createCourseRocks(rocks, terrainId) {
  const geometries = getRockGeometries()
  const onPathAllowed = TERRAINS[terrainId].courseRocks
  COURSE.rocks.forEach((spec, i) => {
    // Path rocks (R*) only on the Rock terrain; the off-path boulder (B*) everywhere for collision tests.
    if (!onPathAllowed && !spec.id.startsWith('B')) return
    const box = geometries[spec.variant].boundingBox
    const sx = spec.length / (box.max.x - box.min.x)
    const sz = spec.width / (box.max.z - box.min.z)
    const sy = (spec.height + COURSE_EMBED) / box.max.y
    const ground = groundAt(terrainId, spec.x, spec.z)
    rocks.push({
      id: spec.id,
      course: true,
      variant: spec.variant,
      color: i % ROCK_COLORS.length,
      position: [spec.x, ground - COURSE_EMBED, spec.z],
      rotation: [0, THREE.MathUtils.degToRad(spec.yawDeg), 0],
      scale: [sx, sy, sz],
    })
  })
}

/** Rocks and stones of a field, with their top `height` above the soil. Shrubs are drawn by fields/FieldScenery.jsx. */
function createFieldRocks(rocks, terrainId) {
  const geometries = getRockGeometries()
  fieldLayout(terrainId).obstacles.filter((o) => o.kind !== 'shrub').forEach((o, i) => {
    const box = geometries[o.variant].boundingBox
    const embed = o.r * 0.15
    const wide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
    rocks.push({
      id: o.id,
      field: true,
      variant: o.variant,
      color: i % ROCK_COLORS.length,
      position: [o.x, groundAt(terrainId, o.x, o.z) - embed, o.z],
      rotation: [0, i * 1.3, 0],
      scale: [(2 * o.r) / wide, (o.height + embed) / box.max.y, (2 * o.r) / wide],
    })
  })
}

const FIELD_MARGIN = 3 // m beside the corridor that is also cleared for field work

/** Rocks a farmer would have cleared before working the field: those on and beside the test path. */
const isCleared = ({ id, course, field, position: [x, , z] }) => !field && (course ? !id.startsWith('B') : insideCorridor(x, z, FIELD_MARGIN))

const layoutCache = new Map()
/** The rocks of a field move with its layout. */
const cacheId = (terrainId) => (isField(terrainId) ? layoutKey(terrainId) : terrainId)
/**
 * Every rock instance for a terrain: { id, variant, color, position, rotation, scale, course? }.
 * `cleared`: the layout while a tool is fitted, without the rocks on and beside the test path.
 */
export function getRockLayout(terrainId = DEFAULT_TERRAIN, cleared = false) {
  const id = cacheId(terrainId)
  if (cleared) {
    const key = `${id} cleared`
    if (!layoutCache.has(key)) layoutCache.set(key, getRockLayout(terrainId).filter((r) => !isCleared(r)))
    return layoutCache.get(key)
  }
  if (!layoutCache.has(id)) {
    const rocks = []
    if (isField(terrainId)) createFieldRocks(rocks, terrainId)
    else {
      createCourseRocks(rocks, terrainId)
      createScatterRocks(rocks, terrainId)
    }
    layoutCache.set(id, rocks)
  }
  return layoutCache.get(id)
}

// --------------------------------------------------------- collision bake
// Each rock's top surface is rasterised once into its own small height grid
// (a top-down depth buffer of the real triangles). Lookups are then O(1).

const BUCKET = 4 // metres per spatial-hash bucket
const bucketKey = (bx, bz) => (bx + 4096) * 8192 + (bz + 4096) // numeric key: no string allocation per lookup

function bakeRock(rock, geometry) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...rock.position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rock.rotation)),
    new THREE.Vector3(...rock.scale),
  )
  const src = geometry.attributes.position
  const index = geometry.index.array
  const world = new Float32Array(src.count * 3)
  const v = new THREE.Vector3()
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, maxY = -Infinity
  for (let i = 0; i < src.count; i++) {
    v.fromBufferAttribute(src, i).applyMatrix4(m)
    world[i * 3] = v.x
    world[i * 3 + 1] = v.y
    world[i * 3 + 2] = v.z
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x)
    minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z)
    maxY = Math.max(maxY, v.y)
  }

  const span = Math.max(maxX - minX, maxZ - minZ)
  const cell = Math.min(Math.max(span / 64, 0.025), 0.08)
  const nx = Math.ceil((maxX - minX) / cell) + 1
  const nz = Math.ceil((maxZ - minZ) / cell) + 1
  const heights = new Float32Array(nx * nz).fill(-Infinity)

  for (let t = 0; t < index.length; t += 3) {
    const ia = index[t] * 3, ib = index[t + 1] * 3, ic = index[t + 2] * 3
    const ax = world[ia], ay = world[ia + 1], az = world[ia + 2]
    const bx = world[ib], by = world[ib + 1], bz = world[ib + 2]
    const cx = world[ic], cy = world[ic + 1], cz = world[ic + 2]
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    if (Math.abs(det) < 1e-12) continue
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - minX) / cell))
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - minX) / cell))
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - minZ) / cell))
    const j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) - minZ) / cell))
    for (let j = j0; j <= j1; j++) {
      const pz = minZ + j * cell
      for (let i = i0; i <= i1; i++) {
        const px = minX + i * cell
        const w1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det
        const w2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det
        const w3 = 1 - w1 - w2
        if (w1 < -1e-6 || w2 < -1e-6 || w3 < -1e-6) continue
        const y = w1 * ay + w2 * by + w3 * cy
        const k = i + j * nx
        if (y > heights[k]) heights[k] = y
      }
    }
  }
  return { id: rock.id, minX, maxX, minZ, maxZ, maxY, cell, nx, nz, heights }
}

const collisionCache = new Map()
function getRockCollision(terrainId, cleared = false) {
  const cacheKey = cleared ? `${cacheId(terrainId)} cleared` : cacheId(terrainId)
  if (collisionCache.has(cacheKey)) return collisionCache.get(cacheKey)
  const geometries = getRockGeometries()
  let baked
  if (cleared) {
    const left = new Set(getRockLayout(terrainId, true).map((r) => r.id))
    baked = getRockCollision(terrainId).baked.filter((r) => left.has(r.id))
  } else baked = getRockLayout(terrainId).map((rock) => bakeRock(rock, geometries[rock.variant]))
  const buckets = new Map()
  for (const r of baked) {
    for (let bx = Math.floor(r.minX / BUCKET); bx <= Math.floor(r.maxX / BUCKET); bx++) {
      for (let bz = Math.floor(r.minZ / BUCKET); bz <= Math.floor(r.maxZ / BUCKET); bz++) {
        const key = bucketKey(bx, bz)
        if (!buckets.has(key)) buckets.set(key, [])
        buckets.get(key).push(r)
      }
    }
  }
  const result = { baked, buckets }
  collisionCache.set(cacheKey, result)
  return result
}

/** Build a terrain's rock collision data now (otherwise built on first lookup). */
export function prepareRockCollision(terrainId = DEFAULT_TERRAIN) {
  getRockCollision(terrainId)
}

function sampleRock(r, x, z) {
  const fx = (x - r.minX) / r.cell
  const fz = (z - r.minZ) / r.cell
  const i = Math.floor(fx)
  const j = Math.floor(fz)
  if (i < 0 || j < 0 || i >= r.nx - 1 || j >= r.nz - 1) return -Infinity
  const u = fx - i
  const w = fz - j
  const h00 = r.heights[i + j * r.nx]
  const h10 = r.heights[i + 1 + j * r.nx]
  const h01 = r.heights[i + (j + 1) * r.nx]
  const h11 = r.heights[i + 1 + (j + 1) * r.nx]
  if (h00 === -Infinity || h10 === -Infinity || h01 === -Infinity || h11 === -Infinity) {
    // Rock outline: use the highest covered corner (edges are buried in soil anyway).
    return Math.max(h00, h10, h01, h11)
  }
  return (h00 * (1 - u) + h10 * u) * (1 - w) + (h01 * (1 - u) + h11 * u) * w
}

/** True if one of the rocks that are cleared for field work lies within `distance` of (x, z). */
export function nearClearedRock(x, z, distance, terrainId = DEFAULT_TERRAIN) {
  return getRockLayout(terrainId).some((r) => isCleared(r) && Math.hypot(r.position[0] - x, r.position[2] - z) < distance)
}

/**
 * Highest rock surface at (x, z), or -Infinity if no rock is there.
 * `out.rockId` receives the id of the rock that was hit (or null).
 */
export function getRockHeight(x, z, out, terrainId = DEFAULT_TERRAIN, cleared = false) {
  const list = getRockCollision(terrainId, cleared).buckets.get(bucketKey(Math.floor(x / BUCKET), Math.floor(z / BUCKET)))
  let best = -Infinity
  let id = null
  if (list) {
    for (const r of list) {
      if (x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) continue
      const h = sampleRock(r, x, z)
      if (h > best) {
        best = h
        id = r.id
      }
    }
  }
  if (out) out.rockId = id
  return best
}
