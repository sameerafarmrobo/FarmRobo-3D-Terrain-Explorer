import { depthInside } from './fieldSetup.js'

// Way from one pass to the next: shortest path on a 25 cm grid inside the field, round known obstacles and crop
// rows (A*), then straightened.

const STEP = 0.25
/** Least distance (m) the middle of the robot keeps from the boundary. */
export const EDGE = 0.45

function blockedAt({ boundary, work, rows, crop }, obstacles, { half, space, edge, past }, x, z) {
  if (depthInside(boundary, x, z) < edge) return true
  if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + space)) return true
  // The way out of a row stays straight until the tool behind the robot has left it too
  if (!crop || depthInside(work, x, z) < -past) return false
  return rows.some((r) => Math.abs(z - r) < crop.width / 2 + half + 0.02)
}

/**
 * Points from `from` to `to` (without `from`), or null. room, in metres for the middle of the robot:
 * space from obstacles, edge from the boundary, past the planted area before it may leave the row; half: of the machine.
 */
export function findRoute(layout, obstacles, room, from, to) {
  const { outerBox: b } = layout
  const nx = Math.ceil((b.maxX - b.minX) / STEP) + 1
  const nz = Math.ceil((b.maxZ - b.minZ) / STEP) + 1
  const at = (i, k) => [b.minX + i * STEP, b.minZ + k * STEP]
  const state = new Int8Array(nx * nz) // 0 unknown, 1 free, 2 blocked
  const free = (i, k) => {
    if (i < 0 || k < 0 || i >= nx || k >= nz) return false
    const c = k * nx + i
    state[c] ||= blockedAt(layout, obstacles, room, ...at(i, k)) ? 2 : 1
    return state[c] === 1
  }
  const nearest = ({ x, z }) => {
    const ci = Math.round((x - b.minX) / STEP)
    const ck = Math.round((z - b.minZ) / STEP)
    let best = null
    for (let r = 0; r <= 8 && !best; r++) {
      for (let i = ci - r; i <= ci + r; i++) {
        for (let k = ck - r; k <= ck + r; k++) {
          if (Math.max(Math.abs(i - ci), Math.abs(k - ck)) !== r || !free(i, k)) continue
          const d = Math.hypot(i - ci, k - ck)
          if (!best || d < best.d) best = { i, k, d }
        }
      }
    }
    return best
  }
  const clear = (p, q) => {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.1)
    for (let s = 1; s < n; s++) if (blockedAt(layout, obstacles, room, p.x + ((q.x - p.x) * s) / n, p.z + ((q.z - p.z) * s) / n)) return false
    return true
  }
  if (clear(from, to)) return [to]
  const a = nearest(from)
  const g = nearest(to)
  if (!a || !g) return null

  const cost = new Float32Array(nx * nz).fill(Infinity)
  const parent = new Int32Array(nx * nz).fill(-1)
  const goal = g.k * nx + g.i
  const guess = (c) => Math.hypot((c % nx) - g.i, Math.floor(c / nx) - g.k)
  const heap = [] // [priority, cell]
  const push = (item) => {
    let n = heap.push(item) - 1
    while (n > 0) {
      const p = (n - 1) >> 1
      if (heap[p][0] <= heap[n][0]) break
      ;[heap[p], heap[n]] = [heap[n], heap[p]]
      n = p
    }
  }
  const pop = () => {
    const top = heap[0]
    const end = heap.pop()
    if (heap.length) {
      heap[0] = end
      for (let n = 0; ;) {
        let m = n
        for (const c of [2 * n + 1, 2 * n + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c
        if (m === n) break
        ;[heap[m], heap[n]] = [heap[n], heap[m]]
        n = m
      }
    }
    return top
  }
  const start = a.k * nx + a.i
  cost[start] = 0
  push([guess(start), start])
  while (heap.length) {
    const [priority, c] = pop()
    if (c === goal) break
    if (priority > cost[c] + guess(c) + 1e-3) continue
    const i = c % nx
    const k = Math.floor(c / nx)
    for (let di = -1; di <= 1; di++) {
      for (let dk = -1; dk <= 1; dk++) {
        if ((!di && !dk) || !free(i + di, k + dk) || (di && dk && !(free(i + di, k) && free(i, k + dk)))) continue
        const n = (k + dk) * nx + i + di
        const total = cost[c] + Math.hypot(di, dk)
        if (total >= cost[n]) continue
        cost[n] = total
        parent[n] = c
        push([total + guess(n), n])
      }
    }
  }
  if (cost[goal] === Infinity) return null
  const cells = [to]
  for (let c = goal; c !== -1; c = parent[c]) {
    const [x, z] = at(c % nx, Math.floor(c / nx))
    cells.unshift({ x, z })
  }
  // Straighten: from each point go on to the farthest one in sight
  const points = [from, ...cells]
  const route = []
  for (let n = 0; n < points.length - 1;) {
    let far = n + 1
    for (let m = points.length - 1; m > n + 1; m--) {
      if (clear(points[n], points[m])) {
        far = m
        break
      }
    }
    route.push(points[far])
    n = far
  }
  return route
}
