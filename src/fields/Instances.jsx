import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { placeInstance } from './placeInstance.js'

const color = new THREE.Color()

/** Many copies of one shape: items { x, y, z, turn, h, w, color }. `onReady(mesh)` may return a clean-up. */
export default function Instances({ items, geometry, material, name, castShadow = false, onReady }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const mesh = ref.current
    items.forEach((item, i) => {
      placeInstance(mesh, i, item)
      if (item.color) mesh.setColorAt(i, color.set(item.color))
    })
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.needsUpdate = true
    return onReady?.(mesh)
  }, [items, onReady])
  return <instancedMesh key={items.length} ref={ref} name={name} args={[geometry, material, items.length]} frustumCulled={false} castShadow={castShadow} receiveShadow />
}
