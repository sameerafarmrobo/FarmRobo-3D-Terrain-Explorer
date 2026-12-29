import { useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { cultivator, cultivatorPose, CULTIVATORS } from '../cultivatorUnit.js'
import { useStore } from '../../sim/simStore.js'
import { armBolts, LOW_PIN } from '../hitch.js'
import Parts from '../Parts.jsx'

for (const { url } of Object.values(CULTIVATORS)) useGLTF.preload(url, false, false)

const pivots = ([x, y]) => [[x, y], [x, y + 0.2]]
const BOLTS = Object.fromEntries(Object.entries(CULTIVATORS).map(([id, { front: [x, y] }]) => [id, { front: armBolts(pivots([x, y])), rear: armBolts(pivots([x - 0.41, y])) }]))

/** Remembers a part's place in the CAD. */
function withDrawn(o) {
  o.userData.drawn ??= o.position.clone()
  return o
}

/** Cultivator from the CAD files: lifting frame with a weeding blade or three duck foot tines. */
function Unit({ type }) {
  const { scene } = useGLTF(CULTIVATORS[type].url, false, false)
  const nodes = useRef(null)
  const moving = useRef()

  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    const node = (name) => withDrawn(scene.getObjectByName(name))
    nodes.current = { rod: node('actuatorRod'), rear: node('rear'), actuator: node('actuator'), arms: [node('armsTop'), node('armsBottom')] }
  }, [scene])

  useFrame(() => {
    const { rod, rear, actuator, arms } = nodes.current
    const { angle, back, up, eye } = cultivatorPose
    arms.forEach((a) => { a.rotation.z = -angle })
    moving.current.position.set(back, up, 0)
    rear.position.copy(rear.userData.drawn).add(moving.current.position)
    actuator.position.copy(actuator.userData.drawn)
    actuator.position.x += eye[0]
    actuator.position.y += eye[1]
    actuator.rotation.z = cultivatorPose.actuator
    rod.position.copy(rod.userData.drawn).setLength(cultivatorPose.length)
  })

  return (
    <group position={LOW_PIN} dispose={null}>
      <primitive object={scene} />
      <Parts of={BOLTS[type].front()} />
      <Parts ref={moving} of={BOLTS[type].rear()} />
    </group>
  )
}

export default function Cultivator() {
  const { type } = useStore(cultivator)
  return <Unit key={type} type={type} />
}
