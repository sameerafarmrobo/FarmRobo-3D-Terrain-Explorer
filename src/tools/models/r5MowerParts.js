import * as THREE from 'three'
import { R5 } from '../../explorer/model/r5Parts.js'
import { once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import { MOTOR, PIVOT, R5_CUT_WIDTH, ROTOR, SPRING, WHEEL } from '../r5MowerUnit.js'

const { orange: ORANGE, black: BLACK, dark: DARK } = R5.colors
const HOUSING = '#26292e'
const SIDES = [-1, 1]
const HALF = R5_CUT_WIDTH / 2 + 0.015 // inside of the side plates

/** Side view of the housing, from the rear lower corner over the top to the front lower corner. */
const PROFILE = [[0.085, 0.05], [0.068, 0.225], [0.15, 0.368], [0.325, 0.378], [0.455, 0.255], [0.468, 0.06]]
const SKIRT = [0.459, 0.215] // the sheet ends here at the front, rubber flaps close the rest

const inset = ([x, y], d) => {
  const [dx, dy] = [x - 0.27, y - 0.16]
  const k = 1 - d / Math.hypot(dx, dy)
  return [0.27 + dx * k, 0.16 + dy * k]
}

/** Rounded bar around two axes, seen from the side. */
function oblong([ax, ay], ra, [bx, by], rb) {
  const turn = Math.atan2(by - ay, bx - ax)
  const arc = (x, y, r, from) => Array.from({ length: 15 }, (_, i) => {
    const a = turn + from + (i / 14) * Math.PI
    return [x + Math.cos(a) * r, y + Math.sin(a) * r]
  })
  return [...arc(ax, ay, ra, Math.PI / 2), ...arc(bx, by, rb, -Math.PI / 2)]
}

/** Everything that swings as one: housing, arms, motor, belt cover, gauge wheel forks. */
export const mowerBody = once(() => {
  const p = pieces()
  const metal = { finish: 'metal' }
  const bolt = (x, y, z, r = 0.008) => p.cyl(r, 0.008, [x, y, z], 'z', C.steel, { ...metal, seg: 6 })

  // Housing: one bent sheet between two side plates
  const sheet = [...PROFILE.slice(0, 5), SKIRT]
  p.plate([...sheet, ...sheet.map((q) => inset(q, 0.006)).reverse()], 2 * HALF, 0, HOUSING)
  for (const s of SIDES) p.plate(PROFILE, 0.008, s * (HALF + 0.004), HOUSING)
  // Raised edges along the bends, as on the photos
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) p.beam([...PROFILE[i], s * (HALF + 0.004)], [...PROFILE[i + 1], s * (HALF + 0.004)], 0.007, BLACK)
  }
  p.box([0.022, 0.03, 2 * HALF - 0.03], [0.142, 0.379, 0], BLACK, { rot: [0, 0, -0.3] })
  // Rubber flaps where the stubble enters
  for (const s of SIDES) p.box([0.008, 0.165, HALF - 0.02], [0.462, 0.135, s * (HALF / 2 + 0.004)], C.rubber, { finish: 'rubber', rot: [0, 0, 0.04] })
  p.box([0.006, 0.05, 2 * HALF - 0.02], [0.088, 0.055, 0], C.rubber, { finish: 'rubber' })
  // Toggle latch with a red handle on the front slope
  p.box([0.014, 0.07, 0.022], [0.398, 0.318, 0], C.steel, { ...metal, rot: [0, 0, 0.81] })
  p.beam([0.375, 0.345, 0], [0.372, 0.4, 0], 0.006, C.steel, metal)
  p.beam([0.372, 0.4, -0.024], [0.372, 0.4, 0.024], 0.009, R5.colors.red)
  p.beam([0.373, 0.375, 0], [0.372, 0.405, 0], 0.011, R5.colors.red)

  // Rotor bearing on the right side plate
  const right = HALF + 0.008
  p.cyl(0.062, 0.012, [ROTOR.x, ROTOR.y, right + 0.006], 'z', DARK, { seg: 36 })
  p.cyl(0.03, 0.03, [ROTOR.x, ROTOR.y, right + 0.015], 'z', BLACK)
  for (let i = 0; i < 6; i++) bolt(ROTOR.x + Math.cos((i * Math.PI) / 3) * 0.048, ROTOR.y + Math.sin((i * Math.PI) / 3) * 0.048, right + 0.014)

  // Lift arms, held between the double brackets of the robot
  for (const s of SIDES) {
    const z = s * R5.mount.z
    p.plate([[-0.02, 0.243], [-0.02, 0.281], [0.02, 0.322], [0.118, 0.318], [0.084, 0.21], [0.03, 0.214]], 0.018, z, BLACK)
    p.cyl(0.016, 0.028, [...PIVOT, z], 'z', C.steel, metal)
    p.cyl(0.007, 0.034, [...SPRING.arm, z], 'z', C.steel, metal)
    p.ring(0.012, 0.003, [SPRING.arm[0] - 0.006, SPRING.arm[1] + 0.012, z], 'z', C.steel, metal)
  }

  // Drive motor with cooling ribs, on the robot's left
  const [m0, m1] = [-0.345, -0.18]
  p.cyl(0.054, m1 - m0, [MOTOR.x, MOTOR.y, (m0 + m1) / 2], 'z', C.steel, { ...metal, seg: 40 })
  for (let z = m0 + 0.012; z < m1 - 0.03; z += 0.0125) p.cyl(0.064, 0.005, [MOTOR.x, MOTOR.y, z], 'z', C.steel, { ...metal, seg: 40 })
  p.cyl(0.06, 0.03, [MOTOR.x, MOTOR.y, m1 - 0.012], 'z', DARK, { seg: 40 })
  p.box([0.05, 0.03, 0.05], [MOTOR.x, MOTOR.y + 0.058, m1 - 0.04], DARK)
  p.beam([MOTOR.x + 0.045, MOTOR.y - 0.02, -0.33], [0.13, 0.3, -0.33], [0.04, 0.012], ORANGE)

  // Belt cover from the motor to the rotor
  const left = -HALF - 0.008
  const [motor, rotor] = [[MOTOR.x, MOTOR.y], [ROTOR.x, ROTOR.y]]
  p.plate(oblong(motor, 0.075, rotor, 0.07), 0.052, left - 0.03, ORANGE)
  p.plate(oblong(motor, 0.068, rotor, 0.063), 0.006, left - 0.059, ORANGE)
  for (const [x, y] of [[MOTOR.x - 0.03, MOTOR.y + 0.03], [0.17, 0.268], [0.125, 0.205], [ROTOR.x + 0.03, ROTOR.y - 0.03]]) bolt(x, y, left - 0.064, 0.007)

  // Gauge wheel arms at both front corners
  for (const [s, wheelZ, from] of [[1, WHEEL.z.right, right], [-1, WHEEL.z.left, left]]) {
    const top = 0.205
    p.box([0.06, 0.075, 0.01], [0.43, top, from + s * 0.005], ORANGE)
    for (const [dx, dy] of [[-0.02, 0.026], [0.02, 0.026], [-0.02, -0.026], [0.02, -0.026]]) bolt(0.43 + dx, top + dy, from + s * 0.013, 0.006)
    p.beam([0.43, top, from], [0.43, top, wheelZ], [0.04, 0.04], ORANGE)
    p.cyl(0.024, 0.075, [0.43, top - 0.012, wheelZ], 'y', ORANGE)
    p.cyl(0.03, 0.01, [0.43, top + 0.03, wheelZ], 'y', ORANGE)
    p.cyl(0.011, 0.03, [0.43, top + 0.045, wheelZ], 'y', C.steel, metal)
    p.cyl(0.013, 0.05, [0.43, 0.135, wheelZ], 'y', C.steel, metal)
    p.box([0.05, 0.01, 0.062], [0.436, 0.112, wheelZ], ORANGE)
    for (const k of SIDES) p.beam([0.44, 0.112, wheelZ + k * 0.027], [WHEEL.x, WHEEL.r, wheelZ + k * 0.027], [0.028, 0.006], ORANGE)
    p.cyl(0.006, 0.07, [WHEEL.x, WHEEL.r, wheelZ], 'z', C.steel, metal)
  }
  return p.build()
})

export const gaugeWheel = once(() =>
  pieces()
    .cyl(WHEEL.r, 0.04, [0, 0, 0], 'z', C.rubber, { finish: 'rubber', seg: 32 })
    .cyl(0.02, 0.044, [0, 0, 0], 'z', ORANGE, { seg: 5 }) // five sides, so that it can be seen turning
    .build(),
)

/** Flail rotor, origin on its axis. The number of flails is PROVISIONAL: they cannot be seen in the photos. */
export const flailRotor = once(() => {
  const p = pieces()
  p.cyl(0.036, 2 * HALF - 0.01, [0, 0, 0], 'z', C.worn, { finish: 'metal' })
  const count = 14
  for (let i = 0; i < count; i++) {
    const z = ((i + 0.5) / count - 0.5) * (R5_CUT_WIDTH - 0.03)
    for (const turn of [0, Math.PI]) {
      const a = turn + (i % 4) * (Math.PI / 4)
      const at = (r) => [Math.cos(a) * r, Math.sin(a) * r]
      p.beam([...at(0.03), z], [...at(0.062), z], [0.022, 0.012], DARK)
      for (const s of SIDES) p.beam([...at(0.055), z + s * 0.004], [...at(ROTOR.r), z + s * 0.018], [0.026, 0.004], C.steel, { finish: 'metal' })
    }
  }
  return p.build()
})

/** Coil spring along +Y from the origin, 1 m long: scale it to length. */
export const SPRING_COILS = 15
export const coilSpring = once(() => {
  const points = []
  const steps = SPRING_COILS * 14
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const r = 0.0135 * Math.min(1, Math.min(t, 1 - t) * 14)
    const a = t * SPRING_COILS * 2 * Math.PI
    points.push(new THREE.Vector3(Math.cos(a) * r, t, Math.sin(a) * r))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps * 2, 0.0028, 6)
})
