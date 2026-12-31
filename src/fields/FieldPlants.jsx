import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createTuftGeometry } from '../scene/tuftGeometry.js'
import { createRng, fbm2D, smoothstep } from '../scene/terrain/noise.js'
import { livePose, simControls, useStore } from '../sim/simStore.js'
import { registerGrass } from '../tools/grassField.js'
import { stalks } from '../tools/stalks.js'
import { field, fieldStatus } from './fieldRun.js'
import { fieldHeight } from './fieldGround.js'
import { depthInside } from './fieldSetup.js'
import Instances from './Instances.jsx'
import { placeInstance } from './placeInstance.js'
import { BODIES } from './machines.js'
import { cropGeometry, smallBushGeometry, weedGeometry } from './plantShapes.js'
import { plantsOf } from './plants.js'

const PLAIN = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide })
const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })

// ---- Stubble, grass, weeds and small bushes --------------------------------------------

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t)

/** Everything the mower has to cut: thin and thick places, different heights. */
function growth(layout) {
  const rng = createRng(3131)
  const { box, work, obstacles } = layout
  const lists = { stubble: [], grass: [], weeds: [], bushes: [] }
  const big = obstacles.filter((o) => o.height > 0.08)
  const free = (x, z) => depthInside(work, x, z) > 0 && big.every((o) => Math.hypot(o.x - x, o.z - z) > o.r * 0.9)
  const add = (list, x, z, h, w, color) => {
    if (free(x, z)) list.push({ x, z, y: fieldHeight(layout.id, x, z) - 0.005, h, w, turn: rng() * 6.28, color })
  }
  for (let z = box.minZ + 0.1; z < box.maxZ; z += 0.2) {
    for (let x = box.minX; x < box.maxX; x += 0.13) {
      const thick = smoothstep(-0.5, 0.25, fbm2D(x * 0.35, z * 0.35, { octaves: 3, seed: 81 }))
      if (rng() > 0.35 + 0.6 * thick) continue
      add(lists.stubble, x + (rng() - 0.5) * 0.07, z + (rng() - 0.5) * 0.05, 0.1 + rng() * 0.13 + thick * 0.05, 1, mix('#a8903f', '#d0bd74', rng()))
    }
  }
  const area = (box.maxX - box.minX) * (box.maxZ - box.minZ)
  const scatter = (perM2, seed, place) => {
    for (let i = 0; i < area * perM2; i++) {
      const x = box.minX + rng() * (box.maxX - box.minX)
      const z = box.minZ + rng() * (box.maxZ - box.minZ)
      if (rng() < smoothstep(-0.25, 0.4, fbm2D(x * 0.45, z * 0.45, { octaves: 3, seed }))) place(x, z)
    }
  }
  scatter(22, 82, (x, z) => add(lists.grass, x, z, 0.12 + rng() * 0.26, 0.9 + rng() * 0.7, mix('#8a8d42', '#4f7a2c', rng())))
  scatter(4, 83, (x, z) => { const h = 0.14 + rng() * 0.22; add(lists.weeds, x, z, h, h * (0.8 + rng() * 0.4), mix('#ffffff', '#c9c08a', rng())) })
  scatter(0.45, 84, (x, z) => { const h = 0.3 + rng() * 0.22; add(lists.bushes, x, z, h, h * (0.9 + rng() * 0.3), mix('#ffffff', '#b9b080', rng())) })
  return lists
}

export function StubbleGrowth({ layout }) {
  const lists = useMemo(() => growth(layout), [layout])
  const shapes = useMemo(() => ({ stubble: stalks(), grass: createTuftGeometry(), weeds: weedGeometry(), bushes: smallBushGeometry() }), [])
  useEffect(() => () => Object.values(shapes).forEach((g) => g.dispose()), [shapes])
  const cut = useMemo(() => Object.fromEntries(Object.entries({ stubble: 0, grass: 0.7, weeds: 0.3, bushes: 0.3 }).map(([k, spread]) => [k, (mesh) => registerGrass(mesh, lists[k], spread)])), [lists])
  return Object.keys(lists).map((k) => (
    <Instances key={k} name={k} items={lists[k]} geometry={shapes[k]} material={k === 'stubble' || k === 'grass' ? PLAIN : PAINTED} castShadow={k === 'bushes'} onReady={cut[k]} />
  ))
}

// ---- Crop rows -------------------------------------------------------------------------

export function RowCrops({ layout }) {
  const { crop, id } = layout
  const { resetCount, robot } = useStore(simControls)
  const plants = plantsOf(layout)
  const items = useMemo(() => plants.map((p) => ({ x: p.x, z: p.z, y: fieldHeight(id, p.x, p.z) - 0.01, turn: p.turn, h: p.size, w: p.size })), [plants, id])
  const mesh = useRef(null)
  const keep = useCallback((m) => { mesh.current = m }, [])

  useEffect(() => {
    // Trampled plants stand up again on a fresh field
    plants.forEach((p, i) => {
      if (!p.down) return
      p.down = false
      placeInstance(mesh.current, i, items[i])
    })
    mesh.current.instanceMatrix.needsUpdate = true
  }, [resetCount, plants, items])

  // Driven over: the plant lies flat
  useFrame(() => {
    if (!field || field.layout !== layout || crop.id === 'dragonFruit') return
    const { x, z, yaw } = livePose
    const c = Math.cos(yaw)
    const s = Math.sin(yaw)
    const body = BODIES[robot]
    let more = 0
    plants.forEach((p, i) => {
      if (p.down) return
      const dx = p.x - x
      const dz = p.z - z
      const along = dx * c - dz * s
      if (along > body.front || along < body.rear || Math.abs(dx * s + dz * c) > body.half) return
      p.down = true
      more++
      placeInstance(mesh.current, i, { ...items[i], h: 0.16 })
    })
    if (!more) return
    mesh.current.instanceMatrix.needsUpdate = true
    fieldStatus.set({ trampled: (fieldStatus.get().trampled ?? 0) + more })
  })

  return <Instances name="crop" items={items} geometry={cropGeometry(crop)} material={PAINTED} castShadow onReady={keep} />
}
