import * as THREE from 'three'
import { cutGrass } from './grassField.js'
import { puff, throwPiece } from './fieldWork.js'
import { axleX, SEED_ROWS, SEEDER_MOUNT, seederPose } from './seederUnit.js'
import { cultivatorNow } from './cultivatorUnit.js'
import { LOW_PIN } from './hitch.js'
import { CUT_HALF_WIDTH, CUT_HEIGHT, ROLLER, ROTOR_X } from './mowerUnit.js'
import { R5_CUT_HEIGHT, R5_CUT_WIDTH, ROTOR as R5_ROTOR } from './r5MowerUnit.js'
import { onR5 } from './r5SprayerUnit.js'
import { fieldSetup } from '../fields/fieldSetup.js'
import { inCrops, reachesPlants, spraying } from '../fields/sprayTarget.js'
import { MOUNT, NOZZLE, NOZZLES, nozzlePoint, sprayDirection, sprayerPose } from './htpSprayer.js'

// What each tool does to the field. Illustrative effects, not a soil or spray simulation.
//
// Per tool:
//   workX, halfWidth  where the worked strip is laid (tool frame, m) and half its width
//   soil              row colour and cross-section, see soilRow() in fieldWork.js
//   grass             height (m) the tool leaves grass at; 0 buries it
//   everyRow(c)       called every ROW_STEP metres of forward work
//   everyFrame(c)     called every frame while working; c.dt seconds
//   standing          true: also works while the robot stands still, if it is switched on by hand
// c = { at(x, y, z): tool frame -> world, dirX, dirZ: travel direction, speed, dt, soil }

const color = (hex) => new THREE.Color(hex)
const FRESH_SOIL = { seeding: color('#4a3122'), stubble: color('#4d3725'), crops: color('#432c1d') }
const DUST = { seeding: color('#a08061'), stubble: color('#b09c6c'), crops: color('#8d7053') }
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
const dustiness = { seeding: 0.12, stubble: 0.12, crops: 0.07 }

const nearest = (z, list) => Math.min(...list.map((v) => Math.abs(z - v)))

/** The middle row can be left out. */
const seedRows = () => (twoUnits() ? [SEED_ROWS[0], SEED_ROWS[2]] : SEED_ROWS)
export const twoUnits = () => fieldSetup.get().seederUnits === 2

let freshHole = false // seeder: a beak went in since the last row of soil was laid

const SPEED = 4.2 // m/s of the drops at the nozzle
const DRAG = 2 // 1/s
/** Where the working nozzles are, across the tool (m). */
const wetAt = []

/** `place`: point of the sprayer -> tool frame. `turned`: -1 if the sprayer faces the other way. */
const sprayerWork = (place, turned = 1) => ({
  workX: place([NOZZLE.x, 0, 0])[0],
  halfWidth: 1.05,
  standing: true,
  // Horizontal arms wet the ground below them; vertical arms spray sideways and leave little
  soil: { kind: 'wet', profile: (z, u) => [0, rnd(0.85, 1.15), (inCrops() && !wetAt.some((w) => Math.abs(w - z) < 0.2) ? 0 : 0.32) * edge(u, 0.25) * (0.2 + 0.8 * Math.cos((sprayerPose.arms * Math.PI) / 180))] },
  everyFrame: (c) => {
    const crops = inCrops()
    wetAt.length = 0
    spraying.left = spraying.right = !crops
    for (const nozzle of NOZZLES) {
      const [x, y, z] = place(nozzlePoint(nozzle))
      const [, dy, side] = sprayDirection(nozzle.side)
      const dz = side * turned
      let longest = Infinity // s a drop flies before the leaves catch it
      if (crops) {
        const way = reachesPlants(c.at, x, z, Math.sign(z), Math.abs(dz))
        if (way === null) continue
        // Distance flown with DRAG slowing the drop down, solved for the time
        const left = 1 - (DRAG * way) / (SPEED * Math.abs(dz))
        if (left > 0) longest = -Math.log(left) / DRAG
        wetAt.push(z)
        spraying[z > 0 ? 'right' : 'left'] = true
      }
      // Tool frame -> world: `out` is towards the robot's right
      const jet = (speed, spread) => {
        const s = speed * rnd(0.85, 1.1)
        const along = rnd(-spread, spread) * 0.45 * s + c.speed * 0.8
        const wide = rnd(-spread, spread) * s
        const out = dz * s - dy * wide
        return { vx: -c.dirZ * out + c.dirX * along, vy: dy * s + dz * wide, vz: c.dirX * out + c.dirZ * along }
      }
      times(120 * c.dt, () => {
        const v = jet(SPEED, crops ? 0.24 : 0.4) // a narrower fan, for a row of plants
        const early = Math.random() * c.dt // spread over the frame, not in one burst
        const p = c.at(x, y, z)
        puff({ x: p.x + v.vx * early, y: p.y + v.vy * early, z: p.z + v.vz * early, color: WATER, ...v, from: 0.01, to: 0.05, life: Math.min(longest, rnd(0.35, 0.6)), alpha: 0.5, drag: DRAG, fall: 3 })
      })
      times(6 * c.dt, () => {
        const d = rnd(0.5, 0.9)
        const p = c.at(x, y + dy * d + rnd(-0.1, 0.1), z + dz * d + rnd(-0.1, 0.1))
        puff({ x: p.x, y: p.y, z: p.z, color: WATER, ...jet(0.35, 0.6), from: 0.3, to: rnd(0.6, 1), life: rnd(0.8, 1.4), alpha: 0.05, drag: 0.8, fall: 0.15 })
      })
    }
  },
})

/** `outX`: where chopped straw leaves the housing. */
const mowerWork = ({ workX, cutX, outX, halfWidth, height, dustX }) => ({
  workX,
  halfWidth: halfWidth + 0.04, // workGrass() cuts 4 cm less on each side
  soil: { kind: 'mulch', profile: (z, u) => [Math.random() * 0.005, rnd(0.7, 1.25), 0.42 * edge(u) * rnd(0.55, 1)] },
  grass: height,
  cutX, // where the flails reach the stubble
  onCut: (c, plants) => {
    for (const plant of plants) {
      times(1.8, () => {
        // The housing is closed: chopped straw drops behind the rotor and comes out low at the roller
        const p = c.at(outX - rnd(0.04, 0.1), rnd(0.02, 0.05), 0)
        const across = (plant.z - p.z) * c.dirX - (plant.x - p.x) * c.dirZ
        const v = rnd(0.1, 0.7)
        throwPiece('clippings', {
          x: p.x - c.dirZ * across, y: p.y, z: p.z + c.dirX * across,
          vx: -c.dirX * v + rnd(-0.15, 0.15), vy: rnd(0, 0.6), vz: -c.dirZ * v + rnd(-0.15, 0.15),
          size: rnd(0.6, 1.3), rest: 0.012, tone: rnd(0.7, 1.3), spin: rnd(5, 18),
        })
      })
    }
  },
  everyFrame: (c) => times(12 * c.dt, () => dust(c, dustX, halfWidth, dustiness[c.terrain] * 0.7)),
})

// ---- Tools ----------------------------------------------------------------------------

export const TOOL_WORK = {
  rotavator: {
    workX: -0.6,
    halfWidth: 0.49,
    cutX: -0.42,
    soil: { profile: (z, u) => [(0.022 + Math.random() * 0.026) * edge(u, 0.2), rnd(0.72, 1.2), edge(u)] },
    grass: 0,
    everyRow: (c) => times(1.6, () => clod(c, -0.82, rnd(-0.42, 0.42), { back: 0.2, up: 0.4, size: [0.012, 0.034] })),
    everyFrame: (c) => {
      times(75 * c.dt, () => clod(c, -0.8, rnd(-0.44, 0.44), { back: 1.3, up: 1.1 }))
      times(28 * c.dt, () => dust(c, -0.86, 0.45, dustiness[c.terrain]))
    },
  },

  seeder: {
    workX: SEEDER_MOUNT[0] - 0.63,
    halfWidth: 0.53,
    soil: {
      // Track of each planting wheel, dark where a beak has just made its hole
      profile: (z) => {
        const d = nearest(z, seedRows())
        if (d > 0.06) return [0, 1, 0]
        return [Math.random() * 0.004, (freshHole ? 0.45 : 0.85) + rnd(-0.06, 0.06), freshHole ? 0.95 : 0.55]
      },
    },
    everyRow: () => { freshHole = false },
    everyFrame: (c) => {
      if (!seederPose.planted) return
      freshHole = true
      for (const z of seedRows()) {
        for (let k = 0; k < 2; k++) {
          const p = c.at(axleX(), 0.05, z + rnd(-0.012, 0.012))
          throwPiece('seeds', { x: p.x + rnd(-0.012, 0.012), y: p.y, z: p.z, vx: 0, vy: -0.4, vz: 0, size: rnd(0.0085, 0.0115), rest: 0.014, tone: rnd(0.85, 1.15), spin: 9 })
        }
        // Soil the beak lifts out as it leaves the hole
        for (let k = 0; k < 4; k++) clod(c, axleX() - 0.05, z + rnd(-0.03, 0.03), { back: 0.25, up: 0.5, size: [0.006, 0.014] })
      }
    },
  },

  cultivator: {
    workX: LOW_PIN[0] - 0.64,
    cutX: LOW_PIN[0] - 0.54,
    halfWidth: 0.33,
    soil: {
      // Loose soil over the width of the ground tools, a furrow where each leg went through
      profile: (z, u) => {
        const { shanks, points } = cultivatorNow()
        const furrow = 1 - Math.min(nearest(z, shanks), 0.045) / 0.045
        const worked = points.some((p) => Math.abs(z - p.z) < p.halfWidth + 0.015)
        if (!worked) return [0.004, rnd(0.85, 1), 0.35 * edge(u, 0.1)]
        return [(0.02 + Math.random() * 0.014) * (1 - 0.85 * furrow) * edge(u, 0.1), 1 - 0.4 * furrow + rnd(-0.12, 0.12), edge(u, 0.1)]
      },
    },
    grass: 0,
    everyRow: (c) => times(1, () => clod(c, -0.7, rnd(-0.28, 0.28), { back: 0.15, up: 0.35, size: [0.01, 0.03] })),
    everyFrame: (c) => {
      const { shanks, points } = cultivatorNow()
      for (const z of shanks) times(7 * c.dt, () => clod(c, LOW_PIN[0] + points[0].x + 0.04, z + rnd(-0.03, 0.03), { back: -0.3, up: 0.7 }))
      times(12 * c.dt, () => dust(c, -0.7, 0.28, dustiness[c.terrain] * 0.8))
    },
  },

  sprayer: sprayerWork((p) => p.map((v, i) => v + MOUNT[i])),
  r5Sprayer: sprayerWork(onR5, -1),

  mower: mowerWork({ workX: LOW_PIN[0] + ROLLER.x, cutX: LOW_PIN[0] + ROTOR_X + 0.09, outX: LOW_PIN[0] + ROLLER.x, halfWidth: CUT_HALF_WIDTH, height: CUT_HEIGHT, dustX: -0.88 }),
  r5Mower: mowerWork({ workX: 0.1, cutX: R5_ROTOR.x + 0.09, outX: 0.1, halfWidth: R5_CUT_WIDTH / 2, height: R5_CUT_HEIGHT, dustX: 0.05 }),
}

export function workGrass(c, work) {
  const p = c.at(work.cutX ?? work.workX, 0, 0)
  const plants = cutGrass(p.x, p.z, c.dirX, c.dirZ, work.halfWidth - 0.04, 0.09, work.grass)
  if (plants.length) work.onCut?.(c, plants)
}
