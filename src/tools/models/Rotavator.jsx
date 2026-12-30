import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import { actuatorPin, LOW_PIN } from '../hitch.js'
import Parts from '../Parts.jsx'
import { EYE_FRONT, JOINT_FRONT, JOINT_REAR, ROTAVATOR_URL, rotavatorPose } from '../rotavatorUnit.js'
import { toolMotion } from '../toolMotion.js'
import { cover } from './rotavatorCover.js'

useGLTF.preload(ROTAVATOR_URL, false, false)

const ROTOR_SPEED = 15 // rad/s, chosen to look right; the real speed is not confirmed

// ---- Drive shaft from the robot to the gearbox: on the field photo, not in the STP file ----
const SHAFT_SPEED = 22 // rad/s, chosen to look right

const yoke = (p, x, out) => {
  for (const s of [-1, 1]) p.box([0.045, 0.012, 0.03], [x + out * 0.016, s * 0.021, 0], C.black).box([0.045, 0.03, 0.012], [x - out * 0.016, 0, s * 0.021], C.black)
  return p.cyl(0.007, 0.052, [x, 0, 0], 'y', C.steel, { finish: 'metal' }).cyl(0.007, 0.052, [x, 0, 0], 'z', C.steel, { finish: 'metal' })
}
/** Robot half: joint and the black sleeve. Origin in the joint, -X towards the tool. */
const sleeve = once(() => yoke(pieces(), 0, -1).cyl(0.026, 0.2, [-0.135, 0, 0], 'x', C.rubber, { finish: 'rubber' }).cyl(0.018, 0.024, [0.03, 0, 0], 'x', C.black).build())
/** Tool half: joint, its collar on the gearbox shaft, and the bar that slides in the sleeve. */
const bar = once(() => yoke(pieces(), 0, 1).cyl(0.011, 0.22, [0.13, 0, 0], 'x', C.worn, { finish: 'metal', seg: 6 }).build())
const collar = once(() => pieces().cyl(0.022, 0.045, [-0.032, 0, 0], 'x', C.black).build())

/** Rotavator from the CAD file: parallel arms, lift actuator, turning blades; cover from the drawing. */
export default function Rotavator() {
  const { scene } = useGLTF(ROTAVATOR_URL, false, false)
  const nodes = useRef(null)
  const shield = useRef()
  const shaft = useRef([])

  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    const node = (name) => scene.getObjectByName(name)
    const rod = node('actuatorRod')
    const rear = node('rear')
    rod.userData.drawn ??= rod.position.clone()
    rear.userData.drawn ??= rear.position.clone()
    nodes.current = { rod, rear, rotor: node('rotor'), actuator: node('actuator'), arms: [node('armsTop'), node('armsBottom')] }
  }, [scene])

  useFrame(() => {
    const { rod, rear, rotor, actuator, arms } = nodes.current
    const { angle, back, up } = rotavatorPose
    arms.forEach((a) => { a.rotation.z = -angle })
    rear.position.copy(rear.userData.drawn)
    rear.position.x += back
    rear.position.y += up
    shield.current.position.set(back, up, 0)
    actuator.position.set(EYE_FRONT.x, EYE_FRONT.y, 0)
    actuator.rotation.z = rotavatorPose.actuator
    const joint = [JOINT_REAR[0] + back, JOINT_REAR[1] + up]
    const slope = Math.atan2(JOINT_FRONT[1] - joint[1], JOINT_FRONT[0] - joint[0])
    const [front, rearHalf, end] = shaft.current
    rearHalf.position.set(...joint, 0)
    end.position.set(...joint, 0)
    front.rotation.z = rearHalf.rotation.z = slope
    ;[front.children[0], rearHalf.children[0]].forEach((g) => { g.rotation.x += toolMotion.power * toolMotion.dt * SHAFT_SPEED })
    rod.position.copy(rod.userData.drawn).multiplyScalar(rotavatorPose.stretch)
    rotor.rotation.z -= toolMotion.power * toolMotion.dt * ROTOR_SPEED
  })

  return (
    <group position={LOW_PIN} dispose={null}>
      <primitive object={scene} />
      <Parts ref={shield} of={cover()} />
      <Parts of={actuatorPin()} position={[EYE_FRONT.x, EYE_FRONT.y, 0]} />
      <group ref={(g) => { shaft.current[0] = g }} position={[...JOINT_FRONT, 0]}><Parts of={sleeve()} /></group>
      <group ref={(g) => { shaft.current[1] = g }}><Parts of={bar()} /></group>
      <Parts ref={(g) => { shaft.current[2] = g }} of={collar()} />
    </group>
  )
}
