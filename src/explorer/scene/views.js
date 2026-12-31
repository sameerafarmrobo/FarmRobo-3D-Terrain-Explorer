import * as THREE from 'three'
import { FRAME_BOUNDS } from '../model/parts.js'

const Q = Math.PI / 2

/** Preset viewing angles. azimuth 0 looks from +Z (robot's right), +90° from +X (front). */
export const VIEWS = [
  { id: 'front', label: 'Front', title: 'Front elevation', azimuth: Q, polar: Q },
  { id: 'rear', label: 'Rear', title: 'Rear elevation', azimuth: -Q, polar: Q },
  { id: 'left', label: 'Left', title: 'Left elevation', azimuth: Math.PI, polar: Q },
  { id: 'right', label: 'Right', title: 'Right elevation', azimuth: 0, polar: Q },
  { id: 'top', label: 'Top', title: 'Top plan', azimuth: 0, polar: 0.0001 },
  { id: 'iso', label: '3D', title: '3D isometric', azimuth: 0.82, polar: 1.13 },
]

export const DEFAULT_VIEW = 'iso'
export const getView = (id) => VIEWS.find((v) => v.id === id)

/** DEFAULT_BOUNDS: volume framed by default (the R1V2). */
export const toBox = ({ min, max }) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))
export const DEFAULT_BOUNDS = toBox(FRAME_BOUNDS)

/** Camera distance at which the whole box fits the viewport from the given angle. */
export function fitDistance({ min, max }, { azimuth, polar }, fovDeg, aspect, margin = 1.05) {
  const center = min.clone().add(max).multiplyScalar(0.5)
  const back = new THREE.Vector3().setFromSphericalCoords(1, polar, azimuth)
  const right = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth))
  const up = new THREE.Vector3().crossVectors(back, right)
  const tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2)) / margin
  const tanH = tanV * aspect
  let distance = 0
  const p = new THREE.Vector3()
  for (let i = 0; i < 8; i++) {
    p.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).sub(center)
    const need = Math.max(Math.abs(p.dot(right)) / tanH, Math.abs(p.dot(up)) / tanV)
    distance = Math.max(distance, p.dot(back) + need)
  }
  return distance
}
