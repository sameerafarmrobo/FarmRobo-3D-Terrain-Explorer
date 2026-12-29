import { createStore } from '../sim/simStore.js'

// The two trailers: measurements read from Static_trolley.stp and Hydraulic_trolley.stp, in metres,
// in the frame of the converted models: origin in the centre of the towing eye, +X forward, +Y up,
// +Z the right side.

export const COUPLER_URL = '/models/trailer-coupler.glb'
/** Centre of the coupler's vertical pin, from the lower hitch pin. The towing eye turns on it. */
export const COUPLER_PIN = [-0.085, 0.08, 0]

export const WHEEL = { radius: 0.2103, width: 0.05 }

/**
 *   axle   wheel axle behind (x) and below (y) the towing eye
 *   wheels z of the left and right wheel
 *   standUp  how far the stand is raised for driving: whole steps of its pin holes
 */
export const TRAILERS = {
  static: { label: 'Static', url: '/models/static-trolley.glb', axle: { x: -1.3404, y: -0.1031 }, wheels: [-0.517, 0.522], standUp: 0.18 },
  hydraulic: { label: 'Hydraulic', url: '/models/hydraulic-trolley.glb', axle: { x: -1.0601, y: -0.2265 }, wheels: [-0.4253, 0.4257], standUp: 0.25, tips: true },
}

/** Degrees. The cylinder in the CAD has room for about 43; its real stroke is not confirmed. */
export const TILT_MAX = 40

/** Settings chosen in the tool panel. */
export const trailer = createStore({ type: 'static', tilt: 0, gateOpen: false })

const BED_HINGE = [-1.4661, 0.0025]
const ROD_PIN = [-0.9742, 0.0645] // cylinder rod on the bed, bed level
const BARREL_PIN = [-0.4441, -0.1755] // cylinder barrel on the chassis
const REACH = Math.hypot(ROD_PIN[0] - BARREL_PIN[0], ROD_PIN[1] - BARREL_PIN[1])
const DRAWN = Math.atan2(ROD_PIN[1] - BARREL_PIN[1], ROD_PIN[0] - BARREL_PIN[0])

/** Cylinder position for a bed tilt (rad): turn of the barrel, and length / length as drawn. */
export function cylinderAt(tilt) {
  const c = Math.cos(tilt)
  const s = Math.sin(tilt)
  const x = ROD_PIN[0] - BED_HINGE[0]
  const y = ROD_PIN[1] - BED_HINGE[1]
  const dx = BED_HINGE[0] + x * c - y * s - BARREL_PIN[0]
  const dy = BED_HINGE[1] + x * s + y * c - BARREL_PIN[1]
  return { turn: Math.atan2(dy, dx) - DRAWN, stretch: Math.hypot(dx, dy) / REACH }
}
