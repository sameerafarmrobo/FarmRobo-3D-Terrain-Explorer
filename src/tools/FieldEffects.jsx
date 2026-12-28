import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { simControls, useStore } from '../sim/simStore.js'
import { debris, mist, stepFieldWork, strip, STRIP_COLUMNS } from './fieldWork.js'
import { soilColor } from './toolWork.js'

// ---- Worked soil -----------------------------------------------------------------------

function stripGeometry() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(strip.position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(strip.normal, 3))
  g.setAttribute('color', new THREE.BufferAttribute(strip.color, 4))
  const n = STRIP_COLUMNS
  const index = new Uint32Array(strip.segments * (n - 1) * 6)
  let k = 0
  for (let s = 0; s < strip.segments; s++) {
    for (let c = 0; c < n - 1; c++) {
      const a = s * 2 * n + c
      index.set([a, a + 1, a + n, a + 1, a + n + 1, a + n], k)
      k += 6
    }
  }
  g.setIndex(new THREE.BufferAttribute(index, 1))
  g.setDrawRange(0, 0)
  return g
}

function WorkedSoil() {
  const geometry = useMemo(() => stripGeometry(), [])
  const seen = useRef(0)
  useEffect(() => () => geometry.dispose(), [geometry])

  useFrame(() => {
    if (seen.current === strip.written) return
    if (strip.written < seen.current) seen.current = 0 // cleared
    for (let w = Math.max(seen.current, strip.written - strip.segments); w < strip.written; w++) {
      const s = w % strip.segments
      for (const attribute of Object.values(geometry.attributes)) {
        const size = 2 * STRIP_COLUMNS * attribute.itemSize
        attribute.addUpdateRange(s * size, size)
        attribute.needsUpdate = true
      }
    }
    seen.current = strip.written
    geometry.setDrawRange(0, Math.min(strip.written, strip.segments) * (STRIP_COLUMNS - 1) * 6)
  })

  return (
    <mesh name="workedSoil" geometry={geometry} frustumCulled={false} receiveShadow>
      <meshStandardMaterial
        vertexColors
        transparent
        depthWrite={false}
        roughness={0.95}
        envMapIntensity={0.5}
        side={THREE.DoubleSide}
        polygonOffset
        polygonOffsetFactor={-4}
        polygonOffsetUnits={-4}
      />
    </mesh>
  )
}

// ---- Loose pieces ----------------------------------------------------------------------

const matrix = new THREE.Matrix4()
const position = new THREE.Vector3()
const rotation = new THREE.Quaternion()
const euler = new THREE.Euler()
const scale = new THREE.Vector3()
const tint = new THREE.Color()

function Pieces({ kind, color, castShadow, children }) {
  const mesh = useRef()
  const pool = debris[kind]

  useFrame(() => {
    const { current: m } = mesh
    m.count = pool.count
    if (!pool.changed.size) return
    for (const i of pool.changed) {
      const p = pool.items[i]
      matrix.compose(position.set(p.x, p.y, p.z), rotation.setFromEuler(euler.set(p.rx, p.ry, p.rz)), scale.setScalar(p.size))
      m.setMatrixAt(i, matrix)
      m.setColorAt(i, tint.copy(color).multiplyScalar(p.tone))
      m.instanceMatrix.addUpdateRange(i * 16, 16)
      m.instanceColor.addUpdateRange(i * 3, 3)
    }
    m.instanceMatrix.needsUpdate = true
    m.instanceColor.needsUpdate = true
    pool.changed.clear()
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, pool.max]} count={0} frustumCulled={false} castShadow={castShadow} receiveShadow>
      {children}
      <meshStandardMaterial roughness={0.9} side={THREE.DoubleSide} />
    </instancedMesh>
  )
}

const SEED = new THREE.Color('#f0c65a')
const CLIPPING = new THREE.Color('#a9a552')

// ---- Mist and dust ---------------------------------------------------------------------

const mistShader = {
  uniforms: { pixels: { value: 1 } },
  vertexShader: /* glsl */ `
    attribute vec4 tint;
    attribute float size;
    uniform float pixels;
    varying vec4 vTint;
    void main() {
      vTint = tint;
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * p;
      gl_PointSize = size * pixels * projectionMatrix[1][1] / -p.z;
    }`,
  fragmentShader: /* glsl */ `
    varying vec4 vTint;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float a = vTint.a * smoothstep(1.0, 0.0, r);
      if (a < 0.004) discard;
      gl_FragColor = vec4(vTint.rgb, a);
      #include <colorspace_fragment>
    }`,
}

function Mist() {
  const points = useRef()
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(mist.position, 3))
    g.setAttribute('tint', new THREE.BufferAttribute(mist.color, 4))
    g.setAttribute('size', new THREE.BufferAttribute(mist.size, 1))
    return g
  }, [])
  const material = useMemo(() => new THREE.ShaderMaterial({ ...mistShader, transparent: true, depthWrite: false }), [])
  useEffect(() => () => {
    geometry.dispose()
    material.dispose()
  }, [geometry, material])

  useFrame(() => {
    points.current.visible = mist.live > 0
    if (!mist.live) return
    points.current.material.uniforms.pixels.value = gl.domElement.height / 2
    for (const a of Object.values(points.current.geometry.attributes)) a.needsUpdate = true
  })
  return <points ref={points} name="mist" geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
}

/** Everything the tools leave in the field. Drawn in world space, so it stays when the robot moves on. */
export default function FieldEffects() {
  const { terrain } = useStore(simControls)
  useFrame((_, dt) => stepFieldWork(Math.min(dt, 0.05)), -2)
  return (
    <group name="fieldEffects">
      <WorkedSoil />
      <Pieces kind="clods" color={soilColor(terrain)} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </Pieces>
      <Pieces kind="seeds" color={SEED}>
        <icosahedronGeometry args={[1, 1]} />
      </Pieces>
      <Pieces kind="clippings" color={CLIPPING}>
        <boxGeometry args={[0.075, 0.003, 0.007]} />
      </Pieces>
      <Mist />
    </group>
  )
}
