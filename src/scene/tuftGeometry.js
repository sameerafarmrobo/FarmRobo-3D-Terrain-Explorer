import * as THREE from 'three'

// One grass tuft = a few thin crossed blades merged into a single geometry.
export function createTuftGeometry() {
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
