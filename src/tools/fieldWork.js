import { sampleGround } from '../sim/surface.js'

// What the tools leave behind: worked soil, loose pieces (clods, seeds, clippings) and mist.
// Fixed-size buffers filled by the tools and drawn by FieldEffects.jsx. No React state.

// ---- Worked soil: a strip laid over the terrain, one segment per ROW_STEP of travel ----

export const STRIP_COLUMNS = 29
export const ROW_STEP = 0.06 // m
const SEGMENTS = 900
const ROW_FLOATS = STRIP_COLUMNS * 3
const LAY_HEIGHT = 0.007 // m above the terrain, against flicker

export const strip = {
  segments: SEGMENTS,
  position: new Float32Array(SEGMENTS * 2 * ROW_FLOATS),
  normal: new Float32Array(SEGMENTS * 2 * ROW_FLOATS),
  color: new Float32Array(SEGMENTS * 2 * STRIP_COLUMNS * 4),
  written: 0,
}

const newRow = () => ({
  position: new Float32Array(ROW_FLOATS),
  normal: new Float32Array(ROW_FLOATS),
  color: new Float32Array(STRIP_COLUMNS * 4),
})

/**
 * One cross-section of worked ground at (x, z), across the travel direction.
 * profile(z, u) returns [height m, brightness, opacity]; z in metres, u = -1..1.
 */
export function soilRow(x, z, dirX, dirZ, halfWidth, color, strength, profile) {
  const row = newRow()
  const e = 0.12
  const slopeX = (sampleGround(x + e, z) - sampleGround(x - e, z)) / (2 * e)
  const slopeZ = (sampleGround(x, z + e) - sampleGround(x, z - e)) / (2 * e)
  const heights = []
  for (let c = 0; c < STRIP_COLUMNS; c++) {
    const u = (c / (STRIP_COLUMNS - 1)) * 2 - 1
    const across = u * halfWidth
    const px = x - dirZ * across
    const pz = z + dirX * across
    const [h, tone, alpha] = profile(across, u)
    heights.push(h)
    row.position.set([px, sampleGround(px, pz) + h * strength + LAY_HEIGHT, pz], c * 3)
    row.color.set([color.r * tone, color.g * tone, color.b * tone, alpha * strength], c * 4)
  }
  const spacing = (2 * halfWidth) / (STRIP_COLUMNS - 1)
  for (let c = 0; c < STRIP_COLUMNS; c++) {
    const a = Math.max(c - 1, 0)
    const b = Math.min(c + 1, STRIP_COLUMNS - 1)
    const rise = ((heights[b] - heights[a]) * strength) / ((b - a) * spacing)
    const nx = -slopeX + rise * dirZ
    const nz = -slopeZ - rise * dirX
    const len = Math.hypot(nx, 1, nz)
    row.normal.set([nx / len, 1 / len, nz / len], c * 3)
  }
  return row
}

export function laySoil(from, to) {
  const s = strip.written % SEGMENTS
  for (const name of ['position', 'normal', 'color']) {
    const size = from[name].length
    strip[name].set(from[name], s * 2 * size)
    strip[name].set(to[name], (s * 2 + 1) * size)
  }
  strip.written++
}

// ---- Loose pieces: thrown up, fall, then stay on the ground ----------------------------

function pool(max) {
  return {
    max,
    count: 0, // slots in use
    next: 0,
    flying: new Set(),
    changed: new Set(),
    items: Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, spin: 0, size: 0, tone: 1, rest: 0 })),
  }
}

export const debris = { clods: pool(1500), seeds: pool(2600), clippings: pool(1800) }

/** rest: how far above the terrain the piece comes to lie. */
export function throwPiece(kind, piece) {
  const p = debris[kind]
  const i = p.next
  Object.assign(p.items[i], { rest: 0, tone: 1, spin: 6, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6 }, piece)
  p.next = (i + 1) % p.max
  p.count = Math.max(p.count, i + 1)
  p.flying.add(i)
  p.changed.add(i)
}

const GRAVITY = 9.81
function movePieces(dt) {
  for (const p of Object.values(debris)) {
    for (const i of p.flying) {
      const o = p.items[i]
      o.vy -= GRAVITY * dt
      o.x += o.vx * dt
      o.y += o.vy * dt
      o.z += o.vz * dt
      o.rx += o.spin * dt
      o.rz += o.spin * 0.7 * dt
      const floor = sampleGround(o.x, o.z) + o.rest
      if (o.vy < 0 && o.y <= floor) {
        o.y = floor
        p.flying.delete(i)
      }
      p.changed.add(i)
    }
  }
}

// ---- Mist and dust: soft points that grow and fade -------------------------------------

const MIST_MAX = 1400
export const mist = {
  max: MIST_MAX,
  next: 0,
  live: 0,
  position: new Float32Array(MIST_MAX * 3),
  color: new Float32Array(MIST_MAX * 4),
  size: new Float32Array(MIST_MAX),
  items: Array.from({ length: MIST_MAX }, () => ({ age: 1, life: 0, vx: 0, vy: 0, vz: 0, from: 0, to: 0, alpha: 0, drag: 0, fall: 0 })),
}

/** color: THREE.Color. Size grows from `from` to `to` metres during `life` seconds. fall: downward pull, m/s². */
export function puff({ x, y, z, color, ...piece }) {
  const i = mist.next
  mist.next = (i + 1) % MIST_MAX
  Object.assign(mist.items[i], { age: 0, drag: 2, fall: 0 }, piece)
  mist.position.set([x, y, z], i * 3)
  mist.color.set([color.r, color.g, color.b, 0], i * 4)
}

function moveMist(dt) {
  mist.live = 0
  for (let i = 0; i < MIST_MAX; i++) {
    const o = mist.items[i]
    if (o.age >= o.life) {
      mist.color[i * 4 + 3] = 0
      mist.size[i] = 0
      continue
    }
    mist.live++
    o.age += dt
    const t = Math.min(o.age / o.life, 1)
    const slow = Math.exp(-o.drag * dt)
    o.vx *= slow
    o.vy = o.vy * slow - o.fall * dt
    o.vz *= slow
    mist.position[i * 3] += o.vx * dt
    mist.position[i * 3 + 1] += o.vy * dt
    mist.position[i * 3 + 2] += o.vz * dt
    mist.size[i] = o.from + (o.to - o.from) * t
    mist.color[i * 4 + 3] = o.alpha * Math.min(1, t * 12) * (1 - t)
  }
}

export function stepFieldWork(dt) {
  movePieces(dt)
  moveMist(dt)
}

export function clearFieldWork() {
  strip.written = 0
  for (const p of Object.values(debris)) {
    p.count = p.next = 0
    p.flying.clear()
    p.changed.clear()
  }
  for (const o of mist.items) o.life = 0
}
