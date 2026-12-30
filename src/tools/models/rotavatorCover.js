import * as THREE from 'three'
import { once, pieces } from '../buildGeometry.js'

// ---- Blade cover -----------------------------------------------------------------------
// Not in the STP file. Measured from the designers' drawing, which was calibrated on ten points
// that are also in the CAD (accurate to about 6 mm). CAD millimetres: x backwards, y sideways, z up.
const STEEL = '#3d3a35' // slightly warm, because the sky lights it blue
const BOLT = '#8b8d8f'
const SHEET = 0.003
const WIDTH = 482 // half
const SEAM = 310 // where the bolted-on end sheets begin
const FRONT = 475
const REAR_TOP = [675, -74]
const REAR_BOTTOM = [778, -258]
const NECK = { x: 626, y: 50 } // opening around the gearbox
const SLOT = 21 // half width of the gap between the halves; the tine of the CAD passes through it

const X = (x) => -(x + 40) / 1000
const Y = (z) => (z + 75) / 1000

/** Flat sheet with the outline [along, across] in mm; `along` runs from `at` in direction (dx, dy). */
function sheet(outline, at, [dx, dy]) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a / 1000, b / 1000)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: SHEET, bevelEnabled: false })
  const along = new THREE.Vector3(dx, dy, 0).normalize()
  const across = new THREE.Vector3(0, 0, 1)
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(along, across, along.clone().cross(across)).setPosition(...at, 0))
}

export const cover = once(() => {
  const p = pieces()
  const slope = Math.hypot(REAR_BOTTOM[0] - REAR_TOP[0], REAR_BOTTOM[1] - REAR_TOP[1])
  const down = [X(REAR_BOTTOM[0]) - X(REAR_TOP[0]), Y(REAR_BOTTOM[1]) - Y(REAR_TOP[1])]
  const tilt = Math.atan2(down[1], down[0]) + Math.PI / 2 // of the bolts, square to the rear sheet
  const top = [X(FRONT), Y(REAR_TOP[1])]
  const back = [X(REAR_TOP[0]), Y(REAR_TOP[1])]
  const depth = REAR_TOP[0] - FRONT
  const neck = NECK.x - FRONT
  for (const s of [-1, 1]) {
    const side = (points) => points.map(([a, b]) => [a, s * b])
    p.add(sheet(side([[0, NECK.y], [neck, NECK.y], [neck, 1], [depth, 1], [depth, SEAM - 1], [0, SEAM - 1]]), top, [-1, 0]), STEEL)
    p.add(sheet(side([[0, SEAM + 1], [depth, SEAM + 1], [depth, WIDTH], [0, WIDTH]]), top, [-1, 0]), STEEL)
    p.add(sheet(side([[0, SLOT], [slope, SLOT], [slope, SEAM - 1], [0, SEAM - 1]]), back, down), STEEL)
    p.add(sheet(side([[0, SEAM + 1], [slope, SEAM + 1], [slope, WIDTH], [0, WIDTH]]), back, down), STEEL)
    // Raised straps
    const z = (s * 167) / 1000
    const y = Y(REAR_TOP[1]) + 0.002
    for (const x of [500, 633]) p.box([0.034, 0.004, 0.045], [X(x), y, z], STEEL)
    for (const x of [517, 616]) p.box([0.004, 0.022, 0.045], [X(x), y + 0.009, z], STEEL)
    p.box([0.103, 0.004, 0.045], [X(566.5), y + 0.018, z], STEEL)
    // Bolt heads
    for (const b of [320, 459]) for (const x of [489, 636]) p.cyl(0.0075, 0.006, [X(x), Y(REAR_TOP[1]) + 0.003, (s * b) / 1000], 'y', BOLT, { finish: 'metal', seg: 6 })
    for (const [b, ts] of [[40, [0.38, 0.81]], [325, [0.13, 0.87]], [468, [0.13, 0.87]]]) {
      for (const t of ts) p.cyl(0.0075, 0.006, [back[0] + down[0] * t - 0.0026, back[1] + down[1] * t + 0.0015, (s * b) / 1000], 'y', BOLT, { finish: 'metal', seg: 6, rot: [0, 0, tilt - Math.PI / 2] })
    }
  }
  return p.build()
})
