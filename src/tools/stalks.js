import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** One plant of stubble, 1 m high: scaled to its height. */
export function stalks() {
  const list = []
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(0.0026, 0.004, 1, 4, 1, true)
    g.translate(0, 0.5, 0)
    g.rotateX(0.015 + (i % 3) * 0.02)
    g.rotateY((i / 6) * Math.PI * 2)
    g.translate(Math.cos(i * 2.4) * 0.02, 0, Math.sin(i * 2.4) * 0.02)
    list.push(g)
  }
  return mergeGeometries(list)
}
