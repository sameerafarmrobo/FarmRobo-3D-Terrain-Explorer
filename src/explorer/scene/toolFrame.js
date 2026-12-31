import * as THREE from 'three'

const GAP = 0.1 // m between the tool and its dimension lines

const LABEL = 0.1 // m of extra room for the labels at the edge of the view

const fromFront = (d) => d.x > -0.3
const fromRear = (d) => d.x <= -0.3

const exact = (metres) => `${(metres * 1000).toFixed(1)} mm`
const rough = (metres) => `≈ ${Math.round(metres * 100) * 10} mm`

/** From the box of a tool's parts (`estimated`: not from CAD): its size, its dimension lines (as in model/parts.js) and the volume to keep in view. */
export function toolFrame({ min, max }, estimated = false) {
  const mm = estimated ? rough : exact
  const size = { length: mm(max.x - min.x), width: mm(max.z - min.z), height: mm(max.y - min.y) }
  const z = max.z + GAP
  // Width and height stand at the end that faces the camera, so the tool never hides them
  const end = (id, x, out, side, show) => [
    { id: `width-${id}`, from: [x, 0, min.z], to: [x, 0, max.z], label: size.width, show },
    { id: `height-${id}`, from: [x + out, 0, side], to: [x + out, max.y, side], label: size.height, show },
  ]
  return {
    size,
    dimensions: [
      { id: 'length', from: [min.x, 0, z], to: [max.x, 0, z], label: size.length, nearSide: true },
      ...end('front', max.x + GAP, 0.05, min.z - GAP, fromFront),
      ...end('rear', min.x - GAP, -0.05, max.z + GAP, fromRear),
    ],
    bounds: new THREE.Box3(
      new THREE.Vector3(min.x - GAP - LABEL, 0, -z - LABEL),
      new THREE.Vector3(max.x + GAP + LABEL, max.y + 0.05, z + LABEL),
    ),
  }
}
