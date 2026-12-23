import { useEffect, useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const HIGHLIGHT = new THREE.Color('#ff5a14')
const EDGE = new THREE.Color('#15171a')
const EDGE_ACTIVE = new THREE.Color('#7a2200')
const GHOST_OPACITY = 0.1
const SPEED = 9 // 1/s

/** Copy of a mesh's geometry in the coordinates of its part group, reduced to what merging needs. */
function baked(geometry, matrix, attributes) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const g = new THREE.BufferGeometry()
  for (const name of attributes) g.setAttribute(name, source.getAttribute(name).clone())
  return g.applyMatrix4(matrix)
}

/**
 * Turns the ~200 authored meshes into a few draw calls: per part, one merged mesh for
 * each distinct material plus one line set with the drawing-style outlines.
 * The authored meshes are hidden but stay in place as the hover/click targets.
 */
function prepare(root) {
  root.updateWorldMatrix(true, true)
  const added = []
  const hidden = []
  const parts = root.children.map((group) => {
    const toGroup = group.matrixWorld.clone().invert()
    const part = { id: group.userData.part, highlight: 0, ghost: 0, surfaces: [], edges: null }
    const buckets = new Map()
    const outlines = []
    const meshes = []
    group.traverse((o) => o.isMesh && meshes.push(o))

    for (const mesh of meshes) {
      const matrix = toGroup.clone().multiply(mesh.matrixWorld)
      if (!mesh.userData.noEdges) outlines.push(baked(new THREE.EdgesGeometry(mesh.geometry, 28), matrix, ['position']))
      const m = mesh.material
      if (m.map) {
        part.surfaces.push(surface(m)) // logo decals keep their own mesh
        continue
      }
      const key = [m.color.getHex(), m.metalness, m.roughness, m.emissive.getHex()].join()
      if (!buckets.has(key)) buckets.set(key, { material: m.clone(), geometries: [] })
      buckets.get(key).geometries.push(baked(mesh.geometry, matrix, ['position', 'normal']))
      mesh.visible = false
      hidden.push(mesh)
    }

    const add = (object) => {
      object.raycast = () => {}
      group.add(object)
      added.push(object)
    }
    for (const { material, geometries } of buckets.values()) {
      part.surfaces.push(surface(material))
      add(new THREE.Mesh(mergeGeometries(geometries), material))
    }
    part.edges = new THREE.LineBasicMaterial({ color: EDGE, transparent: true, opacity: 0.75 })
    if (outlines.length) add(new THREE.LineSegments(mergeGeometries(outlines), part.edges))
    return part
  })

  const dispose = () => {
    for (const p of parts) {
      p.highlight = 0
      p.ghost = 0
      paint(p) // restores the logo materials, which are shared with React
    }
    for (const object of added) {
      object.removeFromParent()
      object.geometry.dispose()
      object.material.dispose()
    }
    for (const mesh of hidden) mesh.visible = true
  }
  return { parts, dispose }
}

const surface = (material) => ({
  material,
  color: material.color.clone(),
  emissive: material.emissive?.clone(),
  glow: material.emissiveIntensity ?? 0,
  transparent: material.transparent,
})

function paint({ highlight, ghost, surfaces, edges }) {
  const opacity = 1 - ghost * (1 - GHOST_OPACITY)
  for (const s of surfaces) {
    const m = s.material
    m.color.copy(s.color).lerp(HIGHLIGHT, highlight * 0.8)
    if (s.emissive) {
      m.emissive.copy(s.emissive).lerp(HIGHLIGHT, highlight)
      m.emissiveIntensity = THREE.MathUtils.lerp(s.glow, 0.3, highlight)
    }
    const transparent = s.transparent || ghost > 0
    if (m.transparent !== transparent) {
      m.transparent = transparent
      m.needsUpdate = true // opaque and transparent use different shader variants
    }
    m.opacity = opacity
    m.depthWrite = ghost < 0.5
  }
  edges.color.copy(EDGE).lerp(EDGE_ACTIVE, highlight)
  edges.opacity = 0.75 - ghost * 0.55
}

/** Fades every part except `activeId`, which turns orange. Smooth in both directions. */
export default function HighlightedParts({ activeId, children }) {
  const root = useRef()
  const parts = useRef([])
  const invalidate = useThree((s) => s.invalidate)

  useLayoutEffect(() => {
    const prepared = prepare(root.current)
    parts.current = prepared.parts
    invalidate()
    return prepared.dispose
  }, [invalidate])

  useEffect(() => invalidate(), [activeId, invalidate])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * SPEED)
    let moving = false
    for (const p of parts.current) {
      const highlight = p.id === activeId ? 1 : 0
      const ghost = activeId && p.id !== activeId ? 1 : 0
      if (p.highlight === highlight && p.ghost === ghost) continue
      p.highlight += (highlight - p.highlight) * k
      p.ghost += (ghost - p.ghost) * k
      if (Math.abs(p.highlight - highlight) < 0.01) p.highlight = highlight
      if (Math.abs(p.ghost - ghost) < 0.01) p.ghost = ghost
      paint(p)
      moving = true
    }
    if (moving) invalidate()
  })

  return <group ref={root} name="robot">{children}</group>
}
