import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createRng, fbm2D, smoothstep } from './terrain/noise.js'
import { TERRAIN_SEED } from './terrain/heightField.js'
import { registerGrass } from '../tools/grassField.js'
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

// One grass tuft = a few thin crossed blades merged into a single geometry.
function createTuftGeometry() {
  const blades = []
  const bladeCount = 7
  for (let i = 0; i < bladeCount; i++) {
    const blade = new THREE.ConeGeometry(0.028, 1, 3, 1, true)
    blade.translate(0, 0.5, 0)
    const lean = 0.18 + (i % 3) * 0.1
    blade.rotateZ(lean)
    blade.rotateY((i / bladeCount) * Math.PI * 2)
    blades.push(blade)
  }
  // Manual merge (avoids pulling in extra utilities)
  const positions = []
  const normals = []
  for (const b of blades) {
    const g = b.toNonIndexed()
    positions.push(...g.attributes.position.array)
    normals.push(...g.attributes.normal.array)
    g.dispose()
    b.dispose()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return geometry
}

function placeTufts(terrainId) {
  const v = VEGETATION[terrainId] ?? VEGETATION.rock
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
  const instances = useMemo(() => placeTufts(terrain), [terrain])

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
