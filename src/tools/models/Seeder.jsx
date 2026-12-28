import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { arcOutline, once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { headstock } from './headstock.js'
import { toolMotion } from '../toolMotion.js'
import { SEED_ROWS } from '../toolWork.js'

const PAINT = '#2f7a3d'
const LID = '#e9b824'
const SEED = '#e3b95a'
const DISC = { x: -0.44, y: 0.075, r: 0.115 }
const PRESS = { x: -0.74, y: 0.085, r: 0.085 }
const SIDES = [-1, 1]

const frame = once(() => {
  const p = headstock(pieces(), { to: [-0.34, 0.37], color: PAINT })
  p.box([0.05, 0.05, 0.86], [-0.33, 0.36, 0], PAINT)
  p.box([0.04, 0.04, 0.8], [-0.56, 0.36, 0], PAINT)
  // Seed hopper: tapered bin with folded rims, sight windows and a hinged lid
  p.tapered({ y: 0.5, x: [-0.5, -0.4], z: 0.37 }, { y: 0.7, x: [-0.61, -0.29], z: 0.41 }, PAINT)
  p.tapered({ y: 0.7, x: [-0.61, -0.29], z: 0.41 }, { y: 0.79, x: [-0.61, -0.29], z: 0.41 }, PAINT)
  p.box([0.34, 0.012, 0.84], [-0.45, 0.7, 0], C.dark)
  p.tapered({ y: 0.79, x: [-0.625, -0.275], z: 0.425 }, { y: 0.825, x: [-0.58, -0.32], z: 0.39 }, LID)
  p.box([0.02, 0.02, 0.14], [-0.622, 0.803, 0], C.black)
  for (const z of [-0.2, 0.2]) {
    p.box([0.006, 0.062, 0.24], [-0.612, 0.745, z], C.black)
    p.box([0.006, 0.048, 0.225], [-0.615, 0.745, z], '#dfe9ec')
    p.box([0.006, 0.026, 0.225], [-0.617, 0.734, z], SEED)
  }
  for (const s of SIDES) {
    p.beam([-0.33, 0.37, s * 0.3], [-0.41, 0.52, s * 0.3], [0.03, 0.02], PAINT)
    p.beam([-0.56, 0.37, s * 0.3], [-0.5, 0.52, s * 0.3], [0.03, 0.02], PAINT)
    p.box([0.27, 0.03, 0.03], [-0.445, 0.36, s * 0.4], PAINT)
  }
  // Metering box, its chain case and the row units
  p.box([0.11, 0.05, 0.76], [-0.45, 0.48, 0], C.dark)
  p.plate([[-0.49, 0.43], [-0.41, 0.43], [-0.29, 0.31], [-0.35, 0.29], [-0.5, 0.41]], 0.03, 0.42, C.black)
  for (const z of SEED_ROWS) {
    p.cyl([0.034, 0.02], 0.05, [-0.45, 0.435, z], 'y', C.black)
    p.tube([[-0.45, 0.42, z], [-0.47, 0.34, z], [-0.555, 0.25, z], [-0.55, 0.13, z]], 0.015, '#3a3f45', { finish: 'rubber' })
    // Disc carrier, scraper and spring-loaded arm of the press wheel
    p.plate([[-0.36, 0.35], [-0.3, 0.35], [-0.4, 0.06], [-0.46, 0.06], [-0.44, 0.13]], 0.014, z + 0.022, C.dark)
    p.beam([-0.56, 0.35, z - 0.03], [PRESS.x, PRESS.y, z - 0.03], [0.028, 0.01], C.dark)
    p.beam([-0.56, 0.35, z + 0.03], [PRESS.x, PRESS.y, z + 0.03], [0.028, 0.01], C.dark)
    p.cyl(0.008, 0.08, [PRESS.x, PRESS.y, z], 'z', C.steel, { finish: 'metal' })
    for (let i = 0; i < 7; i++) p.ring(0.014, 0.003, [-0.6 - i * 0.009, 0.31 - i * 0.012, z], 'x', LID)
    // Furrow shoe that holds the slot open around the tube
    p.plate([[-0.45, 0.13], [-0.565, 0.13], [-0.56, 0.02], [-0.5, 0.0]], 0.004, z - 0.02, C.worn, { finish: 'metal' })
  }
  return p.build()
})

const disc = once(() => {
  const p = pieces().cyl(DISC.r, 0.005, [0, 0, 0], 'z', C.steel, { finish: 'metal', seg: 40 }).cyl(0.032, 0.03, [0, 0, 0], 'z', C.dark)
  for (let i = 0; i < 5; i++) p.cyl(0.006, 0.014, [Math.cos(i * 1.257) * 0.05, Math.sin(i * 1.257) * 0.05, 0], 'z', C.black, { seg: 6 })
  return p.build()
})

const press = once(() => {
  const p = pieces().plate(arcOutline(0, 0, PRESS.r, 0, 360, 0.022, 32), 0.034, 0, C.rubber, { finish: 'rubber' })
  p.cyl(0.02, 0.036, [0, 0, 0], 'z', C.dark)
  for (let i = 0; i < 5; i++) p.beam([0, 0, 0], [Math.cos(i * 1.257) * 0.065, Math.sin(i * 1.257) * 0.065, 0], [0.014, 0.01], LID)
  return p.build()
})

export default function Seeder() {
  const wheels = useRef()
  useFrame(() => {
    for (const w of wheels.current.children) w.rotation.z -= (toolMotion.step / w.userData.r) * toolMotion.engaged
  })
  return (
    <>
      <Parts of={frame()} />
      <group ref={wheels}>
        {SEED_ROWS.map((z) => <Parts key={`d${z}`} of={disc()} position={[DISC.x, DISC.y, z]} userData={DISC} />)}
        {SEED_ROWS.map((z) => <Parts key={`p${z}`} of={press()} position={[PRESS.x, PRESS.y, z]} userData={PRESS} />)}
      </group>
    </>
  )
}
