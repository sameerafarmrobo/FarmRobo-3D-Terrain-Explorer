import { useState } from 'react'
import { R5_LIGHTS } from '../robot/r5Lights.js'
import { useStore } from '../sim/simStore.js'
import { transmitter } from './transmitter.js'

function Light({ on, position, aim, color, intensity, angle, reach }) {
  const [target, setTarget] = useState(null)
  return (
    <>
      <object3D ref={setTarget} position={aim} />
      {target && <spotLight position={position} target={target} color={color} intensity={on ? intensity : 0} distance={reach} angle={angle} penumbra={0.6} decay={1.6} />}
    </>
  )
}

/**
 * Lights of the R5, configured in robot/r5Lights.js. No lamps are drawn, their places are not known yet.
 * A light costs drawing time and adding one rebuilds all materials, so they come into the scene when first
 * switched on and then stay.
 */
export default function RobotLights() {
  const { lights } = useStore(transmitter)
  const [used, setUsed] = useState(lights)
  if (lights && !used) setUsed(true)
  return used && R5_LIGHTS.map((light, i) => <Light key={i} on={lights} {...light} />)
}
