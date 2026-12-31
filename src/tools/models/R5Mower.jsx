import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Logo } from '../../explorer/model/primitives.jsx'
import { TOOL_COLORS } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { PIVOT, r5MowerPose, ROTOR, SPRING, swung, WHEEL } from '../r5MowerUnit.js'
import { toolMotion } from '../toolMotion.js'
import { coilSpring, flailRotor, gaugeWheel, mowerBody } from './r5MowerParts.js'

// rad/s, chosen to look right. The real rotor (2400 rpm) would only flicker on a screen.
const ROTOR_SPEED = 24
const SIDES = [-1, 1]
const UP = new THREE.Vector3(0, 1, 0)
/** Reads from the front of the robot, on the top of the housing. */
const LOGO_TURN = new THREE.Euler().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), UP),
)

/** The mower without its springs, which belong between it and the robot. */
export function R5MowerBody({ rotorRef, wheelsRef }) {
  return (
    <>
      <Parts of={mowerBody()} />
      <Logo size={0.085} color="#d4231d" position={[0.24, 0.3745, 0.06]} rotation={LOGO_TURN} />
      <Parts ref={rotorRef} of={flailRotor()} position={[ROTOR.x, ROTOR.y, 0]} />
      <group ref={wheelsRef}>
        {Object.values(WHEEL.z).map((z) => (
          <Parts key={z} of={gaugeWheel()} position={[WHEEL.x, WHEEL.r, z]} />
        ))}
      </group>
    </>
  )
}

/** Front stubble mower of the R5, drawn from photos: swings on the front brackets, rolls on its gauge wheels. */
export default function R5Mower() {
  const body = useRef()
  const rotor = useRef()
  const wheels = useRef()
  const springs = useRef()
  const spring = useMemo(() => ({ dir: new THREE.Vector3() }), [])

  useFrame(() => {
    const { angle } = r5MowerPose
    const { step, dt, power, engaged } = toolMotion
    body.current.rotation.z = angle
    rotor.current.rotation.z -= power * dt * ROTOR_SPEED
    if (engaged) wheels.current.children.forEach((w) => { w.rotation.z -= step / WHEEL.r })
    const [x, y] = swung(SPRING.arm, angle)
    const dir = spring.dir.set(x - SPRING.hood[0], y - SPRING.hood[1], 0)
    for (const s of springs.current.children) {
      s.scale.set(1, dir.length(), 1)
      s.quaternion.setFromUnitVectors(UP, dir.clone().normalize())
    }
  })

  return (
    <>
      <group ref={body} position={[...PIVOT, 0]}>
        <group position={[-PIVOT[0], -PIVOT[1], 0]}>
          <R5MowerBody rotorRef={rotor} wheelsRef={wheels} />
        </group>
      </group>
      <group ref={springs}>
        {SIDES.map((s) => (
          <mesh key={s} geometry={coilSpring()} position={[...SPRING.hood, s * SPRING.z]} castShadow dispose={null}>
            <meshStandardMaterial color={TOOL_COLORS.worn} metalness={0.6} roughness={0.4} />
          </mesh>
        ))}
      </group>
    </>
  )
}
