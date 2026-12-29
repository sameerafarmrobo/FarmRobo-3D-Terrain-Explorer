import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { actuatorPin, armBolts, LOW_PIN } from '../hitch.js'
import Parts from '../Parts.jsx'
import { EYE_FRONT, MOWER_URL, mowerPose, PIVOTS, ROLLER } from '../mowerUnit.js'
import { toolMotion } from '../toolMotion.js'

useGLTF.preload(MOWER_URL, false, false)

// rad/s, chosen to look right. The real rotor (1800-2500 rpm) would only flicker on a screen.
const ROTOR_SPEED = 24
const BELT_RATIO = 132 / 106 // pulley diameters in the CAD

const frontBolts = armBolts(PIVOTS.front)
const rearBolts = armBolts(PIVOTS.rear)

/** Stubble mower from the CAD file: parallel arms, lift actuator, flail rotor, rear roller. */
export default function StubbleMower() {
  const { scene } = useGLTF(MOWER_URL, false, false)
  const nodes = useRef(null)
  const moving = useRef()

  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    const node = (name) => scene.getObjectByName(name)
    const rod = node('actuatorRod')
    const rear = node('rear')
    rod.userData.drawn ??= rod.position.clone()
    rear.userData.drawn ??= rear.position.clone()
    nodes.current = { rod, rear, rotor: node('rotor'), pulley: node('drivePulley'), roller: node('roller'), actuator: node('actuator'), arms: [node('armsTop'), node('armsBottom')] }
  }, [scene])

  useFrame(() => {
    const { rod, rear, rotor, pulley, roller, actuator, arms } = nodes.current
    const { turn, back, up, stretch } = mowerPose
    const { step, dt, power, engaged } = toolMotion
    arms.forEach((a) => { a.rotation.z = -turn })
    rear.position.copy(rear.userData.drawn)
    rear.position.x += back
    rear.position.y += up
    moving.current.position.set(back, up, 0)
    actuator.rotation.z = mowerPose.actuator
    rod.position.copy(rod.userData.drawn).multiplyScalar(stretch)
    rotor.rotation.z -= power * dt * ROTOR_SPEED
    pulley.rotation.z -= power * dt * ROTOR_SPEED * BELT_RATIO
    if (engaged) roller.rotation.z -= step / ROLLER.radius
  })

  return (
    <group position={LOW_PIN} dispose={null}>
      <primitive object={scene} />
      <Parts of={actuatorPin()} position={[EYE_FRONT.x, EYE_FRONT.y, 0]} />
      <Parts of={frontBolts()} />
      <Parts ref={moving} of={rearBolts()} />
    </group>
  )
}
