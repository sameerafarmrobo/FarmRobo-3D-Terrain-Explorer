import * as THREE from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { arcOutline, once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'

// Seed box and planting wheel cover, built from the customer's field photo: the STP file has only
// a plain drum with beaks. The sizes are estimates (about 2 cm), scaled by the drum in the CAD.
// Origin on the wheel axle, box upright, +X forward, -Z the side of the wheel the box is on.

const BLUE = '#1b93d2'
const SEED = '#8e2f36'
const CLEAR = '#f2ecee'
const BEAK = 142 // degrees, direction of one beak
const PITCH = 360 / 7

/** Blue blocks around the drum: one that carries the beak and a plain one, then a gap. Turns with the wheel. */
export const wheelBlocks = once(() => {
  const p = pieces()
  for (let i = 0; i < 7; i++) {
    const a = BEAK + i * PITCH
    for (const [from, to] of [[-9.5, 9.5], [10.6, 35]]) p.plate(arcOutline(0, 0, 0.2135, a + from, a + to, 0.022, 5), 0.0985, 0, BLUE)
    // Hinge of the beak, across the block
    const rad = ((a + 7) * Math.PI) / 180
    p.cyl(0.006, 0.11, [Math.cos(rad) * 0.214, Math.sin(rad) * 0.214, 0], 'z', C.steel, { finish: 'metal', seg: 8 })
  }
  return p.build()
})

/** Clear seed disc on the box side of the wheel, with its ribs. Turns with the wheel. */
export const seedDisc = once(() => {
  const p = pieces()
  p.cyl(0.196, 0.004, [0, 0, -0.0565], 'z', CLEAR, { seg: 48 })
  p.ring(0.194, 0.003, [0, 0, -0.057], 'z', CLEAR)
  p.ring(0.075, 0.002, [0, 0, -0.058], 'z', CLEAR)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    p.beam([Math.cos(a) * 0.075, Math.sin(a) * 0.075, -0.058], [Math.cos(a) * 0.192, Math.sin(a) * 0.192, -0.058], [0.003, 0.003], CLEAR)
  }
  return p.build().paint
})

const TOP = 0.265
const [BACK, FRONT, OUT, IN] = [-0.075, 0.145, -0.155, -0.053]
const rect = (y, [back, front, out, inner] = [BACK, FRONT, OUT, IN]) =>
  [[back, y, out], [back, y, inner], [front, y, out], [front, y, inner]].map((p) => new THREE.Vector3(...p))
/** The box narrows to a flat neck that reaches the hub between wheel and fork. */
const NECK = [-0.03, 0.045, -0.069, IN]

const walls = () => [
  new ConvexGeometry([...rect(TOP), ...rect(0.12)]),
  new ConvexGeometry([...rect(0.12), ...rect(0.045, NECK)]),
]

export const seedBox = once(() => {
  const p = pieces()
  for (const g of walls()) p.add(g, CLEAR)
  // Lid with its overhanging edge, stiffening ribs, and the round cover of the hub
  p.box([0.24, 0.008, 0.122], [0.035, TOP + 0.004, -0.104], CLEAR)
  p.box([0.232, 0.014, 0.114], [0.035, TOP - 0.007, -0.104], CLEAR)
  p.cyl(0.048, 0.01, [0.005, 0, -0.064], 'z', CLEAR, { seg: 32 })
  return p.build().paint
})

/** Edges catch the light: they make the clear walls readable. */
export const seedBoxEdges = once(() => {
  const points = []
  for (const g of [...walls(), new THREE.BoxGeometry(0.24, 0.008, 0.122).translate(0.035, TOP + 0.004, -0.104)]) {
    points.push(...new THREE.EdgesGeometry(g, 20).getAttribute('position').array)
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
})

/** The seed in the box, and the few lying in the disc. */
export const seedFill = once(() => {
  const p = pieces()
  const i = 0.004
  const level = 0.165
  p.add(new ConvexGeometry([...rect(level, [BACK + i, FRONT - i, OUT + i, IN - i]), ...rect(0.122, [BACK + i, FRONT - i, OUT + i, IN - i])]), SEED)
  p.add(new ConvexGeometry([...rect(0.122, [BACK + i, FRONT - i, OUT + i, IN - i]), ...rect(0.05, [-0.024, 0.039, -0.066, IN - 0.003])]), SEED)
  // Same pile every time
  let n = 7
  const rnd = (a, b) => a + ((n = (n * 16807) % 2147483647) / 2147483647) * (b - a)
  const seed = (x, y, z) => p.add(new THREE.IcosahedronGeometry(rnd(0.0042, 0.0058), 0), ['#8e2f36', '#a5434a', '#74252c'][n % 3], { at: [x, y, z], rot: [n % 5, n % 7, 0] })
  for (let k = 0; k < 190; k++) seed(rnd(BACK + 0.01, FRONT - 0.01), level + rnd(0, 0.006), rnd(OUT + 0.01, IN - 0.01))
  for (let k = 0; k < 40; k++) {
    const a = (rnd(-125, -70) * Math.PI) / 180
    const r = rnd(0.155, 0.186)
    p.add(new THREE.IcosahedronGeometry(0.0028, 0), '#a5434a', { at: [Math.cos(a) * r, Math.sin(a) * r, -0.0515] })
  }
  return p.build()
})
