import { useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'
import R1Model from '../explorer/model/R1Model.jsx'
import ComponentHighlighter from '../inspect/ComponentHighlighter.jsx'
import { SIM_ROBOT } from './simRobot.js'
import { placeOnTerrain } from './placeOnTerrain.js'

/**
 * The R1V2 model as a movable robot, for the terrain simulation and Robot View.
 *
 * Without a controller it rests statically at (x, z, yaw), or at `fixedPose`
 * ({ position, rotation }). A controller moves it through the ref:
 *   root       whole robot
 *   wheels[i]  { mount: travel + steering, spin: rolling, arm, strut: suspension }
 * Children (e.g. a fitted tool) are placed in the robot's frame and move with it.
 */
export default function R1Robot({ ref, x = 0, z = 0, yaw = 0, fixedPose, children }) {
  const pose = useMemo(() => fixedPose ?? placeOnTerrain(x, z, yaw), [fixedPose, x, z, yaw])
  const root = useRef()

  useImperativeHandle(ref, () => {
    const node = (name) => root.current.getObjectByName(name)
    return {
      root: root.current,
      wheels: SIM_ROBOT.wheelMounts.map(({ id }) => ({
        mount: node(id),
        spin: node(`${id}Spin`),
        arm: node(`${id}Arm`),
        strut: node(`${id}Strut`),
      })),
    }
  }, [])

  useLayoutEffect(() => {
    root.current.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
  }, [])

  return (
    <group ref={root} name="farmrobo" position={pose.position} rotation={pose.rotation}>
      <R1Model />
      <ComponentHighlighter robotRef={root} />
      {children}
    </group>
  )
}
