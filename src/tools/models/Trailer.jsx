import { useRef } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { lugWheel, once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { VEHICLE_CONFIG } from '../../sim/vehicleConfig.js'
import { TERRAINS } from '../../sim/terrainTypes.js'
import { simControls } from '../../sim/simStore.js'
import { sampleGround } from '../../sim/surface.js'
import { restWheel } from '../../sim/wheelContact.js'
import { addTrackMark, TRACK_SPACING } from '../../sim/trackMarks.js'

// Four-wheel drop-side trailer, after the reference photo. The front axle turns with the
// drawbar under the load bed. Sizes are scaled to the R1V2 by eye, not real dimensions.

const RED = '#ee3d17'
const GREY = '#4a4f57'
const WHEEL = { r: 0.17, width: 0.1 }
const TRACK = 0.55 // m between the wheel centres of an axle
const WHEELBASE = 0.8
const DRAWBAR = 0.86 // front axle to towing eye
const PIN = [-0.13, 0.3, 0] // towing pin behind the hitch plate (tool frame)
const MAX_DRAWBAR_ANGLE = 1.2 // rad, drawbar to robot
const MAX_TURNTABLE_ANGLE = 1.05 // rad, drawbar to load bed
const BED = { front: 0.67, rear: -0.67, half: 0.35, floor: 0.4, top: 0.66 }
const SIDES = [-1, 1]

/** Bracket and pin bolted to the robot's hitch plate. */
const bracket = once(() => {
  const p = pieces().box([0.012, 0.32, 0.12], [-0.006, 0.44, 0], C.black)
  for (const s of SIDES) p.plate([[-0.005, 0.5], [-0.005, 0.27], [-0.05, 0.27], [-0.05, 0.4]], 0.01, s * 0.045, C.black)
  for (const y of [0.272, 0.328]) p.box([0.15, 0.01, 0.07], [-0.08, y, 0], C.black).cyl(0.035, 0.01, [PIN[0] - 0.02, y, 0], 'y', C.black)
  p.cyl(0.0095, 0.12, [PIN[0], 0.305, 0], 'y', C.steel, { finish: 'metal' }).ring(0.017, 0.0035, [PIN[0], 0.378, 0], 'z', C.steel, { finish: 'metal' })
  for (const y of [0.55, 0.48]) for (const s of SIDES) p.cyl(0.008, 0.012, [-0.016, y, s * 0.035], 'x', C.steel, { seg: 6, finish: 'metal' })
  return p.build()
})

/** A-shaped drawbar. Origin at the front axle, pointing +X to the eye. */
const drawbar = once(() => {
  const p = pieces()
  for (const s of SIDES) p.beam([0.03, 0, s * 0.17], [DRAWBAR - 0.14, 0, s * 0.018], [0.045, 0.026], C.black)
  p.box([0.03, 0.036, 0.25], [0.24, 0, 0], C.black).box([0.026, 0.034, 0.15], [0.47, 0, 0], C.black).box([0.03, 0.036, 0.34], [0.03, 0, 0], C.black)
  p.box([0.16, 0.04, 0.04], [DRAWBAR - 0.11, 0, 0], C.black)
  p.ring(0.022, 0.009, [DRAWBAR, 0, 0], 'y', C.black)
  p.cyl(0.013, 0.36, [0, 0, 0], 'z', C.steel, { finish: 'metal' })
  return p.build()
})

function axle(turntable) {
  const p = pieces()
  p.cyl(0.021, TRACK - 0.02, [0, 0, 0], 'z', C.dark).box([0.04, 0.045, 0.36], [0, 0, 0], C.dark)
  for (const s of SIDES) {
    // Leaf spring: stacked, slightly bowed leaves
    for (let i = 0; i < 4; i++) {
      const half = 0.17 - i * 0.034
      const y = 0.052 - i * 0.008
      p.tube([[-half, y + 0.03 * (half / 0.17) ** 2, s * 0.17], [0, y, s * 0.17], [half, y + 0.03 * (half / 0.17) ** 2, s * 0.17]], 0.0055, C.black, { seg: 4 })
    }
    for (const x of [-0.17, 0.17]) p.box([0.02, 0.06, 0.03], [x, 0.105, s * 0.17], C.black)
    for (const x of [-0.02, 0.02]) p.beam([x, -0.03, s * 0.17], [x, 0.065, s * 0.17], 0.005, C.steel, { finish: 'metal' })
  }
  if (turntable) {
    for (const s of SIDES) p.box([0.42, 0.03, 0.03], [0, 0.135, s * 0.17], C.black)
    for (const x of [-0.15, 0.15]) p.box([0.03, 0.03, 0.34], [x, 0.135, 0], C.black)
    p.ring(0.15, 0.011, [0, 0.158, 0], 'y', C.dark)
  }
  return p.build()
}
const frontAxle = once(() => axle(true))
const rearAxle = once(() => axle(false))
const wheel = once(() => lugWheel(pieces(), WHEEL.r, WHEEL.width, { lugs: 20, tyre: '#34363a' }).build())

/** Load bed and chassis. Origin on the ground, midway between the axles. */
const bed = once(() => {
  const p = pieces()
  const { front, rear, half, floor, top } = BED
  const length = front - rear
  const height = top - floor
  // Chassis rails, cross members and props
  for (const s of SIDES) {
    p.box([length - 0.06, 0.05, 0.035], [0, floor - 0.065, s * 0.17], C.black)
    p.beam([-0.1, floor - 0.06, s * 0.17], [-WHEELBASE / 2 + 0.17, 0.28, s * 0.17], [0.022, 0.02], C.black)
    p.beam([-WHEELBASE / 2 - 0.17, 0.28, s * 0.17], [rear + 0.04, floor - 0.06, s * 0.17], [0.022, 0.02], C.black)
  }
  for (const x of [-0.6, -0.4, -0.18, 0.05, 0.4, 0.6]) p.box([0.03, 0.035, half * 2 - 0.04], [x, floor - 0.035, 0], C.black)
  p.cyl(0.17, 0.02, [WHEELBASE / 2, floor - 0.075, 0], 'y', C.dark, { seg: 32 })
  // Floor and the grey skirt around it
  p.box([length, 0.014, half * 2], [0, floor - 0.008, 0], '#3a3e45')
  for (const s of SIDES) {
    p.box([length + 0.02, 0.05, 0.016], [0, floor - 0.02, s * (half + 0.004)], GREY)
    for (let x = -0.6; x <= 0.61; x += 0.15) p.cyl(0.0055, 0.006, [x, floor - 0.02, s * (half + 0.014)], 'z', C.steel, { seg: 6, finish: 'metal' })
  }
  for (const x of [front, rear]) p.box([0.016, 0.05, half * 2 + 0.02], [x + Math.sign(x) * 0.004, floor - 0.02, 0], GREY)

  // Drop sides: pressed panels with rounded horizontal beads, folded top edge
  const mid = floor + height / 2
  const beads = [0.24, 0.5, 0.76].map((f) => floor + height * f)
  for (const s of SIDES) {
    for (const [a, b] of [[rear, -0.012], [0.012, front]]) {
      const len = b - a - 0.02
      const x = (a + b) / 2
      p.box([len, height, 0.012], [x, mid, s * half], RED)
      for (const y of beads) p.box([len - 0.05, 0.02, 0.012], [x, y, s * (half + 0.008)], RED).box([len - 0.05, 0.005, 0.006], [x, y - 0.0125, s * (half + 0.007)], '#a92a10')
      p.box([len, 0.014, 0.024], [x, top - 0.006, s * half], RED)
      for (const end of [a + 0.035, b - 0.035]) for (const y of [beads[0] - 0.03, beads[2] - 0.03]) p.box([0.016, 0.03, 0.01], [end, y, s * (half + 0.012)], C.black)
    }
    // Centre and corner posts
    for (const x of [rear, 0, front]) p.box([0.024, height + 0.02, 0.024], [x, mid, s * half], RED)
    for (const x of [rear, front]) for (const f of [0.3, 0.72]) p.box([0.012, 0.036, 0.012], [x, floor + height * f, s * (half + 0.013)], C.black)
  }
  for (const x of [rear, front]) {
    const out = Math.sign(x)
    p.box([0.012, height, half * 2 - 0.02], [x, mid, 0], RED)
    for (const y of beads) p.box([0.012, 0.02, half * 2 - 0.08], [x + out * 0.008, y, 0], RED).box([0.006, 0.005, half * 2 - 0.08], [x + out * 0.007, y - 0.0125, 0], '#a92a10')
    p.box([0.024, 0.014, half * 2], [x, top - 0.006, 0], RED)
  }
  // Black stakes that hold the front board
  for (const s of SIDES) p.box([0.018, 0.2, 0.03], [front + 0.02, floor + 0.045, s * 0.24], C.black).box([0.03, 0.03, 0.034], [front + 0.014, floor + 0.13, s * 0.24], C.black)
  // Rear bar with lights and reflectors
  p.box([0.03, 0.045, half * 2 + 0.03], [rear - 0.03, floor - 0.075, 0], C.black)
  for (const s of SIDES) {
    p.box([0.012, 0.034, 0.075], [rear - 0.05, floor - 0.075, s * 0.29], '#c4160e').box([0.012, 0.034, 0.03], [rear - 0.05, floor - 0.075, s * 0.232], '#f09a1a')
    p.box([0.03, 0.05, 0.02], [rear - 0.012, floor - 0.05, s * 0.17], C.black)
  }
  return p.build()
})

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clampTo = (angle, centre, limit) => centre + THREE.MathUtils.clamp(wrap(angle - centre), -limit, limit)
const headingOf = (dx, dz) => Math.atan2(-dz, dx)

/** Rests one axle's two wheels on the ground at its centre (x, z). */
function restAxle(axleState, x, z, heading, sink) {
  const fx = Math.cos(heading)
  const fz = -Math.sin(heading)
  axleState.wheels.forEach((w, i) => {
    const s = SIDES[i] * (TRACK / 2)
    w.x = x - fz * s
    w.z = z + fx * s
    restWheel(w.x, w.z, fx, fz, WHEEL.r, WHEEL.width, VEHICLE_CONFIG.contactSpacing, 2, w)
    if (!w.rockId) w.centerY -= sink
  })
  const [left, right] = axleState.wheels
  Object.assign(axleState, { x, z, heading, y: (left.centerY + right.centerY) / 2, roll: Math.atan2(left.centerY - right.centerY, TRACK) })
}

function layTracks(axleState) {
  if (!TERRAINS[simControls.get().terrain]?.trackMarks) return
  for (const w of axleState.wheels) {
    if (w.markX !== undefined && Math.hypot(w.x - w.markX, w.z - w.markZ) < TRACK_SPACING) continue
    const first = w.markX === undefined
    w.markX = w.x
    w.markZ = w.z
    if (first || w.rockId) continue
    const e = 0.08
    const hx = sampleGround(w.x + e, w.z) - sampleGround(w.x - e, w.z)
    const hz = sampleGround(w.x, w.z + e) - sampleGround(w.x, w.z - e)
    const len = Math.hypot(hx, 2 * e, hz)
    addTrackMark(w.x, sampleGround(w.x, w.z) + 0.004, w.z, -hx / len, (2 * e) / len, -hz / len, axleState.heading)
  }
}

const newAxle = () => ({ x: 0, y: 0, z: 0, heading: 0, roll: 0, spin: 0, wheels: [{}, {}] })

/**
 * The bracket is fixed to the robot; the trailer itself lives in the scene and is pulled by
 * the pin: each axle follows the point that tows it, always along its own heading.
 */
export default function Trailer() {
  const scene = useThree((s) => s.scene)
  const hitch = useRef()
  const body = useRef()
  const bar = useRef()
  const axles = useRef([])
  const wheels = useRef([])
  const memory = useRef(null)

  useFrame((_, delta) => {
    const state = (memory.current ??= { pin: null, front: newAxle(), rear: newAxle(), body: null })
    const dt = Math.min(delta, 0.1)
    const pin = hitch.current.localToWorld(new THREE.Vector3(...PIN))
    const ahead = hitch.current.localToWorld(new THREE.Vector3(PIN[0] + 1, PIN[1], PIN[2])).sub(pin)
    const robotHeading = headingOf(ahead.x, ahead.z)
    const { front, rear } = state
    const sink = TERRAINS[simControls.get().terrain].sinkBase * 0.5

    const fresh = !state.pin || state.pin.distanceTo(pin) > 0.5 // just fitted, or the robot was reset
    if (fresh) {
      front.heading = rear.heading = robotHeading
      for (const a of [front, rear]) for (const w of a.wheels) w.markX = undefined
    }
    const still = !fresh && state.pin.distanceTo(pin) < 1e-6
    state.pin = pin

    if (!still) {
      // Front axle: at drawbar length from the pin, towards where it was before
      const reach = Math.sqrt(DRAWBAR ** 2 - Math.min((pin.y - front.y) ** 2, 0.2))
      const wasFront = [front.x, front.z]
      const barHeading = fresh ? robotHeading : clampTo(headingOf(pin.x - front.x, pin.z - front.z), robotHeading, MAX_DRAWBAR_ANGLE)
      const fx = pin.x - Math.cos(barHeading) * reach
      const fz = pin.z + Math.sin(barHeading) * reach
      // Rear axle: at wheelbase length from the front axle
      const wasRear = [rear.x, rear.z]
      const bodyHeading = fresh ? robotHeading : clampTo(headingOf(fx - rear.x, fz - rear.z), barHeading, MAX_TURNTABLE_ANGLE)
      const rx = fx - Math.cos(bodyHeading) * WHEELBASE
      const rz = fz + Math.sin(bodyHeading) * WHEELBASE
      restAxle(front, fx, fz, barHeading, sink)
      restAxle(rear, rx, rz, bodyHeading, sink)
      if (!fresh) {
        for (const [a, [x, z]] of [[front, wasFront], [rear, wasRear]]) {
          a.spin -= ((a.x - x) * Math.cos(a.heading) - (a.z - z) * Math.sin(a.heading)) / WHEEL.r
          layTracks(a)
        }
      }
    }

    // Load bed on its springs
    const goal = {
      y: (front.y + rear.y) / 2 - WHEEL.r,
      pitch: Math.atan2(front.y - rear.y, WHEELBASE),
      roll: (front.roll + rear.roll) / 2,
    }
    if (fresh || !state.body) state.body = goal
    else for (const k of ['y', 'pitch', 'roll']) state.body[k] = goal[k] + (state.body[k] - goal[k]) * Math.exp(-dt * 14)

    body.current.position.set((front.x + rear.x) / 2, state.body.y, (front.z + rear.z) / 2)
    body.current.rotation.set(state.body.roll, rear.heading, state.body.pitch, 'YZX')
    bar.current.position.set(front.x, front.y, front.z)
    bar.current.rotation.set(0, front.heading, Math.asin(THREE.MathUtils.clamp((pin.y - front.y) / DRAWBAR, -1, 1)), 'YZX')
    ;[front, rear].forEach((a, i) => {
      axles.current[i].position.set(a.x, a.y, a.z)
      axles.current[i].rotation.set(a.roll, a.heading, 0, 'YZX')
      for (const s of [0, 1]) wheels.current[i * 2 + s].rotation.z = a.spin
    })
  }, -2.4)

  return (
    <>
      <Parts ref={hitch} of={bracket()} />
      {createPortal(
        <group name="trailer">
          <Parts ref={body} of={bed()} />
          <Parts ref={bar} of={drawbar()} />
          {[frontAxle(), rearAxle()].map((parts, i) => (
            <group key={i} ref={(g) => { axles.current[i] = g }}>
              <Parts of={parts} />
              {SIDES.map((s, k) => (
                <group key={s} position={[0, 0, (s * TRACK) / 2]} scale={[1, 1, s]}>
                  <Parts ref={(g) => { wheels.current[i * 2 + k] = g }} of={wheel()} />
                </group>
              ))}
            </group>
          ))}
        </group>,
        scene,
      )}
    </>
  )
}
