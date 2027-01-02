import { fieldSetup } from '../../fields/fieldSetup.js'
import { useStore } from '../../sim/simStore.js'
import { once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import { MOUNT } from '../htpSprayer.js'
import Parts from '../Parts.jsx'
import { r5Carrier, REAR_MOUNT, SPRAYER_AT } from '../r5SprayerUnit.js'
import R5Carrier from './R5Carrier.jsx'
import Sprayer from './Sprayer.jsx'
import WaterTank from './WaterTank.jsx'

const SIDES = [-1, 1]
const PIN_Z = 0.085 // the sprayer hangs on two pins 170 mm apart

/** PROVISIONAL frame: arms from the chassis along both sides of the rear cover, two cross tubes, and the pins of the sprayer. */
const frame = once(() => {
  const p = pieces()
  const [x, y] = SPRAYER_AT
  const tube = x + 0.045
  const arm = 0.15 // z: between the cover and the track
  const chassis = -0.34 - REAR_MOUNT
  for (const s of SIDES) {
    p.plate([[chassis, 0.16], [chassis, 0.25], [tube - 0.018, 0.285], [tube - 0.018, 0.155]], 0.01, s * arm, C.dark)
    p.box([0.008, 0.13, 0.05], [x + 0.03, y + 0.045, s * 0.105], C.dark)
    p.box([0.07, 0.05, 0.01], [x + 0.004, y, s * (PIN_Z + 0.026)], C.dark)
    p.cyl(0.009, 0.075, [x, y, s * PIN_Z], 'z', C.steel, { finish: 'metal' })
    for (const h of [0.185, 0.228]) p.cyl(0.008, 0.008, [chassis - 0.025, h, s * (arm + 0.006)], 'z', C.steel, { finish: 'metal', seg: 6 })
  }
  for (const h of [0.262, 0.175]) p.box([0.022, 0.032, 2 * arm + 0.01], [tube, h, 0], C.dark)
  return p.build()
})

const useCarrier = () => r5Carrier(useStore(fieldSetup).tankLitres)

/** The sprayer CAD behind the R5, its pump unit on the carrier. */
export default function R5Sprayer() {
  const { pump, feed } = useCarrier()
  return (
    <>
      <Parts of={frame()} />
      <group position={[SPRAYER_AT[0] - MOUNT[0], SPRAYER_AT[1] - MOUNT[1], -MOUNT[2]]}>
        <Sprayer feed={feed} pump={pump} />
      </group>
    </>
  )
}

/** Carrier and water tank, on the robot. */
export function R5WaterTank() {
  const carrier = useCarrier()
  return (
    <>
      <R5Carrier carrier={carrier} />
      <WaterTank spec={carrier.tank} />
    </>
  )
}
