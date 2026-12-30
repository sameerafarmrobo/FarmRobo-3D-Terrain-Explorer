import * as THREE from 'three'
import Parts from '../Parts.jsx'
import { AXLE, HINGE, LEVEL, SEED_ROWS } from '../seederUnit.js'
import { seedBox, seedBoxEdges, seedDisc, seedFill, wheelBlocks } from './seedBox.js'

const CLEAR = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.12, side: THREE.DoubleSide, depthWrite: false })
const EDGE = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false })

/**
 * Seed box and wheel cover of each row, carried by the frame like the wheels. Without refs they
 * stand as in the CAD drawing, with the frame raised.
 *   swing    ref to the group that swings with the frame
 *   turning  ref to an array that receives the group of each wheel
 */
export default function SeedRows({ swing, turning }) {
  return (
    <group ref={swing} position={[HINGE.x, HINGE.y, 0]}>
      {SEED_ROWS.map((z, i) => (
        <group key={z} position={[AXLE.x - HINGE.x, AXLE.y - HINGE.y, z]}>
          <group ref={(g) => { if (g && turning) turning.current[i] = g }}>
            <Parts of={wheelBlocks()} />
            <mesh geometry={seedDisc()} material={CLEAR} />
          </group>
          <group rotation={[0, 0, -LEVEL]}>
            <Parts of={seedFill()} />
            <mesh geometry={seedBox()} material={CLEAR} renderOrder={1} />
            <lineSegments geometry={seedBoxEdges()} material={EDGE} renderOrder={1} />
          </group>
        </group>
      ))}
    </group>
  )
}
