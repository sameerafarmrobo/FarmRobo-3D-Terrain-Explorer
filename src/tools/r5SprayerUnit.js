import { R5 } from '../explorer/model/r5Parts.js'
import { PORTS, PUMP_BOLTS } from './htpSprayer.js'
import { tankSpec } from './waterTank.js'

// HTP Adjustable Sprayer on the R5: the spray frame behind the rear cover, and a carrier on the hood. The carrier
// follows FarmRobo's photo: a tray for the water tank, next to the sprayer, and a smaller slotted section in front of
// it for the pump unit (the red housing with the brass pump). Tray, rails and supports follow from the size of the tank.
//
// PROVISIONAL: all sizes of the carriers and tanks, their place on the robot, the height of the sprayer, and the
// frame that holds it. What the R5 can carry is not confirmed either.

/** x (robot frame) of the tool frame of the sprayer: the back of the rear cover. */
export const REAR_MOUNT = R5.bay.rear

/** Where the sprayer's lower pin sits, in that frame (x forward). */
export const SPRAYER_AT = [-0.06, 0.175]

/** Point of the sprayer (htpSprayer.js) in the tool frame. */
export const onR5 = ([x, y, z]) => [SPRAYER_AT[0] + x, SPRAYER_AT[1] + y, z]
const fromRobot = ([x, y, z]) => [x - REAR_MOUNT - SPRAYER_AT[0], y - SPRAYER_AT[1], z]

/**
 * Tray for each tank, by litres (m). length, width: outside of the tray; corner, rail: height of the raised corners
 * and of the rail between them; tube: section of the square tube; lid: radius of the filler.
 */
const TRAYS = {
  100: { length: 0.56, width: 0.43, corner: 0.1, rail: 0.055, tube: 0.016, lid: 0.1 },
  500: { length: 0.78, width: 0.82, corner: 0.15, rail: 0.085, tube: 0.022, lid: 0.15 },
}
export const TANK_SIZES = Object.keys(TRAYS).map(Number)
export const DEFAULT_LITRES = 100

const TRAY_REAR = -0.5 // leaves room for the hoses in front of the sprayer
const FLOOR = 0.502 // top of the bottom plate, above the beams on the hood
const PUMP_BED = { length: 0.3, width: 0.19, depth: 0.05, above: 0.03 } // above: its top over the floor

function build(litres) {
  const { length, width, corner, rail, tube, lid } = TRAYS[litres]
  const half = width / 2
  const rear = TRAY_REAR
  const front = rear + length
  const gap = tube + 0.008 // between the tank and the outside of the tray
  const stepY = FLOOR + corner + tube / 2 + 0.006 // the tank widens above the rails
  const tank = tankSpec(litres, {
    footprint: { front: front - gap, back: rear + gap, foot: width - 2 * gap, body: width - 0.012 },
    deckY: FLOOR,
    stepY,
    lid: { r: lid, z: 0.04 },
    outlet: { fromBack: 0, z: -Math.min(half - 0.06, 0.17) },
  })
  tank.outlet = [rear + gap, stepY + 0.05, tank.outlet[2]] // low on the back wall
  tank.lowOutlet = true

  // The pump section, at the right front corner of the tray
  const top = FLOOR + PUMP_BED.above
  const bed = { ...PUMP_BED, rear: front, front: front + PUMP_BED.length, top, z: half - PUMP_BED.width / 2 }
  const bolts = { x: front + 0.168, z: bed.z }
  const at = fromRobot([bolts.x, top, bolts.z])
  // Shift from where the CAD has it, and the way of its hoses past the tank: z beside it, x where they leave it
  const pump = {
    shift: [at[0] - PUMP_BOLTS.x, at[1] - PUMP_BOLTS.y, at[2] - PUMP_BOLTS.z],
    side: -(half + 0.04),
    back: fromRobot([rear, 0, 0])[0],
  }

  // Suction hose from the tank down to the filter, in the sprayer's frame
  const [x, y, z] = fromRobot(tank.outlet)
  const [fx, fy, fz] = PORTS.filterIn
  const feed = [
    [x, y, z], [x - 0.04, y, z], [x - 0.08, y - 0.035, z - 0.01], [x - 0.095, (y + fy) / 2, (z + fz) / 2 - 0.01],
    [fx + 0.078, fy + 0.032, fz - 0.01], [fx + 0.05, fy + 0.003, fz - 0.003], [fx, fy, fz],
  ]
  return { litres, rear, front, half, floor: FLOOR, corner, rail, tube, tank, bed, bolts, pump, feed }
}

const cache = new Map()
/** Everything that depends on the tank: carrier, tank, place of the pump unit, hoses. */
export function r5Carrier(litres = DEFAULT_LITRES) {
  if (!cache.has(litres)) cache.set(litres, build(litres))
  return cache.get(litres)
}
