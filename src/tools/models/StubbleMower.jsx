import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { arcOutline, once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { headstock } from './headstock.js'
import { toolMotion } from '../toolMotion.js'

const PAINT = '#e3ae17'
const ROTOR = { x: -0.44, y: 0.205 }
const ROLLER = { x: -0.76, y: 0.058, r: 0.056 }
const HALF = 0.41
const SIDES = [-1, 1]

const frame = once(() => {
  const p = headstock(pieces(), { to: [-0.42, 0.41], color: C.dark })
  // Housing: angular deck, open at the back so the flails can be seen
  p.plate([[-0.25, 0.13], [-0.25, 0.29], [-0.33, 0.4], [-0.52, 0.4], [-0.585, 0.375], [-0.588, 0.366], [-0.52, 0.391], [-0.335, 0.391], [-0.259, 0.286], [-0.259, 0.13]], HALF * 2, 0, PAINT)
  for (const s of SIDES) {
    p.plate([[-0.235, 0.05], [-0.235, 0.295], [-0.325, 0.41], [-0.525, 0.41], [-0.595, 0.38], [-0.64, 0.2], [-0.8, 0.09], [-0.8, 0.045], [-0.6, 0.03], [-0.3, 0.02]], 0.01, s * HALF, PAINT)
    p.box([0.42, 0.012, 0.03], [-0.44, 0.018, s * HALF], C.dark)
    p.cyl(0.045, 0.02, [ROTOR.x, ROTOR.y, s * (HALF + 0.012)], 'z', C.dark)
    p.cyl(0.022, 0.025, [ROLLER.x, ROLLER.y, s * (HALF + 0.01)], 'z', C.dark)
    // Warning stripes
    for (let i = 0; i < 3; i++) p.box([0.018, 0.05, 0.003], [-0.33 - i * 0.045, 0.34, s * (HALF + 0.007)], C.black, { rot: [0, 0, 0.6] })
  }
  p.box([0.03, 0.03, HALF * 2], [-0.33, 0.408, 0], C.dark).box([0.03, 0.03, HALF * 2], [-0.54, 0.408, 0], C.dark)
  // Gearbox, cross shaft and belt cover on one side
  p.tapered({ y: 0.41, x: [-0.51, -0.36], z: 0.07 }, { y: 0.51, x: [-0.49, -0.38], z: 0.055 }, C.dark)
  p.cyl(0.028, 0.05, [-0.335, 0.455, 0], 'x', C.black).cyl(0.014, 0.16, [-0.26, 0.47, 0], 'x', C.steel, { finish: 'metal' })
  p.cyl(0.02, 0.4, [-0.435, 0.455, 0.22], 'z', C.dark)
  const cover = [...arcOutline(-0.435, 0.455, 0.055, 0, 180, 0.05).slice(0, 19), ...arcOutline(ROTOR.x, ROTOR.y, 0.09, 180, 360, 0.05).slice(0, 19)]
  p.plate(cover, 0.055, HALF + 0.045, C.black)
  p.box([0.02, 0.12, 0.004], [-0.44, 0.33, HALF + 0.075], PAINT)
  // Chain curtain in front
  for (let z = -0.37; z <= 0.38; z += 0.053) for (let i = 0; i < 4; i++) p.ring(0.0115, 0.0028, [-0.247, 0.118 - i * 0.02, z], i % 2 ? 'x' : 'z', C.worn, { finish: 'metal' })
  return p.build()
})

const rotor = once(() => {
  const p = pieces().cyl(0.045, HALF * 2 - 0.02, [0, 0, 0], 'z', C.dark)
  for (let k = 0; k < 13; k++) {
    const z = (k - 6) * 0.06
    for (const half of [0, Math.PI]) {
      const a = k * 1.1 + half
      const at = (r, dz = 0) => [Math.cos(a) * r, Math.sin(a) * r, z + dz]
      p.beam(at(0.04), at(0.07), [0.024, 0.02], C.dark)
      p.cyl(0.007, 0.036, at(0.068), 'z', C.steel, { finish: 'metal' })
      for (const s of SIDES) { // Y-shaped flail: two blades splayed outwards
        p.beam(at(0.066, s * 0.007), at(0.115, s * 0.009), [0.024, 0.005], C.worn, { finish: 'metal' })
        p.beam(at(0.113, s * 0.009), at(0.158, s * 0.028), [0.026, 0.005], C.steel, { finish: 'metal' })
      }
    }
  }
  return p.build()
})

const roller = once(() => {
  const p = pieces().cyl(ROLLER.r, HALF * 2 - 0.03, [0, 0, 0], 'z', C.dark, { seg: 32 })
  for (const z of [-0.35, -0.175, 0, 0.175, 0.35]) p.ring(ROLLER.r, 0.004, [0, 0, z], 'z', C.steel, { finish: 'metal' })
  for (let i = 0; i < 6; i++) p.box([0.006, 0.006, HALF * 2 - 0.04], [Math.cos(i * 1.047) * ROLLER.r, Math.sin(i * 1.047) * ROLLER.r, 0], C.worn)
  return p.build()
})

export default function StubbleMower() {
  const drum = useRef()
  const roll = useRef()
  useFrame(() => {
    const { step, dt, power, engaged } = toolMotion
    drum.current.rotation.z -= power * dt * 17
    roll.current.rotation.z -= (step / ROLLER.r) * engaged
  })
  return (
    <>
      <Parts of={frame()} />
      <Parts ref={drum} of={rotor()} position={[ROTOR.x, ROTOR.y, 0]} />
      <Parts ref={roll} of={roller()} position={[ROLLER.x, ROLLER.y, 0]} />
    </>
  )
}
