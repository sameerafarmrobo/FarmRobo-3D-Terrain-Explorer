import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useStore } from '../sim/simStore.js'
import { fieldHeight } from './fieldGround.js'
import { fieldStatus } from './fieldRun.js'
import { grow } from './fieldSetup.js'
import Instances from './Instances.jsx'
import { OBSTACLE_CLEARANCE } from './fieldMap.js'
import { shrubGeometry } from './plantShapes.js'

const POST = new THREE.CylinderGeometry(0.035, 0.045, 1, 7).translate(0, 0.5, 0)
const WOOD = new THREE.MeshStandardMaterial({ color: '#8a6f4b', roughness: 0.95 })
const WIRE = new THREE.LineBasicMaterial({ color: '#8d9496' })
const POLE = new THREE.CylinderGeometry(0.014, 0.014, 1, 6).translate(0, 0.5, 0)
const WHITE = new THREE.MeshStandardMaterial({ color: '#eeeeea', roughness: 0.5 })
const FLAG = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.6, side: THREE.DoubleSide })
const LEAVES = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })
const FOUND = new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.85, side: THREE.DoubleSide })

/** Posts with two wires on the bund round the field. */
function Fence({ layout }) {
  const { posts, wires } = useMemo(() => {
    const line = grow(layout.boundary, 0.55)
    const posts = []
    line.forEach(([ax, az], i) => {
      const [bx, bz] = line[(i + 1) % line.length]
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.6))
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n
        const z = az + ((bz - az) * k) / n
        posts.push({ x, z, y: fieldHeight(layout.id, x, z) - 0.05, h: 0.85, turn: k })
      }
    })
    const points = []
    posts.forEach((p, i) => {
      const q = posts[(i + 1) % posts.length]
      for (const h of [0.35, 0.7]) points.push(p.x, p.y + h, p.z, q.x, q.y + h, q.z)
    })
    return { posts, wires: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)) }
  }, [layout])
  useEffect(() => () => wires.dispose(), [wires])
  return (
    <>
      <Instances name="fence" items={posts} geometry={POST} material={WOOD} castShadow />
      <lineSegments geometry={wires} material={WIRE} />
    </>
  )
}

/** Marks the corners of the ground that is worked. */
function CornerFlags({ layout }) {
  return layout.work.map(([x, z], i) => (
    <group key={i} position={[x, fieldHeight(layout.id, x, z), z]}>
      <mesh geometry={POLE} material={WHITE} />
      <mesh material={FLAG} position={[0.13, 0.9, 0]}>
        <planeGeometry args={[0.24, 0.16]} />
      </mesh>
    </group>
  ))
}

/** Ring on the ground round every obstacle the sensor has seen. */
function Found({ layout }) {
  const { found } = useStore(fieldStatus)
  return layout.obstacles.filter((o) => found.includes(o.id)).map((o) => {
    const r = o.r + OBSTACLE_CLEARANCE
    return (
      <mesh key={o.id} material={FOUND} position={[o.x, fieldHeight(layout.id, o.x, o.z) + 0.05, o.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[r - 0.025, r + 0.015, 48]} />
      </mesh>
    )
  })
}

export default function FieldScenery({ layout }) {
  const shrub = useMemo(() => shrubGeometry(), [])
  useEffect(() => () => shrub.dispose(), [shrub])
  return (
    <group name="fieldScenery">
      <Fence layout={layout} />
      <CornerFlags layout={layout} />
      {layout.obstacles.filter((o) => o.kind === 'shrub').map((o) => (
        <mesh key={o.id} geometry={shrub} material={LEAVES} position={[o.x, fieldHeight(layout.id, o.x, o.z) - 0.02, o.z]} scale={[o.r, o.height, o.r]} castShadow receiveShadow />
      ))}
      <Found layout={layout} />
    </group>
  )
}
