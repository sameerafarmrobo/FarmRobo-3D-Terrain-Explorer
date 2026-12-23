import { useMemo } from 'react'
import { getGroundHeight, MUD_PUDDLES } from './terrain/terrainDetail.js'

/**
 * Standing water in the mud terrain's puddle hollows. Each water surface sits
 * part-way up its hollow, so the muddy rim shows around it. Visual only: the
 * wheels follow the hollow's floor (physics), driving "through" the water.
 */
export default function Puddles() {
  const puddles = useMemo(
    () =>
      MUD_PUDDLES.map((p) => {
        // Water level: a little above the deepest point of the hollow
        let floor = Infinity
        let rim = -Infinity
        for (let a = 0; a < 16; a++) {
          for (const f of [0, 0.3, 0.6, 0.95]) {
            const x = p.x + Math.cos((a / 16) * Math.PI * 2) * p.r * f
            const z = p.z + Math.sin((a / 16) * Math.PI * 2) * p.r * f
            const h = getGroundHeight('mud', x, z)
            if (f === 0.95) rim = Math.max(rim, h)
            floor = Math.min(floor, h)
          }
        }
        const level = Math.min(floor + p.depth * 0.6, rim - 0.01)
        return { ...p, level }
      }),
    [],
  )

  return (
    <group name="puddles">
      {puddles.map((p, i) => (
        <mesh key={i} position={[p.x, p.level, p.z]} rotation={[-Math.PI / 2, 0, i * 0.7]} scale={[1, 0.78, 1]} receiveShadow>
          <circleGeometry args={[p.r * 0.92, 40]} />
          <meshStandardMaterial
            color="#2a2118"
            roughness={0.06}
            metalness={0.15}
            envMapIntensity={1.4}
            transparent
            opacity={0.88}
          />
        </mesh>
      ))}
    </group>
  )
}
