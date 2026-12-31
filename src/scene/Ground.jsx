import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { getTerrainMeshHeight, TERRAIN_SEGMENTS, TERRAIN_SIZE } from './terrain/heightField.js'
import { DETAIL_PATCH, getPatchGrid, hasDetail } from './terrain/terrainDetail.js'
import { groundColor, GROUND_MATERIAL } from './terrain/terrainPalette.js'
import { gridGeometry } from './terrain/gridGeometry.js'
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
  return gridGeometry(grid, DETAIL_PATCH.minX, DETAIL_PATCH.minZ, (x, z, slope, out, height) => groundColor(terrainId, x, z, slope, out, height - getTerrainMeshHeight(x, z)))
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
