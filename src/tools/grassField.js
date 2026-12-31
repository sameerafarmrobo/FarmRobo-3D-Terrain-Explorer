// Lets tools cut or bury the grass drawn by instanced meshes (scene/Vegetation.jsx and
// StubbleStrip.jsx). Only the touched instances are sent to the GPU again.

const CELL = 0.5
const key = (ix, iz) => ix * 100003 + iz
const layers = new Set()

/**
 * plants: [{ x, y, z, h }] in instance order. `spread`: how much plants narrow when shortened
 * (1 = as much as they lose height). Returns a function that unregisters the layer.
 */
export function registerGrass(mesh, plants, spread = 0) {
  const cells = new Map()
  plants.forEach(({ x, z }, i) => {
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL))
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(i)
  })
  const layer = { mesh, plants, cells, spread, cut: new Map() } // cut: instance -> height factor
  layers.add(layer)
  return () => layers.delete(layer)
}

function scaleHeight({ mesh, spread }, i, factor) {
  const a = mesh.instanceMatrix.array
  const sideways = factor ** spread
  for (let k = 0; k < 11; k++) a[i * 16 + k] *= k >= 4 && k < 7 ? factor : sideways // columns X, Y, Z
  mesh.instanceMatrix.addUpdateRange(i * 16, 16)
  mesh.instanceMatrix.needsUpdate = true
}

/**
 * Shortens the grass in a strip across the travel direction to `height` metres (0 = buried).
 * Returns the plants that were cut.
 */
export function cutGrass(x, z, dirX, dirZ, halfWidth, halfLength, height) {
  const result = []
  const reach = Math.hypot(halfWidth, halfLength)
  for (const layer of layers) {
    for (let ix = Math.floor((x - reach) / CELL); ix <= Math.floor((x + reach) / CELL); ix++) {
      for (let iz = Math.floor((z - reach) / CELL); iz <= Math.floor((z + reach) / CELL); iz++) {
        for (const i of layer.cells.get(key(ix, iz)) ?? []) {
          const p = layer.plants[i]
          const along = (p.x - x) * dirX + (p.z - z) * dirZ
          const across = (p.z - z) * dirX - (p.x - x) * dirZ
          if (Math.abs(along) > halfLength || Math.abs(across) > halfWidth) continue
          const now = layer.cut.get(i) ?? 1
          const goal = Math.max(height / p.h, 0.001) // never 0, so that it can be undone
          if (goal >= now) continue
          scaleHeight(layer, i, goal / now)
          layer.cut.set(i, goal)
          result.push(p)
        }
      }
    }
  }
  return result
}

/** Share (0..1) of the plants of a mesh, by its name, that have been cut. */
export function cutShare(name) {
  for (const { mesh, plants, cut } of layers) if (mesh.name === name) return cut.size / plants.length
  return 0
}

export function regrowGrass() {
  for (const layer of layers) {
    for (const [i, factor] of layer.cut) scaleHeight(layer, i, 1 / factor)
    layer.cut.clear()
  }
}
