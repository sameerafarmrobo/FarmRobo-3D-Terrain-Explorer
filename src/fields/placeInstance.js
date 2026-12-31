import * as THREE from 'three'

const o = new THREE.Object3D()

/** Sets copy i of an instanced mesh. h: scale upwards, w: sideways. */
export function placeInstance(mesh, i, { x, y, z, turn = 0, h = 1, w = 1 }) {
  o.position.set(x, y, z)
  o.rotation.y = turn
  o.scale.set(w, h, w)
  o.updateMatrix()
  mesh.setMatrixAt(i, o.matrix)
}
