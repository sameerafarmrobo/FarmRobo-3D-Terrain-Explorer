import { valueNoise2D } from '../scene/terrain/noise.js'
import { depthInside } from './fieldSetup.js'

// Where the plants of the row crops stand. Shared by the picture and the stop in front of solid posts.

const cache = new WeakMap()

/** { x, z, size, turn, down } of every plant. down: driven over, until the next reset. */
export function plantsOf(layout) {
  if (cache.has(layout)) return cache.get(layout)
  const { crop, rows, box, work } = layout
  const list = []
  if (crop) {
    const n = Math.floor((box.maxX - box.minX) / crop.inRow)
    for (const row of rows) {
      for (let i = 0; i <= n; i++) {
        const x = (i - n / 2) * crop.inRow
        // At the edges only half of the plant may stand out of the planted area
        if (depthInside(work, x, row) < -0.05) continue
        const a = valueNoise2D(x * 3.1, row * 3.7, 41)
        const b = valueNoise2D(x * 5.3, row * 2.9, 42)
        const solid = crop.id === 'dragonFruit'
        list.push({ x: x + (solid ? 0 : a * 0.04), z: row, size: solid ? 1 : 0.92 + b * 0.08, turn: (a + b) * 9, down: false })
      }
    }
  }
  cache.set(layout, list)
  return list
}

const spans = new WeakMap()
/** Where each row has plants: { z, half: half its width, from, to }. */
export function rowSpans(layout) {
  if (!spans.has(layout)) {
    const half = (layout.crop?.width ?? 0) / 2
    const rows = layout.rows.map((z) => {
      const xs = plantsOf(layout).filter((p) => p.z === z).map((p) => p.x)
      return { z, half, from: Math.min(...xs) - half, to: Math.max(...xs) + half }
    }).filter((r) => r.to > r.from)
    spans.set(layout, { rows })
  }
  return spans.get(layout)
}

/** Dragon fruit grows on concrete posts, which stop a robot. */
export const postsOf = (layout) => (layout.crop?.id === 'dragonFruit' ? plantsOf(layout) : [])
