import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createRng, fbm2D, smoothstep } from './terrain/noise.js'
import { TERRAIN_SEED } from './terrain/heightField.js'
import { useStore } from '../sim/simStore.js'
import { registerGrass } from '../tools/grassField.js'
import { createTuftGeometry } from './tuftGeometry.js'
import { depthInside, fieldLayout, fieldSetup, isField } from '../fields/fieldSetup.js'
import { getGroundHeight } from './terrain/terrainDetail.js'

const FIELD_RADIUS = 110

// Vegetation per terrain type. `pathClear` keeps tufts off the robot's test path.
const VEGETATION = {
  rock: { count: 18000, dry: '#7d7642', green: '#41602a', h: [0.12, 0.22], w: [0.9, 0.8], workAreaClear: 0.9, threshold: 0, pathClear: false, minR: 5 },
  sand: { count: 1600, dry: '#a39565', green: '#7f7f45', h: [0.15, 0.3], w: [1.2, 1.0], workAreaClear: 0.6, threshold: 0.35, pathClear: true, minR: 4 },
  mud: { count: 6000, dry: '#4f5226', green: '#2f4a1d', h: [0.2, 0.35], w: [0.8, 0.6], workAreaClear: 0.7, threshold: 0.15, pathClear: true, minR: 4 },
  grass: { count: 34000, dry: '#7f8a3e', green: '#3f6a22', h: [0.14, 0.26], w: [1.0, 0.9], workAreaClear: 0, threshold: -0.6, pathClear: false, minR: 0 },
}
const MAX_COUNT = Math.max(...Object.values(VEGETATION).map((v) => v.count))

// Farm land around a field, which itself is left free
const AROUND_FIELD = { count: 22000, dry: '#8d8547', green: '#4a6b28', h: [0.12, 0.24], w: [0.9, 0.9], workAreaClear: 0, threshold: -0.45, pathClear: false, minR: 0 }

function placeTufts(terrainId, field) {
  const v = field ? AROUND_FIELD : (VEGETATION[terrainId] ?? VEGETATION.rock)
  const rng = createRng(777)
  const list = []
  const dry = new THREE.Color(v.dry)
  const green = new THREE.Color(v.green)
  let attempts = 0
  while (list.length < v.count && attempts < v.count * 8) {
    attempts++
    const angle = rng() * Math.PI * 2
    const radius = v.minR + Math.sqrt(rng()) * FIELD_RADIUS
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const veg = smoothstep(-0.15 + v.threshold, 0.35 + v.threshold, fbm2D(x * 0.03, z * 0.03, { octaves: 4, seed: TERRAIN_SEED + 300 }))
    const workArea = 1 - smoothstep(6, 16, radius)
    if (rng() > veg * (1 - workArea * v.workAreaClear)) continue
    if (v.pathClear && Math.abs(z) < 2.2 && x > -24 && x < 28) continue
    if (field && depthInside(field.boundary, x, z) > -0.35) continue
    const lush = smoothstep(-0.3, 0.5, fbm2D(x * 0.05, z * 0.05, { octaves: 3, seed: TERRAIN_SEED + 400 }))
    list.push({
      x,
      z,
      y: getGroundHeight(terrainId, x, z) - 0.02,
      rot: rng() * Math.PI * 2,
      h: v.h[0] + rng() * v.h[1],
      w: v.w[0] + rng() * v.w[1],
      color: dry.clone().lerp(green, lush * (0.6 + rng() * 0.4)),
    })
  }
  return list
}

export default function Vegetation({ terrain = 'rock' }) {
  const meshRef = useRef()
  const geometry = useMemo(() => createTuftGeometry(), [])
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
    [],
  )
  useStore(fieldSetup)
  const field = isField(terrain) ? fieldLayout(terrain) : null
  const instances = useMemo(() => placeTufts(terrain, field), [terrain, field])

  useLayoutEffect(() => {
    const mesh = meshRef.current
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    instances.forEach((t, i) => {
      e.set(0, t.rot, 0)
      q.setFromEuler(e)
      p.set(t.x, t.y, t.z)
      s.set(t.w, t.h, t.w)
      m.compose(p, q, s)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, t.color)
    })
    mesh.count = instances.length
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
    return registerGrass(mesh, instances, 0.7) // tools can cut it
  }, [instances])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, MAX_COUNT]}
      receiveShadow
      frustumCulled={false}
    />
  )
}
