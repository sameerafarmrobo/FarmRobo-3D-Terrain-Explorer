import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { actuatorPin } from '../hitch.js'
import Parts from '../Parts.jsx'
import SeedRows from './SeedRows.jsx'
import { twoUnits } from '../toolWork.js'
import { EYE_FRONT, SEEDER_MOUNT, SEEDER_URL, seederPose } from '../seederUnit.js'

useGLTF.preload(SEEDER_URL, false, false)

/** Three-row seeder from the CAD file: frame on its hinge rod, lift actuator, planting wheels. */
export default function Seeder() {
  const { scene } = useGLTF(SEEDER_URL, false, false)
  const nodes = useRef(null)
  const swing = useRef()
  const turning = useRef([])

  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    const node = (name) => scene.getObjectByName(name)
    const rod = node('actuatorRod')
    rod.userData.drawn ??= rod.position.clone()
    nodes.current = { frame: node('frame'), actuator: node('actuator'), rod, wheels: ['wheelL', 'wheelM', 'wheelR'].map(node) }
  }, [scene])

  useFrame(() => {
    const { frame, actuator, rod, wheels } = nodes.current
    frame.rotation.z = seederPose.lowered
    swing.current.rotation.z = seederPose.lowered
    turning.current.forEach((w) => { w.rotation.z = seederPose.roll })
    actuator.rotation.z = seederPose.actuator
    rod.position.copy(rod.userData.drawn).multiplyScalar(seederPose.stretch)
    wheels.forEach((w) => { w.rotation.z = seederPose.roll })
    // Two units: the one in the middle is taken off
    wheels[1].visible = turning.current[1].parent.visible = !twoUnits()
  })

  return (
    <group position={SEEDER_MOUNT} dispose={null}>
      <primitive object={scene} />
      <Parts of={actuatorPin()} position={[EYE_FRONT.x, EYE_FRONT.y, 0]} />
      <SeedRows swing={swing} turning={turning} />
    </group>
  )
}
