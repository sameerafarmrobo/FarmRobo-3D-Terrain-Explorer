import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import RobotBody from './RobotBody.jsx'
import Wheel from './Wheel.jsx'
import { WHEEL_MOUNTS } from './robotConfig.js'
import { placeOnTerrain } from './placeOnTerrain.js'
import ComponentHighlighter from '../inspect/ComponentHighlighter.jsx'

/**
 * Temporary four-wheel FarmRobo model built from primitives.
 * Body and each wheel are independent components. Each wheel sits in its own
 * mount group (suspension travel + steering) and has an inner spin group.
 *
 * Without a controller it rests statically at (x, z, yaw), or at `fixedPose`
 * ({ position, rotation }) when it is shown without terrain. A controller can
 * take over through the ref: { root, wheelMounts[4], wheelSpins[4] }.
 */
const FarmRobo = forwardRef(function FarmRobo({ x = 0, z = 0, yaw = 0, fixedPose }, ref) {
  const pose = useMemo(() => fixedPose ?? placeOnTerrain(x, z, yaw), [fixedPose, x, z, yaw])
  const root = useRef()
  const wheelMounts = useRef([])
  const wheelSpins = useRef([])

  useImperativeHandle(ref, () => ({
    root: root.current,
    wheelMounts: wheelMounts.current,
    wheelSpins: wheelSpins.current,
  }))

  return (
    <group ref={root} name="farmrobo" position={pose.position} rotation={pose.rotation}>
      <RobotBody />
      {WHEEL_MOUNTS.map(({ id, side, position }, i) => (
        <group key={id} name={id} position={position} ref={(el) => (wheelMounts.current[i] = el)}>
          <Wheel side={side} ref={(el) => (wheelSpins.current[i] = el)} />
        </group>
      ))}
      <ComponentHighlighter robotRef={root} />
    </group>
  )
})

export default FarmRobo
