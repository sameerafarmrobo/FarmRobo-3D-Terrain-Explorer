// R1V2 display geometry (metres). Forward is +X, up is +Y, the robot's right is +Z.
// Proportions were measured from FarmRobo field photos and scaled to the published
// 5 ft x 2.2 ft x 4 ft envelope. This is a visual representation, not CAD.

export const R1 = {
  wheelRadius: 0.21,
  wheelWidth: 0.15,
  wheelX: 0.3,
  wheelZ: 0.255,
  colors: {
    body: '#555a64',
    dark: '#2b2e33',
    black: '#1d2024',
    orange: '#f2521b',
    metal: '#b4bac1',
    tyre: '#2a2a2b',
    rim: '#4a4f56',
    rimBlack: '#24272a',
    panel: '#3e434b',
    reflector: '#e8321c',
    amber: '#e8952f',
    logo: '#d3c7ab',
    white: '#f1f0ea',
  },
}

/** Wheel ids double as scene-graph node names; the simulation relies on this order. */
export const WHEELS = [
  { id: 'frontLeft', x: R1.wheelX, side: -1 },
  { id: 'frontRight', x: R1.wheelX, side: 1 },
  { id: 'rearLeft', x: -R1.wheelX, side: -1 },
  { id: 'rearRight', x: -R1.wheelX, side: 1 },
]

/** Coil-over at each wheel: fixed to the frame at the top, moves with the wheel at the bottom. */
export const STRUT = { topY: 0.59, length: 0.26 }

/**
 * Rear hitch: two tool pins 170 mm apart and, above them, the mast that holds the front eye of a
 * tool's lift actuator. Measured from a side photo of the robot with its rotavator, scaled by the pin
 * spacing in the CAD (within about 2 cm). `holes` are measured from the lower pin; the first and the
 * last are where the seeder and the mower have their actuator eyes in the CAD.
 * PLACEHOLDER: pin height; the photos and the CAD files point to 0.23 to 0.36 m.
 */
export const HITCH = { x: -0.777, lowPin: 0.3, spacing: 0.17, holes: [[0.0157, 0.4001], [0.055, 0.335], [0.0714, 0.2791]], shaftY: 0.094 }

/** Where the marker of each component sits. With several points, the one nearest the camera is used. */
export const PART_ANCHORS = {
  sensors: [[-0.03, 1.248, 0]],
  camera: [[0.03, 1.13, 0], [-0.13, 1.08, 0]],
  gps: [[-0.04, 1.215, 0.255], [-0.04, 1.215, -0.255]],
  power: [[-0.23, 0.5, 0.25], [-0.23, 0.5, -0.25]],
  battery: [[-0.075, 0.24, 0.1], [-0.075, 0.24, -0.1]],
  motor: [[0, 0.33, 0.31], [0, 0.33, -0.31]],
  wheels: [[0.3, 0.21, 0.34], [0.3, 0.21, -0.34], [-0.3, 0.21, 0.34], [-0.3, 0.21, -0.34]],
  suspension: [[-0.45, 0.47, 0.15], [-0.45, 0.47, -0.15], [0.45, 0.47, 0.15], [0.45, 0.47, -0.15]],
  hydraulic: [[-0.49, 0.715, 0]],
}

/** Volume the camera keeps in frame (robot and dimension lines). */
export const FRAME_BOUNDS = { min: [-0.9, 0, -0.46], max: [0.96, 1.34, 0.46] }

/**
 * Dimension lines; end points match the published envelope.
 * nearSide: drawn on whichever side faces the camera.
 * show: camera direction (unit vector from the robot) from which the line is readable.
 */
export const DIMENSIONS = [
  { id: 'length', from: [-0.768, 0, 0.44], to: [0.752, 0, 0.44], label: '1.52 m', nearSide: true },
  { id: 'width', from: [0.84, 0, -0.335], to: [0.84, 0, 0.335], label: '0.67 m', show: (d) => d.x > -0.3 },
  { id: 'height', from: [0.93, 0, -0.42], to: [0.93, 1.22, -0.42], label: '1.22 m' },
  { id: 'clearance', from: [0, 0, 0], to: [0, 0.17, 0], label: '170 mm', show: (d) => d.x > -0.5 && d.y < 0.25 },
]
