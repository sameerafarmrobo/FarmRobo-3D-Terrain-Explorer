// Ground a mower has covered since the field was last reset, counted in 5 cm squares so that
// going over the same place twice adds nothing.

const CELL = 0.05
const covered = new Set()

/** Marks a strip across the travel direction, centred on (x, z). */
export function coverStrip(x, z, dirX, dirZ, halfWidth, halfLength) {
  const reach = Math.hypot(halfWidth, halfLength)
  for (let i = Math.floor((x - reach) / CELL); i <= (x + reach) / CELL; i++) {
    for (let k = Math.floor((z - reach) / CELL); k <= (z + reach) / CELL; k++) {
      const dx = (i + 0.5) * CELL - x
      const dz = (k + 0.5) * CELL - z
      if (Math.abs(dx * dirX + dz * dirZ) <= halfLength && Math.abs(dz * dirX - dx * dirZ) <= halfWidth) covered.add(i * 100003 + k)
    }
  }
}

export const coveredArea = () => covered.size * CELL * CELL // m²
export const clearCovered = () => covered.clear()
