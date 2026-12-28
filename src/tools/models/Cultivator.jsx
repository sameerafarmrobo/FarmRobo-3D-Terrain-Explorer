import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { lugWheel, once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { headstock } from './headstock.js'
import { toolMotion } from '../toolMotion.js'
import { TINES } from '../toolWork.js'

const PAINT = '#1e5fa6'
const BAR_Y = 0.37
const WHEEL = { x: -0.44, y: 0.105, z: 0.525, r: 0.105 }
const SIDES = [-1, 1]

const frame = once(() => {
  const p = headstock(pieces(), { to: [-0.56, BAR_Y + 0.02], color: PAINT, spread: 0.13 })
  for (const x of [-0.3, -0.58]) p.box([0.045, 0.045, 0.94], [x, BAR_Y, 0], PAINT)
  for (const z of [-0.455, -0.16, 0.16, 0.455]) p.box([0.3, 0.04, 0.03], [-0.44, BAR_Y, z], PAINT)
  for (const s of SIDES) {
    // Depth-wheel leg with its screw adjuster
    p.box([0.03, 0.3, 0.025], [WHEEL.x, 0.27, s * 0.485], C.dark)
    p.cyl(0.008, 0.16, [WHEEL.x, 0.47, s * 0.485], 'y', C.steel, { finish: 'metal' })
    p.beam([WHEEL.x - 0.045, 0.55, s * 0.485], [WHEEL.x + 0.045, 0.55, s * 0.485], 0.006, C.black)
    p.cyl(0.011, 0.08, [WHEEL.x, WHEEL.y, s * 0.5], 'z', C.steel, { finish: 'metal' })
  }
  return p.build()
})

/** Spring tine: clamp, curled shank and a winged shovel point. Origin at its bar. */
const tine = once(() => {
  const p = pieces()
  p.box([0.06, 0.012, 0.055], [0, 0.03, 0], C.dark).box([0.06, 0.012, 0.055], [0, -0.03, 0], C.dark)
  for (const [x, z] of [[-0.024, -0.02], [-0.024, 0.02], [0.024, -0.02], [0.024, 0.02]]) p.cyl(0.005, 0.085, [x, 0, z], 'y', C.steel, { finish: 'metal', seg: 6 })
  // Flat spring steel, bent back and round to the front
  const bend = [[0.03, 0.038], [-0.05, 0.05], [-0.115, 0.02], [-0.13, -0.05], [-0.105, -0.13], [-0.065, -0.2], [-0.03, -0.27], [-0.01, -0.33]]
  for (let i = 0; i < bend.length - 1; i++) p.beam([...bend[i], 0], [...bend[i + 1], 0], [0.013, 0.034], '#c8321f')
  // Shovel: pointed plate with swept wings
  const wing = (s) => p.plate([[0.055, -0.085], [-0.035, -0.045], [-0.05, 0], [-0.012, 0.045], [0.014, 0.01]], 0.006, 0, C.steel, { at: [0, -0.33, s * 0.014], rot: [s * 0.3, s * 0.4, 0], finish: 'metal' })
  wing(-1)
  wing(1)
  p.cyl(0.007, 0.03, [-0.012, -0.315, 0], 'x', C.black, { seg: 6 })
  return p.build()
})

const wheel = once(() => lugWheel(pieces(), WHEEL.r, 0.06, { lugs: 12, rim: '#d9dcdc' }).build())

export default function Cultivator() {
  const tines = useRef()
  const wheels = useRef()
  const time = useRef(0)
  useFrame(() => {
    const { step, dt, power, engaged } = toolMotion
    time.current += dt
    // The spring tines are dragged back and shiver in the soil
    tines.current.children.forEach((t, i) => {
      t.rotation.z = -power * engaged * (0.035 + 0.025 * Math.sin(time.current * (31 + i * 3.1) + i * 2))
    })
    for (const w of wheels.current.children) w.rotation.z -= (step / WHEEL.r) * engaged
  })
  return (
    <>
      <Parts of={frame()} />
      <group ref={tines}>
        {TINES.map(({ x, z }) => <Parts key={z} of={tine()} position={[x, BAR_Y, z]} />)}
      </group>
      <group ref={wheels}>
        {SIDES.map((s) => <Parts key={s} of={wheel()} position={[WHEEL.x, WHEEL.y, s * WHEEL.z]} />)}
      </group>
    </>
  )
}
