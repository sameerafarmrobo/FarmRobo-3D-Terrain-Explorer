import { useLayoutEffect, useRef } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { LOW_PIN } from '../hitch.js'
import { COUPLER_PIN, COUPLER_URL, cylinderAt, trailer, TRAILERS, WHEEL } from '../trailerUnit.js'
import { VEHICLE_CONFIG } from '../../sim/vehicleConfig.js'
import { TERRAINS } from '../../sim/terrainTypes.js'
import { simControls, useStore } from '../../sim/simStore.js'
import { sampleGround } from '../../sim/surface.js'
import { restWheel } from '../../sim/wheelContact.js'
import { addTrackMark, TRACK_SPACING } from '../../sim/trackMarks.js'

for (const url of [COUPLER_URL, ...Object.values(TRAILERS).map((t) => t.url)]) useGLTF.preload(url, false, false)

const MAX_ANGLE = 1.1 // rad, trailer to robot
const TIP_SPEED = 0.14 // rad/s
const GATE_SPEED = 1.2 // full swings per second
const GATE_HANGS = 3.1 // rad from closed to hanging straight down

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const headingOf = (dx, dz) => Math.atan2(-dz, dx)
const towards = (from, to, step) => from + THREE.MathUtils.clamp(to - from, -step, step)

function useShadows(scene) {
  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
  }, [scene])
}

function layTracks(wheels, heading) {
  if (!TERRAINS[simControls.get().terrain]?.trackMarks) return
  for (const w of wheels) {
    if (w.markX !== undefined && Math.hypot(w.x - w.markX, w.z - w.markZ) < TRACK_SPACING) continue
    const first = w.markX === undefined
    w.markX = w.x
    w.markZ = w.z
    if (first || w.rockId) continue
    const e = 0.08
    const hx = sampleGround(w.x + e, w.z) - sampleGround(w.x - e, w.z)
    const hz = sampleGround(w.x, w.z + e) - sampleGround(w.x, w.z - e)
    const len = Math.hypot(hx, 2 * e, hz)
    addTrackMark(w.x, sampleGround(w.x, w.z) + 0.004, w.z, -hx / len, (2 * e) / len, -hz / len, heading)
  }
}

/**
 * One trailer, drawn in the scene and pulled by the coupler pin: its axle follows the pin along
 * the trailer's own heading, both wheels rest on the ground, and the towing eye stays on the pin.
 */
function Pulled({ hitch, unit }) {
  const { scene } = useGLTF(unit.url, false, false)
  const body = useRef()
  const nodes = useRef(null)
  const memory = useRef(null)
  useShadows(scene)

  useLayoutEffect(() => {
    const node = (name) => scene.getObjectByName(name)
    const stand = node('stand')
    const rod = node('rod')
    stand.userData.drawn ??= stand.position.y
    stand.position.y = stand.userData.drawn + unit.standUp
    if (rod) rod.userData.drawn ??= rod.position.clone()
    nodes.current = { wheels: [node('wheelL'), node('wheelR')], gate: node('gate'), bed: node('bed'), barrel: node('barrel'), rod }
  }, [scene, unit])

  useFrame((_, delta) => {
    const s = (memory.current ??= { pin: null, x: 0, z: 0, heading: 0, spin: 0, wheels: [{}, {}], tilt: 0, gate: 0 })
    const dt = Math.min(delta, 0.1)
    const pin = hitch.current.localToWorld(new THREE.Vector3(...COUPLER_PIN))
    const ahead = hitch.current.localToWorld(new THREE.Vector3(COUPLER_PIN[0] + 1, COUPLER_PIN[1], COUPLER_PIN[2])).sub(pin)
    const robotHeading = headingOf(ahead.x, ahead.z)
    const fresh = !s.pin || s.pin.distanceTo(pin) > 0.5 // just hitched, or the robot was reset
    const still = !fresh && s.pin.distanceTo(pin) < 1e-6
    s.pin = pin

    if (!still) {
      const heading = fresh ? robotHeading : robotHeading + THREE.MathUtils.clamp(wrap(headingOf(pin.x - s.x, pin.z - s.z) - robotHeading), -MAX_ANGLE, MAX_ANGLE)
      const fx = Math.cos(heading)
      const fz = -Math.sin(heading)
      const { axle } = unit
      const reach = Math.hypot(axle.x, axle.y)
      const slope = Math.atan2(-axle.y, -axle.x) // of the line axle to eye, trailer level
      const place = (pitch) => {
        const back = reach * Math.cos(slope + pitch)
        return [pin.x - fx * back, pin.z - fz * back]
      }
      const sink = TERRAINS[simControls.get().terrain].sinkBase * 0.5
      const [x, z] = place(s.pitch ?? 0)
      s.wheels.forEach((w, i) => {
        w.x = x - fz * unit.wheels[i]
        w.z = z + fx * unit.wheels[i]
        restWheel(w.x, w.z, fx, fz, WHEEL.radius, WHEEL.width, VEHICLE_CONFIG.contactSpacing, 2, w)
        if (!w.rockId) w.centerY -= sink
      })
      const [left, right] = s.wheels
      const axleY = (left.centerY + right.centerY) / 2
      s.pitch = Math.asin(THREE.MathUtils.clamp((pin.y - axleY) / reach, -0.9, 0.9)) - slope
      s.roll = Math.atan2(left.centerY - right.centerY, unit.wheels[1] - unit.wheels[0])
      if (fresh) for (const w of s.wheels) w.markX = undefined
      else {
        s.spin -= ((x - s.x) * fx + (z - s.z) * fz) / WHEEL.radius
        layTracks(s.wheels, heading)
      }
      Object.assign(s, { x, z, heading })
    }
    body.current.position.copy(pin)
    body.current.rotation.set(s.roll, s.heading, s.pitch, 'YZX')

    // The gate opens before the bed tips, and closes once the bed is down again
    const { tilt, gateOpen } = trailer.get()
    const goal = unit.tips ? (tilt * Math.PI) / 180 : 0
    s.gate = towards(s.gate, gateOpen || goal > 0 || s.tilt > 0 ? 1 : 0, dt * GATE_SPEED)
    s.tilt = towards(s.tilt, s.gate > 0.9 ? goal : 0, dt * TIP_SPEED)

    const { wheels, gate, bed, barrel, rod } = nodes.current
    wheels.forEach((w) => { w.rotation.z = s.spin })
    gate.rotation.z = s.gate * (GATE_HANGS - s.tilt)
    if (bed) {
      const { turn, stretch } = cylinderAt(s.tilt)
      bed.rotation.z = s.tilt
      barrel.rotation.z = turn
      rod.position.copy(rod.userData.drawn).multiplyScalar(stretch)
    }
  }, -2.4)

  return (
    <group ref={body} name="trailer" dispose={null}>
      <primitive object={scene} />
    </group>
  )
}

/** Static or hydraulic trailer from the CAD files. The coupler on the hitch pins belongs to the robot side. */
export default function Trailer() {
  const { type } = useStore(trailer)
  const { scene: coupler } = useGLTF(COUPLER_URL, false, false)
  const scene = useThree((s) => s.scene)
  const hitch = useRef()
  useShadows(coupler)
  return (
    <>
      <group ref={hitch} position={LOW_PIN} dispose={null}>
        <primitive object={coupler} />
      </group>
      {createPortal(<Pulled key={type} hitch={hitch} unit={TRAILERS[type]} />, scene)}
    </>
  )
}
