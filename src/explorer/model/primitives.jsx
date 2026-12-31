import { useMemo } from 'react'
import * as THREE from 'three'
import { logoTexture } from './geometry.js'

// Small building blocks shared by the robot models.


export function Mat({ color, metal = 0.1, rough = 0.6, ...props }) {
  return <meshStandardMaterial color={color} metalness={metal} roughness={rough} side={THREE.DoubleSide} {...props} />
}

export function Box({ size, color, metal, rough, ...props }) {
  return (
    <mesh {...props}>
      <boxGeometry args={size} />
      <Mat color={color} metal={metal} rough={rough} />
    </mesh>
  )
}

export function Cyl({ r, h, r2 = r, seg = 28, color, metal, rough, ...props }) {
  return (
    <mesh {...props}>
      <cylinderGeometry args={[r, r2, h, seg]} />
      <Mat color={color} metal={metal} rough={rough} />
    </mesh>
  )
}

export function Geo({ geometry, color, metal, rough, ...props }) {
  return (
    <mesh geometry={geometry} {...props}>
      <Mat color={color} metal={metal} rough={rough} />
    </mesh>
  )
}

const UP = new THREE.Vector3(0, 1, 0)

/** Straight member between two points: round if `r` is given, else rectangular [thickness, width]. */
export function Beam({ from, to, r, section, ...props }) {
  const a = new THREE.Vector3(...from)
  const dir = new THREE.Vector3(...to).sub(a)
  const len = dir.length()
  const place = {
    position: a.addScaledVector(dir, 0.5).toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()),
  }
  return r ? <Cyl r={r} h={len} seg={16} {...place} {...props} /> : <Box size={[section[0], len, section[1]]} {...place} {...props} />
}

export function Logo({ size, color = '#d3c7ab', ...props }) {
  const map = useMemo(() => logoTexture(color), [color])
  return (
    <mesh {...props} userData={{ noEdges: true }}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={map} transparent alphaTest={0.05} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  )
}
