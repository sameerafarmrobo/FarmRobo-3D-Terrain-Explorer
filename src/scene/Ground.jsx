import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { getTerrainMeshHeight, TERRAIN_SEGMENTS, TERRAIN_SIZE } from './terrain/heightField.js'
import { DETAIL_PATCH, getPatchGrid, hasDetail } from './terrain/terrainDetail.js'
import { groundColor, GROUND_MATERIAL } from './terrain/terrainPalette.js'
import { createSoilDetailTexture } from './terrain/soilTexture.js'

const HALF = TERRAIN_SIZE / 2
const CELL = TERRAIN_SIZE / TERRAIN_SEGMENTS

// ------------------------------------------------------------ base terrain

/** Base terrain heights (shared by all terrain types) plus two index buffers: full and with a hole for the detail patch. */
function buildBaseGeometry() {
  const geometry = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS)
  geometry.rotateX(-Math.PI / 2)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, getTerrainMeshHeight(pos.getX(i), pos.getZ(i))) // same grid the physics samples
  }
  geometry.computeVertexNormals()

  // PlaneGeometry writes 6 indices per cell, row by row (row iy covers z from iy*CELL − HALF).
  const full = geometry.index.array
  const holed = []
  const eps = 1e-4
  for (let iy = 0; iy < TERRAIN_SEGMENTS; iy++) {
    const z0 = iy * CELL - HALF
    for (let ix = 0; ix < TERRAIN_SEGMENTS; ix++) {
      const x0 = ix * CELL - HALF
      const inside =
        x0 >= DETAIL_PATCH.minX - eps && x0 + CELL <= DETAIL_PATCH.maxX + eps &&
        z0 >= DETAIL_PATCH.minZ - eps && z0 + CELL <= DETAIL_PATCH.maxZ + eps
      if (inside) continue
      const k = (iy * TERRAIN_SEGMENTS + ix) * 6
      for (let j = 0; j < 6; j++) holed.push(full[k + j])
    }
  }
  const fullIndex = new THREE.BufferAttribute(full, 1)
  const holedIndex = new THREE.BufferAttribute(new Uint32Array(holed), 1)
  return { geometry, fullIndex, holedIndex }
}

const colorCache = new Map()
/** Vertex colours of the base terrain for a terrain type (cached per type). */
function baseColors(terrainId, geometry) {
  if (colorCache.has(terrainId)) return colorCache.get(terrainId)
  const pos = geometry.attributes.position
  const nrm = geometry.attributes.normal
  const colors = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    groundColor(terrainId, pos.getX(i), pos.getZ(i), 1 - nrm.getY(i), c)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  colorCache.set(terrainId, colors)
  return colors
}

const terrainGeometryCache = new Map()
/**
 * Base terrain geometry for one terrain type: shares positions/normals/UVs with
 * the base mesh, with its own colours and index (hole for the detail patch).
 * Cached per type, so switching back and forth is instant.
 */
function terrainGeometry(base, terrainId) {
  if (terrainGeometryCache.has(terrainId)) return terrainGeometryCache.get(terrainId)
  const src = base.geometry
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', src.attributes.position)
  g.setAttribute('normal', src.attributes.normal)
  g.setAttribute('uv', src.attributes.uv)
  g.setAttribute('color', new THREE.BufferAttribute(baseColors(terrainId, src), 3))
  g.setIndex(hasDetail(terrainId) ? base.holedIndex : base.fullIndex)
  src.computeBoundingSphere()
  g.boundingSphere = src.boundingSphere
  terrainGeometryCache.set(terrainId, g)
  return g
}

let baseCache = null
const getBase = () => (baseCache ??= buildBaseGeometry())

// ------------------------------------------------------------ detail patch

/** High-resolution ground along the test path, built from the shared patch grid. */
function buildPatchGeometry(terrainId) {
  const grid = getPatchGrid(terrainId)
  const { nx, nz, dx, dz, heights } = grid
  const positions = new Float32Array(nx * nz * 3)
  const uvs = new Float32Array(nx * nz * 2)
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const k = ix + iz * nx
      const x = DETAIL_PATCH.minX + ix * dx
      const z = DETAIL_PATCH.minZ + iz * dz
      positions[k * 3] = x
      positions[k * 3 + 1] = heights[k]
      positions[k * 3 + 2] = z
      uvs[k * 2] = (x + HALF) / TERRAIN_SIZE // same UV mapping as the base plane
      uvs[k * 2 + 1] = 1 - (z + HALF) / TERRAIN_SIZE
    }
  }
  // Same triangle split as the physics sampler: (a, b, d) and (b, c, d), counter-clockwise from above.
  const index = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let t = 0
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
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
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  geometry.computeVertexNormals()

  const nrm = geometry.attributes.normal
  const colors = new Float32Array(nx * nz * 3)
  const col = new THREE.Color()
  for (let k = 0; k < nx * nz; k++) {
    const x = positions[k * 3]
    const z = positions[k * 3 + 2]
    groundColor(terrainId, x, z, 1 - nrm.getY(k), col, heights[k] - getTerrainMeshHeight(x, z))
    colors[k * 3] = col.r
    colors[k * 3 + 1] = col.g
    colors[k * 3 + 2] = col.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeBoundingSphere()
  return geometry
}

// ------------------------------------------------------------ component

export default function Ground({ terrain = 'rock' }) {
  // Base terrain (shared heights) with this terrain's colours; cached per type, not disposed.
  const baseGeometry = useMemo(() => terrainGeometry(getBase(), terrain), [terrain])
  const withPatch = hasDetail(terrain)

  const patch = useMemo(() => (withPatch ? buildPatchGeometry(terrain) : null), [terrain, withPatch])

  const material = useMemo(() => {
    const m = GROUND_MATERIAL[terrain] ?? GROUND_MATERIAL.rock
    const map = createSoilDetailTexture(terrain)
    map.repeat.set(TERRAIN_SIZE / m.repeat, TERRAIN_SIZE / m.repeat)
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      map,
      roughness: m.roughness,
      metalness: 0,
      envMapIntensity: m.envMapIntensity,
    })
  }, [terrain])

  useEffect(() => () => patch?.dispose(), [patch])
  useEffect(
    () => () => {
      material.map?.dispose()
      material.dispose()
    },
    [material],
  )

  return (
    <group name="ground">
      <mesh geometry={baseGeometry} material={material} receiveShadow />
      {patch && <mesh geometry={patch} material={material} receiveShadow />}
    </group>
  )
}
