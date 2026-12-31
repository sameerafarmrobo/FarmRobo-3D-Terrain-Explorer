import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import Lighting from './Lighting.jsx'
import { FOG_COLOR } from './sceneConfig.js'
import CameraRig from './CameraRig.jsx'
import Ground from './Ground.jsx'
import Rocks from './Rocks.jsx'
import Vegetation from './Vegetation.jsx'
import CourseMarkers from './CourseMarkers.jsx'
import Puddles from './Puddles.jsx'
import TrackMarks from './TrackMarks.jsx'
import FieldEffects from '../tools/FieldEffects.jsx'
import StubbleStrip from '../tools/StubbleStrip.jsx'
import ToolCamera from '../tools/ToolCamera.jsx'
import RobotController from '../sim/RobotController.jsx'
import { placeOnTerrain } from '../robot/placeOnTerrain.js'
import { COURSE } from '../sim/obstacleCourse.js'
import FieldWorld from '../fields/FieldWorld.jsx'
import { isField } from '../fields/fieldSetup.js'
import { simControls, useStore } from '../sim/simStore.js'

// Initial view: ahead and to the left of the robot at the course start, looking
// back at it, so the rocks it approaches sit between the robot and the camera.
const { x: SX, z: SZ, yaw: SYAW } = COURSE.start
const startY = placeOnTerrain(SX, SZ, SYAW).position[1]
const CAMERA_START = [SX + 4.6, startY + 2.3, SZ - 4.4]
const CAMERA_TARGET = [SX, startY + 0.65, SZ] // stable reference: OrbitControls must not be re-targeted on re-render

/** Everything that depends on the selected terrain type. */
function World() {
  const { terrain } = useStore(simControls)
  if (isField(terrain)) return <FieldWorld terrain={terrain} />
  return (
    <>
      <Ground terrain={terrain} />
      <Rocks terrain={terrain} />
      <Vegetation terrain={terrain} />
      {terrain === 'mud' && <Puddles />}
      <TrackMarks terrain={terrain} />
      <CourseMarkers terrain={terrain} />
    </>
  )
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
      <StubbleStrip />
      <FieldEffects />
      <RobotController />
      <CameraRig controlsRef={controlsRef} target={CAMERA_TARGET} />
      <ToolCamera />
    </Canvas>
  )
}
