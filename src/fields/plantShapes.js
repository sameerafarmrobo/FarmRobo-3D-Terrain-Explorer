import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '../scene/terrain/noise.js'

// Shapes of the plants on the fields, one merged geometry with vertex colours per kind. Drawn for the picture,
// not botanical models. Origin on the soil.

const tint = new THREE.Color()

function painted(geometry, color, rng, vary = 0.2) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  g.deleteAttribute('uv')
  const n = g.attributes.position.count
  const colors = new Float32Array(n * 3)
  tint.set(color).multiplyScalar(1 - vary / 2 + rng() * vary)
  for (let i = 0; i < n; i++) colors.set([tint.r, tint.g, tint.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

/** A leaf with a fold along the middle, from (0, 0, 0) along +X. */
function leaf(length, width) {
  const w = width / 2
  const g = new THREE.BufferGeometry()
  const [a, b, c, d, e] = [[0, 0, 0], [length * 0.45, 0.02 * length, 0], [length, -0.18 * length, 0], [length * 0.4, 0.1 * length, w], [length * 0.4, 0.1 * length, -w]]
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, d, b, b, d, c, a, b, e, b, c, e].flat(), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(24).fill(0), 2))
  g.computeVertexNormals()
  return g
}

function stick(from, to, r0, r1, sides = 5) {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), sides, 1, true)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

const ball = (x, y, z, r, tall = 1) => new THREE.IcosahedronGeometry(r, 1).scale(1, tall, 1).translate(x, y, z)

/** A leafy bush inside height × width. fruit: { color, size, tall, count }. */
function bush({ height, width, leaves, leafLength, leafWidth, green, stem, fruit, stake, seed }) {
  const rng = createRng(seed)
  const parts = [painted(stick([0, 0, 0], [0, height * 0.75, 0], 0.012 * (0.6 + height), 0.005), stem, rng)]
  if (stake) parts.push(painted(stick([0.03, 0, 0.02], [0.03, height * 1.06, 0.02], 0.011, 0.009), '#a58a58', rng))
  const R = width / 2
  for (let i = 0; i < leaves; i++) {
    const u = (i + 0.5) / leaves
    const y = height * (0.16 + 0.78 * u)
    const wide = R * Math.sin(Math.PI * (0.16 + 0.74 * u)) ** 0.7 * (0.75 + rng() * 0.25)
    const l = Math.min(leafLength * (0.75 + rng() * 0.5), wide)
    const out = Math.max(0, wide - l) * Math.sqrt(rng())
    const turn = i * 2.4 + rng()
    const g = leaf(l, leafWidth * (0.8 + rng() * 0.4))
    g.rotateX((rng() - 0.5) * 0.9)
    g.rotateZ(0.5 - rng() * 0.9)
    g.translate(out, 0, 0)
    g.rotateY(turn)
    g.translate(0, y, 0)
    parts.push(painted(g, green, rng, 0.75))
  }
  for (let i = 0; i < (fruit?.count ?? 0); i++) {
    const turn = i * 2.4 + 1
    const r = R * (0.55 + rng() * 0.25)
    parts.push(painted(ball(Math.cos(turn) * r, height * (0.25 + rng() * 0.4), Math.sin(turn) * r, fruit.size, fruit.tall), rng() < 0.25 ? '#8fae3f' : fruit.color, rng))
  }
  return mergeGeometries(parts)
}

/** Concrete post with a ring, over which the three-edged stems hang down. */
function dragonFruit({ height, width, stage }) {
  const rng = createRng(77)
  const top = stage === 'young' ? 1.4 : height * 0.93
  const parts = [painted(new THREE.BoxGeometry(0.11, top, 0.11).translate(0, top / 2, 0), '#a9a69c', rng)]
  const ring = stage === 'young' ? 0.2 : Math.min(0.3, width * 0.27)
  parts.push(painted(new THREE.TorusGeometry(ring, 0.022, 6, 18).rotateX(Math.PI / 2).translate(0, top, 0), '#4c4a46', rng))
  for (const a of [0, Math.PI / 2]) parts.push(painted(new THREE.BoxGeometry(ring * 2, 0.03, 0.03).rotateY(a).translate(0, top - 0.01, 0), '#7d7a70', rng))
  const green = '#4d7a35'
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + 0.4
    const at = [Math.cos(a) * 0.085, Math.sin(a) * 0.085]
    parts.push(painted(stick([at[0], 0, at[1]], [at[0], stage === 'young' ? height * (0.75 + 0.25 * rng()) : top, at[1]], 0.03, 0.026, 3), green, rng, 0.4))
  }
  const count = { young: 0, growing: 14, mature: 30 }[stage]
  const reach = width / 2 - 0.05
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng() * 0.25
    const out = reach * (0.75 + rng() * 0.25)
    const down = (stage === 'mature' ? 0.75 : 0.45) * (0.6 + rng() * 0.4)
    const points = [[0.05, top], [out * 0.6, top + 0.08 + rng() * 0.05], [out * 0.95, top - down * 0.35], [out, top - down]]
    for (let k = 0; k < 3; k++) {
      const p = ([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]
      parts.push(painted(stick(p(points[k]), p(points[k + 1]), 0.03, 0.027, 3), green, rng, 0.4))
    }
    if (stage === 'mature' && i % 3 === 0) parts.push(painted(ball(Math.cos(a) * out, top - down - 0.04, Math.sin(a) * out, 0.045, 1.3), '#d2356f', rng))
  }
  return mergeGeometries(parts)
}

const DENSITY = { young: 24, growing: 130, mature: 220 }

const cache = new Map()
export function cropGeometry({ id, stage, height, width }) {
  const key = `${id} ${stage}`
  if (cache.has(key)) return cache.get(key)
  const ripe = stage === 'mature'
  const common = { height, width, leaves: DENSITY[stage], stem: '#5f7a3a', seed: key.length * 31 }
  const g = id === 'dragonFruit' ? dragonFruit({ height, width, stage })
    : id === 'tomato' ? bush({ ...common, leafLength: 0.15, leafWidth: 0.06, green: '#46702e', stake: stage !== 'young', fruit: ripe && { color: '#c8321e', size: 0.032, tall: 0.9, count: 16 } })
      : id === 'chilli' ? bush({ ...common, leafLength: 0.1, leafWidth: 0.035, green: '#376b2e', fruit: ripe && { color: '#c4241c', size: 0.012, tall: 3.6, count: 20 } })
        : bush({ ...common, leafLength: 0.2, leafWidth: 0.12, green: '#4c7338', stem: '#5d4a5c', leaves: DENSITY[stage] * 0.7, fruit: ripe && { color: '#4b2350', size: 0.04, tall: 1.7, count: 8 } })
  cache.set(key, g)
  return g
}

/** Broad-leaved weed, 1 m high and scaled to its height. */
export function weedGeometry() {
  return bush({ height: 1, width: 1.1, leaves: 16, leafLength: 0.5, leafWidth: 0.2, green: '#5d8436', stem: '#7a8a44', seed: 5 })
}

/** Small bush the mower can still cut, 1 m high and scaled to its height. */
export function smallBushGeometry() {
  return bush({ height: 1, width: 1, leaves: 70, leafLength: 0.24, leafWidth: 0.12, green: '#51702f', stem: '#6d5636', seed: 6 })
}

/** The shrub that is an obstacle, radius 1 and height 1. */
export function shrubGeometry() {
  const rng = createRng(9)
  const parts = [bush({ height: 1, width: 2, leaves: 260, leafLength: 0.34, leafWidth: 0.12, green: '#41602a', stem: '#5e4a30', seed: 8 })]
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    parts.push(painted(stick([0, 0, 0], [Math.cos(a) * 0.6, 0.55 + rng() * 0.3, Math.sin(a) * 0.6], 0.035, 0.01), '#5e4a30', rng))
  }
  return mergeGeometries(parts)
}
