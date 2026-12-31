import { R5 } from '../../explorer/model/r5Parts.js'
import { once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import { MOUNT } from '../htpSprayer.js'
import Parts from '../Parts.jsx'
import { R5_FEED, R5_TANK, SPRAYER_AT } from '../r5SprayerUnit.js'
import Sprayer from './Sprayer.jsx'
import WaterTank from './WaterTank.jsx'

const SIDES = [-1, 1]
const PIN_Z = 0.085 // the sprayer hangs on two pins 170 mm apart

/** PROVISIONAL adapter: arms in the double brackets of the robot, a cross tube, and the two pins of the sprayer. */
const adapter = once(() => {
  const p = pieces()
  const [x, y] = SPRAYER_AT
  const back = x - 0.032
  for (const s of SIDES) {
    p.plate([[-0.025, 0.155], [-0.025, 0.28], [back, 0.28], [back, 0.155]], 0.018, s * R5.mount.z, C.dark)
    p.box([0.008, 0.12, 0.05], [back, y + 0.043, s * 0.105], C.dark)
    p.box([0.07, 0.05, 0.01], [x - 0.004, y, s * (PIN_Z + 0.026)], C.dark)
    p.cyl(0.009, 0.075, [x, y, s * PIN_Z], 'z', C.steel, { finish: 'metal' })
  }
  p.box([0.036, 0.036, 2 * R5.mount.z + 0.018], [back - 0.02, 0.262, 0], C.dark)
  p.box([0.036, 0.036, 2 * R5.mount.z + 0.018], [back - 0.02, 0.175, 0], C.dark)
  return p.build()
})

/** The sprayer CAD on the front mount of the R5. */
export default function R5Sprayer() {
  return (
    <>
      <Parts of={adapter()} />
      <group position={[...SPRAYER_AT, 0]} rotation-y={Math.PI}>
        <group position={MOUNT.map((v) => -v)}>
          <Sprayer feed={R5_FEED} />
        </group>
      </group>
    </>
  )
}

export const R5WaterTank = () => <WaterTank spec={R5_TANK} />
