import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// The CAD file holds the pump unit (red housing, pump, pressure vessel), its bolts and the bracket on the mast in one
// mesh with the frame. Here that mesh is taken apart, unchanged, so that the unit can stand somewhere else.

const inside = (box, [x0, x1], [y0, y1], [z0, z1]) =>
  box.min.x > x0 && box.max.x < x1 && box.min.y > y0 && box.max.y < y1 && box.min.z > z0 && box.max.z < z1

/** Which part a connected piece belongs to, by where it is (sprayer frame, m). */
function kindOf(box) {
  if (inside(box, [-0.085, 0.225], [0.605, 0.88], [-0.26, 0.07]) && box.max.x > 0.15) return 'pump'
  if (inside(box, [0, 0.145], [0.595, 0.63], [-0.085, 0.045])) return 'pump' // its four bolts
  if (inside(box, [-0.112, 0.165], [0.435, 0.615], [-0.168, 0.168]) && box.max.x > 0.07) return 'bracket'
  return 'frame'
}

let cache = null
/** { frame, pump } geometries of the mesh, in its own coordinates. The bracket on the mast is left out. */
export function takeApart(mesh) {
  if (cache?.from === mesh.geometry) return cache
  const { geometry } = mesh
  const positions = geometry.getAttribute('position')
  const corner = new THREE.Vector3()
  const points = new Float32Array(positions.count * 3)
  for (let i = 0; i < positions.count; i++) corner.fromBufferAttribute(positions, i).toArray(points, i * 3)
  const bare = new THREE.BufferGeometry()
  bare.setAttribute('position', new THREE.BufferAttribute(points, 3))
  bare.setIndex(geometry.index.clone())
  bare.computeBoundingBox()
  const merged = mergeVertices(bare, bare.boundingBox.getSize(corner).length() * 1e-5)

  // Connected pieces
  const index = merged.index.array
  const parent = Int32Array.from({ length: merged.getAttribute('position').count }, (_, i) => i)
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]]
    return a
  }
  for (let t = 0; t < index.length; t += 3) {
    parent[find(index[t + 1])] = find(index[t])
    parent[find(index[t + 2])] = find(index[t])
  }
  // mesh -> sprayer frame, whatever the sprayer is mounted on
  const toModel = new THREE.Matrix4()
  for (let o = mesh; o.parent && o.name !== 'body'; o = o.parent) {
    o.updateMatrix()
    toModel.premultiply(o.matrix)
  }
  const boxes = new Map()
  const p = merged.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const root = find(i)
    if (!boxes.has(root)) boxes.set(root, new THREE.Box3())
    boxes.get(root).expandByPoint(corner.fromBufferAttribute(p, i).applyMatrix4(toModel))
  }
  const kinds = new Map([...boxes].map(([root, box]) => [root, kindOf(box)]))
  const lists = { frame: [], pump: [], bracket: [] }
  const source = geometry.index.array
  for (let t = 0; t < source.length; t += 3) lists[kinds.get(find(index[t]))].push(source[t], source[t + 1], source[t + 2])
  const part = (list) => {
    const g = new THREE.BufferGeometry()
    for (const [name, attribute] of Object.entries(geometry.attributes)) g.setAttribute(name, attribute)
    g.setIndex(list)
    return g
  }
  bare.dispose()
  cache = { from: geometry, frame: part(lists.frame), pump: part(lists.pump) }
  return cache
}
