import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { arcOutline, once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { headstock } from './headstock.js'
import { toolMotion } from '../toolMotion.js'

const PAINT = C.orange
const ROTOR = { x: -0.46, y: 0.135, r: 0.17 }
const HALF = 0.4
const SIDES = [-1, 1]

const frame = once(() => {
  const p = headstock(pieces(), { to: [-0.46, 0.36], color: PAINT })
  // Hood: curved sheet over the rotor, with a folded front lip and stiffening ribs
  p.plate(arcOutline(ROTOR.x, ROTOR.y, 0.2, 18, 128, 0.008), HALF * 2, 0, PAINT)
  for (const z of [-0.27, -0.135, 0.135, 0.27]) p.plate(arcOutline(ROTOR.x, ROTOR.y, 0.208, 30, 124, 0.012), 0.014, z, C.dark)
  p.box([0.03, 0.02, HALF * 2], [ROTOR.x + 0.192, 0.195, 0], C.dark)
  // Main tube and gearbox with cooling fins
  p.cyl(0.036, HALF * 2 - 0.02, [-0.46, 0.365, 0], 'z', C.dark)
  p.tapered({ y: 0.35, x: [-0.56, -0.36], z: 0.08 }, { y: 0.49, x: [-0.535, -0.385], z: 0.06 }, C.dark)
  for (const y of [0.4, 0.425, 0.45]) p.box([0.2, 0.007, 0.16], [-0.46, y, 0], C.black)
  p.cyl(0.05, 0.03, [-0.46, 0.5, 0], 'y', C.steel, { finish: 'metal' })
  p.cyl(0.013, 0.03, [-0.46, 0.525, 0], 'y', C.black)
  p.cyl([0.042, 0.034], 0.06, [-0.34, 0.425, 0], 'x', C.black)
  for (const s of SIDES) {
    // Side plate, following the hood
    const outline = [...arcOutline(ROTOR.x, ROTOR.y, 0.205, 0, 180, 0.2).slice(0, 19), [ROTOR.x - 0.17, 0.13], [ROTOR.x - 0.05, 0.095], [ROTOR.x + 0.05, 0.095], [ROTOR.x + 0.17, 0.13]]
    p.plate(outline, 0.009, s * HALF, PAINT)
    p.cyl(0.042, 0.03, [ROTOR.x, ROTOR.y, s * (HALF + 0.012)], 'z', C.dark)
    p.cyl(0.02, 0.045, [ROTOR.x, ROTOR.y, s * (HALF + 0.015)], 'z', C.steel, { finish: 'metal' })
    // Adjustable depth skid
    p.tube([[-0.24, 0.12, s * 0.425], [-0.27, 0.035, s * 0.425], [-0.36, 0.008, s * 0.425], [-0.56, 0.008, s * 0.425], [-0.65, 0.04, s * 0.425]], 0.011, C.dark)
    p.beam([-0.4, 0.01, s * 0.425], [-0.4, 0.2, s * 0.425], [0.03, 0.01], C.dark)
    // Levelling-board spring rod
    p.beam([-0.5, 0.4, s * 0.2], [-0.7, 0.3, s * 0.2], 0.007, C.steel, { finish: 'metal' })
    for (let i = 0; i < 6; i++) p.ring(0.016, 0.0035, [-0.57 - i * 0.0143, 0.365 - i * 0.0072, s * 0.2], 'x', C.black)
  }
  // Side drive case
  p.plate([[-0.51, 0.1], [-0.41, 0.1], [-0.395, 0.15], [-0.415, 0.39], [-0.505, 0.39], [-0.525, 0.15]], 0.045, -HALF - 0.032, C.dark)
  for (const [x, y] of [[-0.5, 0.12], [-0.42, 0.12], [-0.5, 0.37], [-0.42, 0.37], [-0.51, 0.25], [-0.41, 0.25]]) p.cyl(0.006, 0.01, [x, y, -HALF - 0.058], 'z', C.steel, { finish: 'metal' })
  // Rear levelling board, swung up so that the rotor can be seen working
  p.plate([[-0.585, 0.294], [-0.68, 0.3], [-0.76, 0.268], [-0.764, 0.276], [-0.682, 0.31], [-0.585, 0.304]], HALF * 2 - 0.02, 0, PAINT)
  p.cyl(0.009, HALF * 2, [-0.584, 0.299, 0], 'z', C.black)
  return p.build()
})

/** L-shaped blade in the XY plane, pointing down, with its foot turned along z. */
const BLADE = [[-0.014, -0.035], [0.012, -0.035], [0.017, -0.09], [0.012, -0.135], [-0.004, -0.166], [-0.03, -0.17], [-0.02, -0.14], [-0.012, -0.09]]

const rotor = once(() => {
  const p = pieces()
  p.cyl(0.026, HALF * 2 - 0.02, [0, 0, 0], 'z', C.dark)
  const flanges = [-0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33]
  flanges.forEach((z, k) => {
    p.cyl(0.055, 0.008, [0, 0, z], 'z', C.dark)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + k * 0.38
      const side = i % 2 ? 1 : -1
      const rot = [0, 0, a]
      const turn = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
      const at = (x, y, dz) => [...turn(x, y), z + dz]
      p.plate(BLADE, 0.007, 0, C.worn, { at: [0, 0, z + side * 0.008], rot, finish: 'metal' })
      p.box([0.034, 0.006, 0.048], at(-0.018, -0.166, side * 0.03), C.steel, { rot: [0, 0, a + 0.15], finish: 'metal' })
      p.cyl(0.0055, 0.022, at(0, -0.045, side * 0.006), 'z', C.steel, { seg: 6, finish: 'metal' })
    }
  })
  return p.build()
})

const shaft = once(() => {
  const p = pieces().cyl(0.017, 0.3, [0, 0, 0], 'x', C.steel, { finish: 'metal' })
  for (const s of SIDES) {
    p.box([0.045, 0.05, 0.02], [s * 0.135, 0, 0], C.black)
    p.box([0.045, 0.02, 0.05], [s * 0.115, 0, 0], C.black)
  }
  p.cyl(0.028, 0.17, [0, 0, 0], 'x', '#e8b51f')
  return p.build()
})

export default function Rotavator() {
  const spin = useRef()
  const drive = useRef()
  useFrame(() => {
    spin.current.rotation.z -= toolMotion.power * toolMotion.dt * 13
    drive.current.rotation.x += toolMotion.power * toolMotion.dt * 24
  })
  return (
    <>
      <Parts of={frame()} />
      <Parts ref={spin} of={rotor()} position={[ROTOR.x, ROTOR.y, 0]} />
      <group position={[-0.17, 0.455, 0]} rotation={[0, 0, 0.17]}>
        <Parts ref={drive} of={shaft()} />
      </group>
    </>
  )
}
