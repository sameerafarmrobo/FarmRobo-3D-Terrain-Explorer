import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { MAX_TRACK_MARKS, trackMarks } from '../sim/trackMarks.js'
import { TERRAINS } from '../sim/terrainTypes.js'
import { SIM_ROBOTS } from '../robot/simRobot.js'
import { simControls } from '../sim/simStore.js'

const MARK_LENGTH = 0.13 // along travel
const MARK_WIDTH = 0.95 // of the width of the wheel or track

/** Tyre-tread imprint: dark lug bars on a softer band (alpha), tinted per terrain. */
function createTreadTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.fillRect(4, 0, 56, 64)
  ctx.fillStyle = 'rgba(255,255,255,1)'
  for (let y = 0; y < 64; y += 16) {
    ctx.fillRect(8, y + 2, 22, 7) // staggered lug imprints (chevron-like)
    ctx.fillRect(34, y + 10, 22, 7)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Renders the tyre imprints left behind on sand, mud and grass. */
export default function TrackMarks({ terrain }) {
  const meshRef = useRef()
  const shown = useRef({ written: 0, version: -1 })
  const style = TERRAINS[terrain]?.trackMarks

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1)
    g.rotateX(-Math.PI / 2) // lie flat; local X = travel direction, Z = across the tyre
    return g
  }, [])
  const map = useMemo(() => createTreadTexture(), [])
  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map,
      color: style?.color ?? '#000000',
      opacity: style?.opacity ?? 0,
      transparent: true,
      depthWrite: false,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  }, [map, style])

  useEffect(() => () => material.dispose(), [material])
  useEffect(
    () => () => {
      geometry.dispose()
      map.dispose()
    },
    [geometry, map],
  )

  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const qHeading = useMemo(() => new THREE.Quaternion(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const n = useMemo(() => new THREE.Vector3(), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const s = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const seen = shown.current
    if (seen.version !== trackMarks.version) {
      seen.version = trackMarks.version
      seen.written = 0
      mesh.count = 0
    }
    if (seen.written === trackMarks.written) return
    // Write only the marks added since last frame (ring buffer).
    const from = Math.max(seen.written, trackMarks.written - MAX_TRACK_MARKS)
    const d = trackMarks.data
    s.set(MARK_LENGTH, 1, SIM_ROBOTS[simControls.get().robot].wheelWidth * MARK_WIDTH)
    for (let w = from; w < trackMarks.written; w++) {
      const slot = w % MAX_TRACK_MARKS
      const i = slot * 7
      p.set(d[i], d[i + 1], d[i + 2])
      n.set(d[i + 3], d[i + 4], d[i + 5])
      // Align with the ground normal, then turn to the travel heading.
      q.setFromUnitVectors(up, n)
      qHeading.setFromAxisAngle(up, d[i + 6])
      q.multiply(qHeading)
      m.compose(p, q, s)
      mesh.setMatrixAt(slot, m)
    }
    seen.written = trackMarks.written
    mesh.count = Math.min(trackMarks.written, MAX_TRACK_MARKS)
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, undefined, MAX_TRACK_MARKS]}
      material={material}
      visible={!!style}
      frustumCulled={false}
      receiveShadow
    />
  )
}
