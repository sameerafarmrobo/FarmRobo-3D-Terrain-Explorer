import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import './inspect.css'
import Robot from '../robot/Robot.jsx'
import { simControls, useStore } from '../sim/simStore.js'
import { componentOf, findComponents } from '../robot/robotComponents.js'
import ViewController from '../explorer/scene/ViewController.jsx'
import ComponentExplorer from './ComponentExplorer.jsx'
import { hoverComponent, SMALL_SCREEN, toggleComponent } from './inspectStore.js'

const ON_FLAT_GROUND = { position: [0, 0, 0], rotation: [0, 0, 0, 'YZX'] }
// Space taken by the panels (px); keep in step with inspect.css.
const INSETS = { top: 64, right: 0, bottom: 76, left: 256 }
const INSETS_SMALL = { top: 56, right: 0, bottom: 366, left: 0 }
const small = window.matchMedia(SMALL_SCREEN)
const watchSmall = (onChange) => {
  small.addEventListener('change', onChange)
  return () => small.removeEventListener('change', onChange)
}

const CAMERA_VIEWS = [
  ['front', 'Front'],
  ['rear', 'Back'],
  ['left', 'Left'],
  ['right', 'Right'],
  ['top', 'Top'],
  ['iso', 'Isometric'],
]

/** The simulator's robot on a plain floor. Reports its model and size once mounted. */
function InspectedRobot({ id, onReady }) {
  const robot = useRef()
  const found = useRef(new Map())

  useLayoutEffect(() => {
    const { root } = robot.current
    root.updateWorldMatrix(true, true)
    found.current = findComponents(root)
    onReady({ components: found.current, bounds: new THREE.Box3().setFromObject(root) })
  }, [onReady])

  return (
    <group
      onPointerMove={(e) => {
        e.stopPropagation()
        if (!e.buttons) hoverComponent(componentOf(e.object, found.current)) // not while dragging the camera
      }}
      onPointerOut={() => hoverComponent(null)}
      onClick={(e) => {
        e.stopPropagation()
        const id = componentOf(e.object, found.current)
        if (id && e.delta < 5) toggleComponent(id)
      }}
    >
      <Robot id={id} ref={robot} fixedPose={ON_FLAT_GROUND} />
    </group>
  )
}

function Studio() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#8f9a94', 1.1]} />
      <directionalLight
        position={[3, 6, 4]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-4, 3, -4]} intensity={0.9} />
      <Environment resolution={128} frames={1} environmentIntensity={0.7}>
        <color attach="background" args={['#cfd6d3']} />
        <Lightformer intensity={2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
        <Lightformer intensity={1.2} position={[6, 2, 3]} scale={[4, 4, 1]} target={[0, 0, 0]} />
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <shadowMaterial opacity={0.28} />
      </mesh>
    </>
  )
}

/** Dedicated inspection view of the chosen robot: camera presets, zoom, rotate, pan and the Component Explorer. */
export default function RobotView() {
  const { robot } = useStore(simControls)
  return <RobotStudio key={robot} robotId={robot} />
}

function RobotStudio({ robotId }) {
  const [model, setModel] = useState(null)
  const [view, setView] = useState('iso') // null after the user moves the camera
  const [dragMode, setDragMode] = useState('rotate')
  const insets = useSyncExternalStore(watchSmall, () => small.matches) ? INSETS_SMALL : INSETS
  const camera = useRef(null)
  const leavePreset = useCallback(() => setView(null), [])

  const show = (id) => {
    setView(id)
    camera.current?.goTo(id)
  }
  const zoomTo = (id) => {
    const box = new THREE.Box3()
    for (const node of model?.components.get(id) ?? []) box.expandByObject(node)
    if (box.isEmpty()) return
    setView(null)
    camera.current?.focus(box)
  }

  return (
    <div className="robot-view">
      <div className="robot-stage">
        <Canvas
          shadows={{ type: THREE.PCFShadowMap }}
          dpr={[1, 2]}
          resize={{ debounce: 0 }}
          gl={{ antialias: true, alpha: true }}
          camera={{ fov: 28, near: 0.05, far: 60 }}
        >
          <Studio />
          <InspectedRobot id={robotId} onReady={setModel} />
          {model && (
            <ViewController
              ref={camera}
              view={view}
              bounds={model.bounds}
              insets={insets}
              minDistance={0.5}
              enablePan
              dragMode={dragMode}
              onUserMove={leavePreset}
            />
          )}
        </Canvas>
      </div>

      <ComponentExplorer onZoomTo={zoomTo} />

      <footer className="hud-panel robot-bar">
        <div className="segmented" role="group" aria-label="Camera view">
          {CAMERA_VIEWS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} className={view === id ? 'active' : ''} onClick={() => show(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Drag to">
          {[['rotate', 'Rotate'], ['pan', 'Pan']].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={dragMode === id} className={dragMode === id ? 'active' : ''} onClick={() => setDragMode(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="ctl-group">
          <button type="button" className="btn btn-ghost" aria-label="Zoom out" onClick={() => camera.current?.zoom(1.25)}>−</button>
          <button type="button" className="btn btn-ghost" aria-label="Zoom in" onClick={() => camera.current?.zoom(0.8)}>+</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setDragMode('rotate'); show('iso') }}>Reset View</button>
        </div>
      </footer>
    </div>
  )
}
