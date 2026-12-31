// FarmRobo R5 display geometry (metres). Forward is +X, up is +Y, the robot's right is +Z.
// Origin on the ground, midway along the tracks.
//
// There is no CAD of the R5. PUBLISHED values come from the FarmRobo R5 product page. Everything in `R5`
// is PROVISIONAL: read from photos and scaled to the published size, within about 3 cm. Replace with
// measurements when available.

export const R5_PUBLISHED = {
  length: 1.59, // with the stubble mower
  width: 0.73, // with the stubble mower
  height: 0.457,
  clearance: 0.1,
}

export const R5 = {
  track: {
    z: 0.245, // centre line of each track
    width: 0.17,
    rear: { x: -0.285, r: 0.14 }, // large drive wheel; r is at the tip of the lugs
    front: { x: 0.32, r: 0.105 }, // idler
    lug: 0.02, // height of the lugs
    belt: 0.016,
    lugs: 34, // per track
  },
  deck: { rear: -0.155, front: 0.385, z: 0.305, bottom: 0.3 },
  hood: { rear: -0.17, front: 0.395, z: 0.172, rearTop: 0.408, frontTop: R5_PUBLISHED.height },
  bay: { rear: -0.55, front: -0.165, z: 0.13, bottom: 0.13, top: 0.41 }, // cover with the perforated plate
  mount: { x: 0.525, z: 0.13, top: 0.285, bottom: 0.16 }, // orange brackets that carry the front tool
  colors: {
    body: '#353b45',
    dark: '#24282f',
    black: '#1b1d21',
    orange: '#e2380a',
    rubber: '#29292b',
    metal: '#b4bac1',
    grille: '#59616d',
    red: '#d4231d',
    white: '#ecebe6',
    blue: '#2b7fd0',
    cream: '#cfc39a',
  },
}

/** Where the marker of each component sits. With several points, the one nearest the camera is used. */
export const R5_ANCHORS = {
  hood: [[0.1, 0.44, 0]],
  tracks: [[-0.285, 0.14, 0.33], [-0.285, 0.14, -0.33]],
  frames: [[0.12, 0.11, 0.335], [0.12, 0.11, -0.335]],
  bay: [[-0.4, 0.415, 0], [-0.555, 0.28, 0]],
  estop: [[-0.095, 0.44, 0.25]],
  breaker: [[0.13, 0.41, 0.235]],
  socket: [[0.41, 0.335, 0.245]],
  mount: [[0.54, 0.25, 0.13], [0.54, 0.25, -0.13]],
}

/** Volume the camera keeps in frame (robot and dimension lines). */
export const R5_BOUNDS = { min: [-0.66, 0, -0.45], max: [0.72, 0.52, 0.45] }

/** Dimension lines, see DIMENSIONS in parts.js. `est.`: from photos, not a published figure. */
export const R5_DIMENSIONS = [
  { id: 'length', from: [R5.bay.rear, 0, 0.42], to: [0.555, 0, 0.42], label: '≈ 1.1 m est.', nearSide: true },
  { id: 'width', from: [0.62, 0, -0.33], to: [0.62, 0, 0.33], label: '≈ 0.66 m est.', show: (d) => d.x > -0.3 },
  { id: 'height', from: [0.68, 0, -0.4], to: [0.68, R5_PUBLISHED.height, -0.4], label: '457 mm' },
  { id: 'clearance', from: [0.44, 0, 0], to: [0.44, R5_PUBLISHED.clearance, 0], label: '100 mm', show: (d) => d.x > 0.4 && d.y < 0.25 },
]
