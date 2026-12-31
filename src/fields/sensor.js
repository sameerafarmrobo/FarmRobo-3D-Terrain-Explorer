// Simulated obstacle sensor looking ahead. PLACEHOLDER for the real one: its type, range and angle are not known,
// and the manual of the R5 lists obstacle detection for the Coir version only, not for the Agri version.

export const SENSOR = { range: 5, angle: (75 * Math.PI) / 180 }

/** Lowest height (m) that counts as an obstacle. Lower stones are driven over. PLACEHOLDER. */
export const OBSTACLE_HEIGHT = 0.08
export const isObstacle = (o) => o.height >= OBSTACLE_HEIGHT

/** Tall crops between the robot and an obstacle hide it. */
function hidden({ rows, crop, box }, x, z, o) {
  if (!crop || crop.height < 0.4) return false
  return rows.some((r) => {
    if (r > z === r > o.z) return false
    const cross = x + ((o.x - x) * (r - z)) / (o.z - z)
    return cross > box.minX && cross < box.maxX
  })
}

/** Adds obstacles that have come into view to `known` (a Map by id). Returns the new ones. */
export function scan(layout, { x, z, yaw }, known) {
  const found = []
  for (const o of layout.obstacles) {
    if (known.has(o.id) || !isObstacle(o)) continue
    const dx = o.x - x
    const dz = o.z - z
    if (Math.hypot(dx, dz) - o.r > SENSOR.range) continue
    const turn = Math.atan2(-dz, dx) - yaw
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > SENSOR.angle || hidden(layout, x, z, o)) continue
    known.set(o.id, o)
    found.push(o)
  }
  return found
}
