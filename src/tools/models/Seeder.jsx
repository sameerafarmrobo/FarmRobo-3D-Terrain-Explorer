import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { actuatorPin } from '../hitch.js'
import Parts from '../Parts.jsx'
import { seedBox, seedBoxEdges, seedDisc, seedFill, wheelBlocks } from './seedBox.js'
import { AXLE, EYE_FRONT, HINGE, LEVEL, SEED_ROWS, SEEDER_MOUNT, SEEDER_URL, seederPose } from '../seederUnit.js'

useGLTF.preload(SEEDER_URL, false, false)

const CLEAR = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false })
const EDGE = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false })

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
  })

  return (
    <group position={SEEDER_MOUNT} dispose={null}>
      <primitive object={scene} />
      <Parts of={actuatorPin()} position={[EYE_FRONT.x, EYE_FRONT.y, 0]} />
      {/* Seed box and wheel cover of each row, carried by the frame like the wheels */}
      <group ref={swing} position={[HINGE.x, HINGE.y, 0]}>
        {SEED_ROWS.map((z, i) => (
          <group key={z} position={[AXLE.x - HINGE.x, AXLE.y - HINGE.y, z]}>
            <group ref={(g) => { if (g) turning.current[i] = g }}>
              <Parts of={wheelBlocks()} />
              <mesh geometry={seedDisc()} material={CLEAR} />
            </group>
            <group rotation={[0, 0, -LEVEL]}>
              <Parts of={seedFill()} />
              <mesh geometry={seedBox()} material={CLEAR} renderOrder={1} />
              <lineSegments geometry={seedBoxEdges()} material={EDGE} renderOrder={1} />
            </group>
          </group>
        ))}
      </group>
    </group>
  )
}
