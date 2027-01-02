import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { getRockGeometries, getRockLayout, ROCK_COLORS } from './rocks/rockField.js'

/**
 * Renders every rock from the shared rock field. The same geometry and
 * placement are used by the physics, so what you see is what wheels hit.
 * The fields are clear unless `obstacles` is switched on in fields/fieldSetup.js.
 */
export default function Rocks({ terrain }) {
  const geometries = getRockGeometries() // shared singletons: not disposed here
  const rocks = getRockLayout(terrain)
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
