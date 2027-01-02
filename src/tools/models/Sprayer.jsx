import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import {
  armRotation, barEnd, barEndDirection, MODEL_URL, MOUNT, NOZZLES, nozzlePoint, PORTS, sprayerPose, stepSprayer,
} from '../htpSprayer.js'
import { FERRULE, onPump, pressureHose, suctionHoses } from '../sprayerHoses.js'
import { takeApart } from '../pumpUnit.js'
import { once, pieces, TOOL_COLORS as C } from '../buildGeometry.js'
import Parts from '../Parts.jsx'
import { toolMotion } from '../toolMotion.js'

useGLTF.preload(MODEL_URL, false, false)

const SIDES = [1, -1]
const UP = new THREE.Vector3(0, 1, 0)
const PRESSURE_RADIUS = 0.0085
const SUCTION_RADIUS = 0.0135

const hoseGeometry = (points, radius, segments) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'centripetal'), segments, radius, 10)

/** Crimped steel fitting with its hex nut, along +Y from the connection. */
const ferrule = once(() =>
  pieces()
    .cyl(0.0135, 0.018, [0, 0.009, 0], 'y', C.steel, { finish: 'metal', seg: 6 })
    .cyl(0.0105, 0.012, [0, 0.022, 0], 'y', C.steel, { finish: 'metal' })
    .cyl(0.0125, FERRULE - 0.02, [0, 0.02 + (FERRULE - 0.02) / 2, 0], 'y', C.steel, { finish: 'metal' })
    .build(),
)

const pumpClamp = once(() => pieces().cyl(0.0155, 0.012, [0, 0, -0.02], 'z', C.steel, { finish: 'metal' }).build())
const filterClamps = once(() => {
  const p = pieces()
  for (const [[x, y, z], axis, d] of [[PORTS.filterIn, 'x', 0.02], [PORTS.filterOut, 'x', -0.02]]) {
    p.cyl(0.0155, 0.012, [x + d, y, z], axis, C.steel, { finish: 'metal' })
  }
  return p.build()
})

/** Clear hose with its reinforcing spiral. */
const clearHose = once(() => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const g = canvas.getContext('2d')
  g.fillStyle = '#cdd4d3'
  g.fillRect(0, 0, 32, 32)
  g.strokeStyle = '#8d9797'
  g.lineWidth = 7
  for (const x of [-32, 0, 32]) {
    g.beginPath()
    g.moveTo(x, 32)
    g.lineTo(x + 32, 0)
    g.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(75, 1)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map, transparent: true, opacity: 0.86, roughness: 0.3 })
})
const orangeHose = once(() => new THREE.MeshStandardMaterial({ color: '#f0a00c', roughness: 0.5 }))

/** Dense water just below a nozzle: a cone that fades out where the drops take over (toolWork.js). */
const CONE = 0.34
const cone = once(() => new THREE.ConeGeometry(0.13, CONE, 24, 1, true).scale(0.45, 1, 1).translate(0, -CONE / 2, 0))
const water = once(() => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { flow: { value: 0 }, time: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float flow;
    uniform float time;
    varying vec2 vUv;
    void main() {
      float down = 1.0 - vUv.y;
      float streaks = 0.6 + 0.4 * sin(vUv.x * 150.0 + sin(down * 9.0 - time * 31.0) * 1.5);
      gl_FragColor = vec4(0.9, 0.96, 1.0, flow * 0.55 * streaks * (1.0 - down) * (1.0 - down * 0.4));
    }`,
}))

/**
 * HTP Adjustable Sprayer from the CAD file, with hoses added. `pump`: where the pump unit stands instead of on its
 * bracket on the mast, which is then left out (see r5Carrier()); `feed`: route of the hose from the tank.
 */
export default function Sprayer({ litres, feed, pump }) {
  const { scene } = useGLTF(MODEL_URL, false, false)
  const hoses = useRef([])
  const fittings = useRef([])
  const sheets = useRef()
  const shown = useRef(false)
  const suction = useMemo(() => suctionHoses(litres, feed, pump).map((p) => hoseGeometry(p, SUCTION_RADIUS, 90)), [litres, feed, pump])
  const moved = useRef()

  const nodes = useRef(null)
  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    const node = (name) => scene.getObjectByName(name)
    const lift = node('lift')
    lift.userData.restY ??= lift.position.y
    nodes.current = { lift, booms: [node('boomA'), node('boomB')], clamps: [node('clampA'), node('clampB')] }
  }, [scene])

  // The CAD scene is shared: what is taken out of it is put back
  const apart = !!pump
  useLayoutEffect(() => {
    if (!apart) return
    const body = scene.getObjectByName('body_mesh')
    const whole = body.geometry
    const { frame, pump: unit } = takeApart(body)
    body.geometry = frame
    const mesh = new THREE.Mesh(unit, body.material)
    mesh.name = 'pumpUnit'
    mesh.castShadow = mesh.receiveShadow = true
    for (let o = body; o && o !== scene; o = o.parent) {
      o.updateMatrix()
      mesh.matrix.premultiply(o.matrix)
    }
    mesh.matrixAutoUpdate = false
    const group = moved.current
    group.add(mesh)
    return () => {
      group.remove(mesh)
      body.geometry = whole
    }
  }, [scene, apart])

  useEffect(() => () => suction.forEach((g) => g.dispose()), [suction])
  useEffect(() => {
    shown.current = false // redraw the hoses, their meshes are new
    const meshes = hoses.current
    return () => meshes.forEach((m) => m?.geometry.dispose())
  }, [pump])

  useFrame((_, delta) => {
    const changed = stepSprayer(Math.min(delta, 0.05))
    if (changed || !shown.current) {
      shown.current = true
      const { lift, booms, clamps } = nodes.current
      lift.position.y = lift.userData.restY + sprayerPose.height
      clamps.forEach((c) => { c.rotation.x = sprayerPose.loose * 0.9 })
      SIDES.forEach((side, i) => {
        booms[i].rotation.x = armRotation(side)
        hoses.current[i].geometry.dispose()
        hoses.current[i].geometry = hoseGeometry(pressureHose(side, pump), PRESSURE_RADIUS, 110)
        fittings.current[i].position.set(...barEnd(side))
        fittings.current[i].quaternion.setFromUnitVectors(UP, new THREE.Vector3(...barEndDirection(side)))
      })
      sheets.current.children.forEach((m, i) => {
        m.position.set(...nozzlePoint(NOZZLES[i]))
        m.rotation.x = armRotation(NOZZLES[i].side)
      })
    }
    const { flow, time } = water().uniforms
    flow.value = toolMotion.step >= 0 ? toolMotion.power * toolMotion.engaged : 0
    time.value += toolMotion.dt
    sheets.current.visible = flow.value > 0.02
  })

  return (
    <group position={MOUNT} dispose={null}>
      <primitive object={scene} />
      {suction.map((g, i) => (
        <mesh key={i} name={`suctionHose${i}`} geometry={g} material={clearHose()} castShadow />
      ))}
      <group ref={moved} position={pump?.shift ?? [0, 0, 0]} />
      <Parts of={filterClamps()} />
      <Parts of={pumpClamp()} position={onPump(PORTS.pumpIn, pump)} />
      {SIDES.map((side, i) => (
        <group key={side}>
          <mesh name={`pressureHose${i}`} ref={(m) => { hoses.current[i] = m }} material={orangeHose()} castShadow receiveShadow />
          <Parts of={ferrule()} position={onPump(PORTS.pumpOut[side], pump)} rotation={[-Math.PI / 2, 0, 0]} />
          <group ref={(g) => { fittings.current[i] = g }}><Parts of={ferrule()} /></group>
        </group>
      ))}
      <group ref={sheets} visible={false}>
        {NOZZLES.map(({ side, z }) => (
          <mesh key={`${side}${z}`} geometry={cone()} material={water()} renderOrder={1} />
        ))}
      </group>
    </group>
  )
}
