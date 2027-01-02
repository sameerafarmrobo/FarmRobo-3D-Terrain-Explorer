import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import Lighting from './Lighting.jsx'
import { FOG_COLOR } from './sceneConfig.js'
import CameraRig from './CameraRig.jsx'
import FieldEffects from '../tools/FieldEffects.jsx'
import ToolCamera from '../tools/ToolCamera.jsx'
import RobotController from '../sim/RobotController.jsx'
import { DEFAULT_TERRAIN } from '../sim/terrainTypes.js'
import FieldWorld from '../fields/FieldWorld.jsx'
import { fieldHeight } from '../fields/fieldGround.js'
import { fieldLayout } from '../fields/fieldSetup.js'
import { simControls, useStore } from '../sim/simStore.js'

// Initial view: ahead and to the left of the robot at the start of the first field, looking back at it.
const { x: SX, z: SZ } = fieldLayout(DEFAULT_TERRAIN).start
const startY = fieldHeight(DEFAULT_TERRAIN, SX, SZ)
const CAMERA_START = [SX + 4.6, startY + 2.3, SZ - 4.4]
const CAMERA_TARGET = [SX, startY + 0.65, SZ] // stable reference: OrbitControls must not be re-targeted on re-render

function World() {
  const { terrain } = useStore(simControls)
  return <FieldWorld terrain={terrain} />
}

/** `active` = false freezes rendering and the simulation loop but keeps their state. */
export default function TerrainScene({ controlsRef, active = true }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 2]}
      resize={{ debounce: 0 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: CAMERA_START, fov: 42, near: 0.1, far: 2000 }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.95
        scene.background = new THREE.Color(FOG_COLOR)
      }}
    >
      <Lighting />
      <World />
      <FieldEffects />
      <RobotController />
      <CameraRig controlsRef={controlsRef} target={CAMERA_TARGET} />
      <ToolCamera />
    </Canvas>
  )
}
