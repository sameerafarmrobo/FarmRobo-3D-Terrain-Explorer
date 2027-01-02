import { useMemo } from 'react'
import * as THREE from 'three'
import { pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { tankSpec } from '../waterTank.js'

const WHITE = '#e9ebe6'

/** Moulded box: rounded corners and edges, optionally with a flute in each side as on the real tank. */
function moulded(length, width, height, flute = 0) {
  const e = 0.016 // edge radius
  const x = length / 2 - e
  const z = width / 2 - e
  const r = 0.03
  const s = new THREE.Shape()
  const side = (dir) => {
    if (!flute) return
    for (const [at, depth] of [[0.045, 0], [0.03, flute], [-0.03, flute], [-0.045, 0]]) s.lineTo(dir * at + 0.075, dir * -(z - depth))
  }
  s.moveTo(-x + r, z)
  if (flute) side(-1)
  s.lineTo(x - r, z).quadraticCurveTo(x, z, x, z - r)
  s.lineTo(x, -z + r).quadraticCurveTo(x, -z, x - r, -z)
  if (flute) side(1)
  s.lineTo(-x + r, -z).quadraticCurveTo(-x, -z, -x, -z + r)
  s.lineTo(-x, z - r).quadraticCurveTo(-x, z, -x + r, z)
  const g = new THREE.ExtrudeGeometry(s, { depth: height - 2 * e, bevelThickness: e, bevelSize: e, bevelSegments: 4, curveSegments: 8 })
  return g.rotateX(-Math.PI / 2).translate(0, e, 0)
}

function build({ x, length, foot, body, top, deckY, stepY, outlet, lowOutlet, lid: { r, z } }) {
  const p = pieces()
  p.add(moulded(length - 0.01, foot, stepY - deckY + 0.03), WHITE, { at: [x, deckY, 0] })
  p.add(moulded(length, body, top - stepY, 0.014), WHITE, { at: [x, stepY, 0] })
  // Filler: neck, black screw lid with grips, breather
  const lid = [x + 0.03 * (r / 0.118), top, z]
  p.cyl(r, 0.012, [lid[0], top + 0.004, lid[2]], 'y', '#5b4a40', { seg: 40 })
  p.cyl([r - 0.018, r - 0.012], 0.028, [lid[0], top + 0.022, lid[2]], 'y', C.black, { seg: 40 })
  p.ring(r - 0.036, 0.005, [lid[0], top + 0.036, lid[2]], 'y', C.dark)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    p.box([0.008, 0.022, 0.012], [lid[0] + Math.cos(a) * (r - 0.013), top + 0.021, lid[2] + Math.sin(a) * (r - 0.013)], C.black, { rot: [0, -a, 0] })
  }
  p.cyl(0.012, 0.014, [lid[0], top + 0.042, lid[2]], 'y', C.dark)
  if (lowOutlet) {
    // Hose connection through the back wall
    p.cyl(0.026, 0.014, [outlet[0], outlet[1], outlet[2]], 'x', C.black, { seg: 6 })
    p.cyl(0.017, 0.034, [outlet[0] - 0.018, outlet[1], outlet[2]], 'x', C.black)
    return p.build()
  }
  // Hose connection
  p.cyl(0.026, 0.012, [outlet[0], top + 0.005, outlet[2]], 'y', C.black, { seg: 6 })
  p.cyl(0.017, 0.03, [outlet[0], top + 0.02, outlet[2]], 'y', C.black)
  return p.build()
}

function labelTexture(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const g = canvas.getContext('2d')
  g.font = '800 104px "Arial Black", Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#17191b'
  g.fillText(text, 256, 68, 500)
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Separate module on the robot's rear deck. Drawn in the robot frame. `spec`: a tank other than the R1V2's. */
export default function WaterTank({ litres, spec }) {
  const tank = useMemo(() => spec ?? tankSpec(litres), [litres, spec])
  const parts = useMemo(() => build(tank), [tank])
  const label = useMemo(() => labelTexture(`${tank.litres} LTR`), [tank])
  const size = Math.max(1, tank.length / 0.45) // of the label
  const y = tank.top - 0.075 * size
  return (
    <group name="waterTank">
      <Parts of={parts} />
      {[
        { position: [tank.x - 0.07 * size * (spec ? 0 : 1), y, tank.body / 2 + 0.001], rotation: [0, 0, 0] },
        { position: [tank.x - 0.07 * size * (spec ? 0 : 1), y, -tank.body / 2 - 0.001], rotation: [0, Math.PI, 0] },
      ].map((side, i) => (
        <mesh key={i} {...side}>
          <planeGeometry args={[0.15 * size, 0.0375 * size]} />
          <meshStandardMaterial map={label} transparent roughness={0.7} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}
    </group>
  )
}
