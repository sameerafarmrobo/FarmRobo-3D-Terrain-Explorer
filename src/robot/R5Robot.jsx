import { useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react'
import R5Model from '../explorer/model/R5Model.jsx'
import { R5 } from '../explorer/model/r5Parts.js'
import { placeLugs, trackPath } from '../explorer/model/trackGeometry.js'
import ComponentHighlighter from '../inspect/ComponentHighlighter.jsx'
import { SIM_R5 } from './simRobot.js'
import { placeOnTerrain } from './placeOnTerrain.js'

const PATH = trackPath(R5.track.rear, R5.track.front)
const [FRONT_R, REAR_R] = [R5.track.front.r, R5.track.rear.r]

/** The R5 as a movable robot. Same use as R1Robot. */
export default function R5Robot({ ref, x = 0, z = 0, yaw = 0, fixedPose, children }) {
  const pose = useMemo(() => fixedPose ?? placeOnTerrain(x, z, yaw, SIM_R5), [fixedPose, x, z, yaw])
  const root = useRef()

  useImperativeHandle(ref, () => {
    const node = (name) => root.current.getObjectByName(name)
    // Wheel states come in the order front left, front right, rear left, rear right.
    const tracks = ['trackLeft', 'trackRight'].map((id, i) => ({
      front: i,
      rear: i + 2,
      frontWheel: node(`${id}Front`),
      rearWheel: node(`${id}Rear`),
      lugs: node(`${id}Lugs`),
      shown: null,
    }))
    return {
      root: root.current,
      poseWheels(wheels) {
        for (const t of tracks) {
          // One belt drives both wheels: it runs as far as they roll on average.
          const run = -(wheels[t.front].spin * FRONT_R + wheels[t.rear].spin * REAR_R) / 2
          if (run === t.shown) continue
          t.shown = run
          t.frontWheel.rotation.z = -run / FRONT_R
          t.rearWheel.rotation.z = -run / REAR_R
          placeLugs(t.lugs, PATH, R5.track, run)
        }
      },
    }
  }, [])

  useLayoutEffect(() => {
    root.current.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
  }, [])

  return (
    <group ref={root} name="farmrobo" position={pose.position} rotation={pose.rotation}>
      <R5Model moving />
      <ComponentHighlighter robotRef={root} />
      {children}
    </group>
  )
}
