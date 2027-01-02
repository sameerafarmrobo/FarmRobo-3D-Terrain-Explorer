import { R5 } from '../../explorer/model/r5Parts.js'
import { pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import { PUMP_BOLTS } from '../htpSprayer.js'
import Parts from '../Parts.jsx'

const SIDES = [-1, 1]
const STEEL = '#55524f'
const BEAM_Z = 0.125
const { hood, deck, bay } = R5
const lidAt = (x) => hood.rearTop + ((x - hood.rear) * (hood.frontTop - hood.rearTop)) / (hood.front - hood.rear)

/** Tray with folded edges and a rail of square tube, raised at the corners; one corner is closed by plates. */
function tray(p, { rear, front, half, floor, rail, corner, tube }) {
  const length = front - rear
  const middle = (front + rear) / 2
  const inset = tube / 2
  const size = [tube, tube]
  p.box([length, 0.004, 2 * half], [middle, floor - 0.002, 0], STEEL)
  /** One side; at(along, up) -> point, reach: half its length. `shut`: end that is the closed corner. */
  const side = (at, reach, edge, slot, shut) => {
    p.box(edge.size, edge.at, STEEL)
    for (const a of [-0.4, -0.3, 0.3, 0.4]) p.box(slot, at(a * reach, 0.015), C.black)
    const inner = reach * 0.56
    p.beam(at(-inner, rail), at(inner, rail), size, STEEL)
    for (const end of SIDES) {
      if (end === shut) {
        p.beam(at(end * inner, rail), at(end * (reach - inset), rail), size, STEEL)
        continue
      }
      p.beam(at(end * inner, 0.004), at(end * (inner + tube * 1.6), corner), size, STEEL)
      p.beam(at(end * (inner + tube * 1.3), corner), at(end * (reach - inset), corner), size, STEEL)
    }
  }
  for (const s of SIDES) {
    const z = s * (half - inset)
    side((a, up) => [middle + a, floor + up, z], length / 2, { size: [length, 0.034, 0.004], at: [middle, floor + 0.015, s * (half - 0.002)] }, [0.014, 0.009, tube + 0.002], s < 0 ? 1 : 0)
    const x = middle + s * (length / 2 - inset)
    side((a, up) => [x, floor + up, a], half, { size: [0.004, 0.034, 2 * half], at: [middle + s * (length / 2 - 0.002), floor + 0.015, 0] }, [tube + 0.002, 0.009, 0.014], s > 0 ? -1 : 0)
    for (const k of SIDES) p.beam([x, floor, k * (half - inset)], [x, floor + corner + inset, k * (half - inset)], size, STEEL)
  }
  const plate = Math.min(0.16, half * 0.45)
  p.box([0.004, corner, plate], [front - 0.001, floor + corner / 2, -half + plate / 2], STEEL)
  p.box([0.006, 0.016, plate * 0.55], [front - 0.001, floor + corner * 0.55, -half + plate / 2], C.black)
  p.box([plate, corner, 0.004], [front - plate / 2, floor + corner / 2, -half + 0.001], STEEL)
}

/** The smaller section: a folded box with pairs of slots, through which the pump unit is bolted. */
function pumpBed(p, { bed, bolts, tube }) {
  const { length, width, depth, top, z } = bed
  const x = (bed.front + bed.rear) / 2
  p.box([length, 0.005, width], [x, top - 0.0025, z], STEEL)
  for (const s of SIDES) p.box([length, depth, 0.005], [x, top - depth / 2, z + s * (width / 2 - 0.0025)], STEEL)
  p.box([0.005, depth, width], [bed.rear - 0.0025, top - depth / 2, z], STEEL)
  p.box([0.03, 0.02, width - 0.01], [x, top - depth + 0.01, z], STEEL)
  for (const a of SIDES) {
    for (const b of SIDES) {
      for (const d of [0, a * 0.024]) p.box([0.009, 0.0015, 0.042], [bolts.x + a * PUMP_BOLTS.along + d, top + 0.0002, bolts.z + b * PUMP_BOLTS.across], C.black)
      p.cyl(0.009, 0.007, [bolts.x + a * PUMP_BOLTS.along, top - 0.0085, bolts.z + b * PUMP_BOLTS.across], 'y', C.steel, { finish: 'metal', seg: 6 })
    }
  }
  // Gusset to the tray
  for (const s of SIDES) p.plate([[bed.rear, top - depth], [bed.rear - 0.07, top - 0.034], [bed.rear, top - 0.034]], 0.005, z + s * (width / 2 - 0.004), STEEL)
  return tube
}

/** Beams on the hood and the rear cover, cross members under the tray, and struts to the deck and the front where the tray reaches past them. */
function supports(p, { rear, front, half, floor, tube, bed }) {
  const section = Math.max(0.02, tube)
  const y = floor - 0.004 - section / 2
  const end = bed.front - 0.04
  for (const s of SIDES) {
    p.box([end - rear, section, section], [(end + rear) / 2, y, s * BEAM_Z], STEEL)
    for (const x of [bay.rear + 0.09, bay.rear + 0.25, hood.rear + 0.03, 0.1, hood.front - 0.05]) {
      if (x > end) continue
      const low = (x < hood.rear ? bay.top : lidAt(x)) - 0.004
      p.box([0.05, y - low, 0.034], [x, (y + low) / 2, s * BEAM_Z], STEEL)
    }
    if (end > hood.front + 0.05) p.beam([hood.front + 0.008, 0.335, s * BEAM_Z], [Math.min(end - 0.03, hood.front + 0.24), y, s * BEAM_Z], [section, section], STEEL)
    if (half > deck.z + 0.05) {
      for (const x of [-0.12, Math.min(0.31, front - 0.06)]) p.beam([x, 0.366, s * 0.27], [x, y, s * (half - 0.06)], [section, section], STEEL)
    }
  }
  const count = Math.max(3, Math.round((front - rear) / 0.2) + 1)
  for (let i = 0; i < count; i++) {
    const x = rear + 0.015 + ((front - rear - 0.03) * i) / (count - 1)
    for (const s of SIDES) p.box([section, section, half - BEAM_Z - 0.008], [x, y, s * (half + BEAM_Z) / 2], STEEL)
    p.box([section, section * 0.9, 2 * BEAM_Z], [x, y + section * 0.05, 0], STEEL)
  }
  // Under the pump section
  const z = bed.z
  if (z > BEAM_Z) p.box([section, section, z + BEAM_Z], [end - section / 2, y - 0.012, (z - BEAM_Z) / 2], STEEL)
}

/** Clips on the left rail that hold the hoses of the pump. */
function hoseClips(p, { rear, front, half, floor, rail }) {
  for (const f of [0.14, 0.5, 0.86]) {
    const x = rear + (front - rear) * f
    p.box([0.022, 0.19, 0.003], [x, 0.615, -half - 0.025], C.steel, { finish: 'metal' })
    p.box([0.022, 0.014, 0.028], [x, floor + rail, -half - 0.012], STEEL)
    for (const y of [0.548, 0.645, 0.69]) p.box([0.018, 0.007, 0.032], [x, y - (y < 0.6 ? 0.018 : 0.013), -half - 0.04], C.black)
  }
}

/** Two straps over the tank, tightened at the rails. */
function straps(p, { tank, floor, rail, half, rear, front }) {
  const wide = 0.03
  for (const f of [0.28, 0.72]) {
    const x = rear + (front - rear) * f
    const z = tank.body / 2 + 0.002
    p.box([wide, 0.003, 2 * z], [x, tank.top + 0.0015, 0], C.dark)
    for (const s of SIDES) {
      p.box([wide, tank.top - tank.stepY, 0.003], [x, (tank.top + tank.stepY) / 2, s * z], C.dark)
      p.beam([x, tank.stepY, s * z], [x, floor + rail, s * (half - 0.002)], [wide, 0.003], C.dark)
      p.box([wide + 0.012, 0.03, 0.01], [x, tank.stepY + 0.035, s * (z + 0.005)], C.steel, { finish: 'metal' })
    }
  }
}

const built = new Map()
function partsOf(carrier) {
  if (!built.has(carrier.litres)) {
    const p = pieces()
    tray(p, carrier)
    pumpBed(p, carrier)
    supports(p, carrier)
    straps(p, carrier)
    hoseClips(p, carrier)
    built.set(carrier.litres, p.build())
  }
  return built.get(carrier.litres)
}

/** Drawn in the robot frame. `carrier`: from r5Carrier(). */
export default function R5Carrier({ carrier }) {
  return <Parts of={partsOf(carrier)} />
}
