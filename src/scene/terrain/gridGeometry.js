import * as THREE from 'three'
import { TERRAIN_SIZE } from './heightField.js'

const HALF = TERRAIN_SIZE / 2

/**
 * Mesh of a height grid { heights, nx, nz, dx, dz } whose first corner is (minX, minZ).
 * colorAt(x, z, slope, out, height) writes the colour of a vertex. `skip`, optional: leaves a hole, { minX, maxX, minZ, maxZ }.
 */
export function gridGeometry({ heights, nx, nz, dx, dz }, minX, minZ, colorAt, skip) {
  const positions = new Float32Array(nx * nz * 3)
  const uvs = new Float32Array(nx * nz * 2)
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const k = ix + iz * nx
      const x = minX + ix * dx
      const z = minZ + iz * dz
      positions[k * 3] = x
      positions[k * 3 + 1] = heights[k]
      positions[k * 3 + 2] = z
      uvs[k * 2] = (x + HALF) / TERRAIN_SIZE // same UV mapping as the base plane
      uvs[k * 2 + 1] = 1 - (z + HALF) / TERRAIN_SIZE
    }
  }
  // Same triangle split as the physics sampler: (a, b, d) and (b, c, d), counter-clockwise from above.
  const index = new Uint32Array((nx - 1) * (nz - 1) * 6)
  const eps = 1e-4
  let t = 0
  for (let iz = 0; iz < nz - 1; iz++) {
    const z = minZ + iz * dz
    for (let ix = 0; ix < nx - 1; ix++) {
      const x = minX + ix * dx
      if (skip && x >= skip.minX - eps && x + dx <= skip.maxX + eps && z >= skip.minZ - eps && z + dz <= skip.maxZ + eps) continue
      const a = ix + iz * nx
      const d = a + 1
      const b = a + nx
      const c = b + 1
      index[t++] = a; index[t++] = b; index[t++] = d
      index[t++] = b; index[t++] = c; index[t++] = d
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(new THREE.BufferAttribute(index.subarray(0, t), 1))
  geometry.computeVertexNormals()

  const nrm = geometry.attributes.normal
  const colors = new Float32Array(nx * nz * 3)
  const col = new THREE.Color()
  for (let k = 0; k < nx * nz; k++) {
    colorAt(positions[k * 3], positions[k * 3 + 2], 1 - nrm.getY(k), col, heights[k])
    colors[k * 3] = col.r
    colors[k * 3 + 1] = col.g
    colors[k * 3 + 2] = col.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeBoundingSphere()
  return geometry
}
