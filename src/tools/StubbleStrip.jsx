import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '../scene/terrain/noise.js'
import { getGroundHeight } from '../scene/terrain/terrainDetail.js'
import { getRockHeight } from '../scene/rocks/rockField.js'
import { COURSE } from '../sim/obstacleCourse.js'
import { simControls, useStore } from '../sim/simStore.js'
import { registerGrass } from './grassField.js'
import { tools } from './toolStore.js'

const HALF_WIDTH = 0.8
const ROWS = 11
const SPACING = 0.13 // m between plants in a row
const STRAW = { grass: ['#8f9a3f', '#b3a955'], default: ['#a8903f', '#c9b468'] }

function stalks() {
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

function plant(terrain) {
  const rng = createRng(4242)
  const list = []
  for (let x = COURSE.start.x - 3; x < COURSE.finishX + 1; x += SPACING) {
    for (let r = 0; r < ROWS; r++) {
      const px = x + (rng() - 0.5) * 0.08
      const pz = COURSE.start.z + (r / (ROWS - 1) - 0.5) * 2 * HALF_WIDTH + (rng() - 0.5) * 0.07
      const y = getGroundHeight(terrain, px, pz)
      const h = 0.13 + rng() * 0.12
      const values = { x: px, y, z: pz, h, turn: rng() * 6.28, mix: rng() }
      if (getRockHeight(px, pz, {}, terrain) > y) continue
      list.push(values)
    }
  }
  return list
}

function Strip({ terrain }) {
  const mesh = useRef()
  const geometry = useMemo(() => stalks(), [])
  const plants = useMemo(() => plant(terrain), [terrain])

  useLayoutEffect(() => {
    const m = mesh.current
    const o = new THREE.Object3D()
    const [a, b] = (STRAW[terrain] ?? STRAW.default).map((c) => new THREE.Color(c))
    const c = new THREE.Color()
    plants.forEach(({ x, y, z, h, turn, mix }, i) => {
      o.position.set(x, y - 0.005, z)
      o.rotation.y = turn
      o.scale.set(1, h, 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.copy(a).lerp(b, mix))
    })
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.needsUpdate = true
    return registerGrass(m, plants)
  }, [plants, terrain])

  return (
    <instancedMesh key={terrain} ref={mesh} name="stubble" args={[geometry, undefined, plants.length]} frustumCulled={false} receiveShadow>
      <meshStandardMaterial roughness={0.9} side={THREE.DoubleSide} />
    </instancedMesh>
  )
}

/** Standing stubble along the test path, so the mower has a crop to cut. Only drawn with the mower. */
export default function StubbleStrip() {
  const { terrain } = useStore(simControls)
  return useStore(tools).activeId === 'mower' ? <Strip key={terrain} terrain={terrain} /> : null
}
