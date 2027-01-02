import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { createRng, fbm2D, smoothstep } from './terrain/noise.js'
import { TERRAIN_SEED } from './terrain/heightField.js'
import { useStore } from '../sim/simStore.js'
import { registerGrass } from '../tools/grassField.js'
import { createTuftGeometry } from './tuftGeometry.js'
import { depthInside, fieldLayout, fieldSetup } from '../fields/fieldSetup.js'
import { fieldHeight } from '../fields/fieldGround.js'

const FIELD_RADIUS = 110

// Grass of the farm land around a field, which itself is left free
const GRASS = { count: 22000, dry: '#8d8547', green: '#4a6b28', h: [0.12, 0.24], w: [0.9, 0.9], threshold: -0.45 }

function placeTufts(terrainId, field) {
  const v = GRASS
  const rng = createRng(777)
  const list = []
  const dry = new THREE.Color(v.dry)
  const green = new THREE.Color(v.green)
  let attempts = 0
  while (list.length < v.count && attempts < v.count * 8) {
    attempts++
    const angle = rng() * Math.PI * 2
    const radius = Math.sqrt(rng()) * FIELD_RADIUS
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const veg = smoothstep(-0.15 + v.threshold, 0.35 + v.threshold, fbm2D(x * 0.03, z * 0.03, { octaves: 4, seed: TERRAIN_SEED + 300 }))
    if (rng() > veg) continue
    if (depthInside(field.boundary, x, z) > -0.35) continue
    const lush = smoothstep(-0.3, 0.5, fbm2D(x * 0.05, z * 0.05, { octaves: 3, seed: TERRAIN_SEED + 400 }))
    list.push({
      x,
      z,
      y: fieldHeight(terrainId, x, z) - 0.02,
      rot: rng() * Math.PI * 2,
      h: v.h[0] + rng() * v.h[1],
      w: v.w[0] + rng() * v.w[1],
      color: dry.clone().lerp(green, lush * (0.6 + rng() * 0.4)),
    })
  }
  return list
}

export default function Vegetation({ terrain }) {
  const meshRef = useRef()
  const geometry = useMemo(() => createTuftGeometry(), [])
  const material = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
    [],
  )
  useStore(fieldSetup)
  const field = fieldLayout(terrain)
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
      args={[geometry, material, GRASS.count]}
      receiveShadow
      frustumCulled={false}
    />
  )
}
