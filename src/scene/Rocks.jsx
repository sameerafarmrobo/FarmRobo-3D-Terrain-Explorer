import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { simControls, useStore } from '../sim/simStore.js'
import { getRockGeometries, getRockLayout, ROCK_COLORS } from './rocks/rockField.js'

/**
 * Renders every rock from the shared rock field. The same geometry and
 * placement are used by the physics, so what you see is what wheels hit.
 * Each terrain type has its own rock layout; the test path is cleared while a tool is fitted.
 */
export default function Rocks({ terrain = 'rock' }) {
  const geometries = getRockGeometries() // shared singletons: not disposed here
  const rocks = getRockLayout(terrain, useStore(simControls).pathCleared)
  const materials = useMemo(
    () =>
      ROCK_COLORS.map(
        (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0.02, flatShading: true }),
      ),
    [],
  )

  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])

  return (
    <group name="rocks">
      {rocks.map((rock) => (
        <mesh
          key={rock.id}
          geometry={geometries[rock.variant]}
          material={materials[rock.color]}
          position={rock.position}
          rotation={rock.rotation}
          scale={rock.scale}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  )
}
