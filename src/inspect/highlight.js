import * as THREE from 'three'

const COLOR = new THREE.Color('#19a9ff')
const MAX_OUTLINE_TRIANGLES = 60000 // dense CAD meshes get the tint only

const noRaycast = () => {}

function tinted(material, strength) {
  const m = material.clone()
  m.color?.lerp(COLOR, 0.65 + 0.3 * strength) // strong enough to show on white parts too
  if (m.emissive) {
    m.emissive.copy(COLOR)
    m.emissiveIntensity = 0.35 * strength
  }
  return m
}

/**
 * Highlights meshes without touching their materials: each mesh temporarily gets
 * tinted copies plus an outline, and gets its own material back afterwards.
 * Works for any mesh, including GLTF meshes that share or stack materials.
 */
export function createHighlighter() {
  const active = new Map() // mesh -> { strength, original, copies, lines }
  const outlines = new Map() // geometry -> EdgesGeometry
  const visibleLine = new THREE.LineBasicMaterial({ color: '#0077cc', transparent: true })
  // Faint second pass drawn through other parts, so hidden components can still be located.
  const hiddenLine = new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.28, depthTest: false })

  const outlineOf = (geometry) => {
    if (!outlines.has(geometry)) {
      const triangles = (geometry.index ?? geometry.attributes.position).count / 3
      outlines.set(geometry, triangles > MAX_OUTLINE_TRIANGLES ? null : new THREE.EdgesGeometry(geometry, 30))
    }
    return outlines.get(geometry)
  }

  const remove = (mesh) => {
    const { original, copies, lines } = active.get(mesh)
    mesh.material = original
    for (const m of copies) m.dispose()
    for (const line of lines) line.removeFromParent()
    active.delete(mesh)
  }

  const add = (mesh, strength) => {
    const original = mesh.material
    const copies = (Array.isArray(original) ? original : [original]).map((m) => tinted(m, strength))
    mesh.material = Array.isArray(original) ? copies : copies[0]
    const edges = outlineOf(mesh.geometry)
    const lines = edges ? [visibleLine, hiddenLine].map((m) => new THREE.LineSegments(edges, m)) : []
    for (const line of lines) {
      line.raycast = noRaycast
      line.renderOrder = 1
      mesh.add(line)
    }
    active.set(mesh, { strength, original, copies, lines })
  }

  return {
    /** wanted: Map(mesh -> strength 0..1). Everything else returns to normal. */
    apply(wanted) {
      for (const mesh of [...active.keys()]) if (wanted.get(mesh) !== active.get(mesh).strength) remove(mesh)
      for (const [mesh, strength] of wanted) if (!active.has(mesh)) add(mesh, strength)
    },
    dispose() {
      for (const mesh of [...active.keys()]) remove(mesh)
      for (const edges of outlines.values()) edges?.dispose()
      visibleLine.dispose()
      hiddenLine.dispose()
    },
  }
}
