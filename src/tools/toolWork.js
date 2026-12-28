import * as THREE from 'three'
import { cutGrass } from './grassField.js'
import { puff, throwPiece } from './fieldWork.js'
import { MOUNT, NOZZLE, NOZZLES, nozzlePoint, sprayDirection, sprayerPose } from './htpSprayer.js'

// What each tool does to the field. Illustrative effects, not a soil or spray simulation.
//
// Per tool:
//   workX, halfWidth  where the worked strip is laid (tool frame, m) and half its width
//   soil              row colour and cross-section, see soilRow() in fieldWork.js
//   offGround         works without touching the soil, so also while lifted over a rock
//   grass             height (m) the tool leaves grass at; 0 buries it
//   everyRow(c)       called every ROW_STEP metres of forward work
//   everyFrame(c)     called every frame while working; c.dt seconds
// c = { at(x, y, z): tool frame -> world, dirX, dirZ: travel direction, speed, dt, soil }

const color = (hex) => new THREE.Color(hex)
const FRESH_SOIL = { rock: color('#4d3423'), sand: color('#a07b50'), mud: color('#2f2016'), grass: color('#49311f') }
const DUST = { rock: color('#a98d6c'), sand: color('#d9c197'), mud: color('#5b4633'), grass: color('#8d7758') }
const WET = Object.fromEntries(Object.entries(FRESH_SOIL).map(([id, c]) => [id, c.clone().multiplyScalar(0.45)]))
const MULCH = color('#a39a55')
const WATER = color('#eaf5fb')

export const soilColor = (terrain, kind = 'fresh') => (kind === 'wet' ? WET : kind === 'mulch' ? { [terrain]: MULCH } : FRESH_SOIL)[terrain]

const rnd = (a, b) => a + Math.random() * (b - a)
const edge = (u, soft = 0.12) => Math.min(1, (1 - Math.abs(u)) / soft)
/** Runs fn n times on average, also for fractions. */
const times = (n, fn) => {
  for (let k = n + Math.random(); k >= 1; k--) fn()
}

function clod(c, x, z, { back = 0.6, up = 1.2, size = [0.008, 0.026] }) {
  const p = c.at(x, 0.02, z)
  const v = rnd(0.2, 1) * back
  const s = rnd(...size)
  throwPiece('clods', {
    x: p.x, y: p.y, z: p.z,
    vx: -c.dirX * v + rnd(-0.25, 0.25),
    vy: rnd(0.3, 1) * up,
    vz: -c.dirZ * v + rnd(-0.25, 0.25),
    size: s, rest: s * 0.4 + 0.016, tone: rnd(0.7, 1.25), spin: rnd(3, 12),
  })
}

function dust(c, x, halfWidth, alpha) {
  const p = c.at(x, rnd(0.02, 0.1), rnd(-halfWidth, halfWidth))
  puff({ x: p.x, y: p.y, z: p.z, color: DUST[c.terrain], vx: rnd(-0.2, 0.2), vy: rnd(0.1, 0.4), vz: rnd(-0.2, 0.2), from: 0.08, to: rnd(0.35, 0.6), life: rnd(0.8, 1.6), alpha })
}
const dustiness = { rock: 0.16, sand: 0.22, mud: 0, grass: 0.09 }

// ---- Positions shared with the 3D models ----------------------------------------------

export const SEED_ROWS = [-0.3, -0.1, 0.1, 0.3]
export const TINES = [
  ...[-0.26, 0, 0.26].map((z) => ({ x: -0.3, z })),
  ...[-0.39, -0.13, 0.13, 0.39].map((z) => ({ x: -0.58, z })),
]

const nearest = (z, list) => Math.min(...list.map((v) => Math.abs(z - v)))

// ---- Tools ----------------------------------------------------------------------------

export const TOOL_WORK = {
  rotavator: {
    workX: -0.52,
    halfWidth: 0.46,
    cutX: -0.35,
    soil: { profile: (z, u) => [(0.022 + Math.random() * 0.026) * edge(u, 0.2), rnd(0.72, 1.2), edge(u)] },
    grass: 0,
    everyRow: (c) => times(1.6, () => clod(c, -0.62, rnd(-0.4, 0.4), { back: 0.2, up: 0.4, size: [0.012, 0.034] })),
    everyFrame: (c) => {
      times(75 * c.dt, () => clod(c, -0.6, rnd(-0.38, 0.38), { back: 1.5, up: 1.7 }))
      times(28 * c.dt, () => dust(c, -0.7, 0.4, dustiness[c.terrain]))
    },
  },

  seeder: {
    workX: -0.5,
    halfWidth: 0.42,
    soil: {
      profile: (z, u) => {
        const d = nearest(z, SEED_ROWS)
        if (d > 0.085) return [0, 1, 0]
        const ridge = Math.exp(-(((d - 0.045) / 0.018) ** 2))
        return [ridge * 0.03 + Math.random() * 0.004, 0.62 + ridge * 0.5 + rnd(-0.08, 0.08), Math.min(1, (0.085 - d) / 0.025) * edge(u)]
      },
    },
    everyRow: (c) => {
      for (const z of SEED_ROWS) {
        const p = c.at(-0.545, 0.13, z + rnd(-0.006, 0.006))
        const speed = rnd(0.7, 1) * c.speed
        throwPiece('seeds', { x: p.x, y: p.y, z: p.z, vx: c.dirX * speed, vy: -0.3, vz: c.dirZ * speed, size: rnd(0.0085, 0.0115), rest: 0.014, tone: rnd(0.85, 1.15), spin: 9 })
      }
    },
    everyFrame: (c) => times(14 * c.dt, () => clod(c, -0.42, SEED_ROWS[Math.floor(Math.random() * 4)] + rnd(-0.05, 0.05), { back: 0.3, up: 0.5, size: [0.005, 0.012] })),
  },

  sprayer: {
    workX: MOUNT[0] + NOZZLE.x,
    offGround: true,
    halfWidth: 1.05,
    // Horizontal arms wet the ground below them; vertical arms spray sideways and leave little
    soil: { kind: 'wet', profile: (z, u) => [0, rnd(0.85, 1.15), 0.32 * edge(u, 0.25) * (0.2 + 0.8 * Math.cos((sprayerPose.arms * Math.PI) / 180))] },
    everyFrame: (c) => {
      for (const nozzle of NOZZLES) {
        const [x, y, z] = nozzlePoint(nozzle).map((v, i) => v + MOUNT[i])
        const [, dy, dz] = sprayDirection(nozzle.side)
        // Tool frame -> world: `out` is towards the robot's right
        const jet = (speed, spread) => {
          const s = speed * rnd(0.85, 1.1)
          const along = rnd(-spread, spread) * 0.45 * s + c.speed * 0.8
          const wide = rnd(-spread, spread) * s
          const out = dz * s - dy * wide
          return { vx: -c.dirZ * out + c.dirX * along, vy: dy * s + dz * wide, vz: c.dirX * out + c.dirZ * along }
        }
        times(120 * c.dt, () => {
          const v = jet(4.2, 0.4)
          const early = Math.random() * c.dt // spread over the frame, not in one burst
          const p = c.at(x, y, z)
          puff({ x: p.x + v.vx * early, y: p.y + v.vy * early, z: p.z + v.vz * early, color: WATER, ...v, from: 0.01, to: 0.05, life: rnd(0.35, 0.6), alpha: 0.5, drag: 2, fall: 3 })
        })
        times(6 * c.dt, () => {
          const d = rnd(0.5, 0.9)
          const p = c.at(x, y + dy * d + rnd(-0.1, 0.1), z + dz * d + rnd(-0.1, 0.1))
          puff({ x: p.x, y: p.y, z: p.z, color: WATER, ...jet(0.35, 0.6), from: 0.3, to: rnd(0.6, 1), life: rnd(0.8, 1.4), alpha: 0.05, drag: 0.8, fall: 0.15 })
        })
      }
    },
  },

  cultivator: {
    workX: -0.6,
    cutX: -0.3,
    halfWidth: 0.52,
    soil: {
      profile: (z, u) => {
        const d = Math.min(nearest(z, TINES.map((t) => t.z)), 0.065) / 0.065 // 0 in the furrow, 1 on the ridge
        return [(0.004 + 0.042 * d ** 1.4 + Math.random() * 0.008) * edge(u, 0.1), 0.55 + 0.55 * d + rnd(-0.08, 0.08), edge(u, 0.1)]
      },
    },
    grass: 0,
    everyRow: (c) => times(1.2, () => clod(c, -0.66, rnd(-0.44, 0.44), { back: 0.15, up: 0.4, size: [0.012, 0.036] })),
    everyFrame: (c) => {
      for (const t of TINES) times(6 * c.dt, () => clod(c, t.x + 0.03, t.z + rnd(-0.04, 0.04), { back: -0.35, up: 0.8 }))
      times(14 * c.dt, () => dust(c, -0.62, 0.42, dustiness[c.terrain] * 0.8))
    },
  },

  mower: {
    workX: -0.72,
    halfWidth: 0.45,
    soil: { kind: 'mulch', profile: (z, u) => [Math.random() * 0.006, rnd(0.7, 1.25), 0.42 * edge(u) * rnd(0.55, 1)] },
    grass: 0.045,
    cutX: -0.3,
    onCut: (c, plants) => {
      for (const plant of plants) {
        times(1.6, () => {
          const p = c.at(rnd(-0.62, -0.5), rnd(0.06, 0.16), 0)
          // Thrown out at the back, level with where the plant stood
          const across = (plant.z - p.z) * c.dirX - (plant.x - p.x) * c.dirZ
          const v = rnd(0.6, 2)
          throwPiece('clippings', {
            x: p.x - c.dirZ * across, y: p.y, z: p.z + c.dirX * across,
            vx: -c.dirX * v + rnd(-0.3, 0.3), vy: rnd(0.2, 1.7), vz: -c.dirZ * v + rnd(-0.3, 0.3),
            size: rnd(0.6, 1.3), rest: 0.012, tone: rnd(0.7, 1.3), spin: rnd(5, 18),
          })
        })
      }
    },
    everyFrame: (c) => times(12 * c.dt, () => dust(c, -0.75, 0.38, dustiness[c.terrain] * 0.7)),
  },
}

export function workGrass(c, work) {
  const p = c.at(work.cutX ?? work.workX, 0, 0)
  const plants = cutGrass(p.x, p.z, c.dirX, c.dirZ, work.halfWidth - 0.04, 0.09, work.grass)
  if (plants.length) work.onCut?.(c, plants)
}
