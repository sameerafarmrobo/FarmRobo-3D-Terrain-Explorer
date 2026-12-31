import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { SIM_ROBOTS } from '../robot/simRobot.js'
import { livePose, simControls } from '../sim/simStore.js'
import { viewBackOf } from '../tools/toolRegistry.js'
import { tools } from '../tools/toolStore.js'
import { SMALL_SCREEN } from '../inspect/inspectStore.js'

const FOLLOW_SMOOTHING = 4 // 1/s; higher = tighter follow
const desired = new THREE.Vector3()
const delta = new THREE.Vector3()

/**
 * Moves the picture (not the camera) so the orbit target sits in the middle of the area the
 * HUD leaves free: above the control bar and, on small screens, below the stacked panels.
 */
function useFreeAreaCentre() {
  const camera = useThree((s) => s.camera)
  const canvas = useThree((s) => s.gl.domElement)
  const shift = useRef(null)

  useFrame((_, dt) => {
    const bar = document.querySelector('.hud-controls')
    if (!bar) return // Robot View is open
    const view = canvas.getBoundingClientRect()
    const above = window.matchMedia(SMALL_SCREEN).matches && (document.querySelector('.tx') ?? document.querySelector('.tool-settings') ?? document.querySelector('.hud .parts-toggle'))
    const top = above ? above.getBoundingClientRect().bottom - view.top : 0
    const bottom = bar.getBoundingClientRect().top - view.top
    const goal = (view.height - top - bottom) / 2
    const from = shift.current ?? goal
    const next = Math.abs(goal - from) < 0.5 ? goal : from + (goal - from) * (1 - Math.exp(-dt * 10))
    const { view: set } = camera
    if (next === shift.current && set?.fullWidth === view.width && set.fullHeight === view.height) return
    shift.current = next
    camera.setViewOffset(view.width, view.height, 0, next, view.width, view.height)
  }, -2)
}

/**
 * Orbit camera: full 360° rotation, zoom and pan.
 * Polar angle is capped so the camera stays above the ground.
 * Follow mode moves the orbit target and the camera together with the robot,
 * so the user's chosen viewing angle and zoom are kept while it drives.
 */
export default function CameraRig({ target, controlsRef }) {
  const camera = useThree((s) => s.camera)
  useFreeAreaCentre()

  useEffect(() => {
    // Remember the initial view so the HUD "Reset view" button can return to it.
    const id = requestAnimationFrame(() => controlsRef?.current?.saveState())
    return () => cancelAnimationFrame(id)
  }, [controlsRef])

  useFrame((_, dt) => {
    const controls = controlsRef?.current
    if (!controls || !simControls.get().follow) return
    const back = viewBackOf(tools.get().activeId) // keep a fitted tool in the picture
    desired.set(livePose.x - Math.cos(livePose.yaw) * back, livePose.y + SIM_ROBOTS[simControls.get().robot].viewHeight, livePose.z + Math.sin(livePose.yaw) * back)
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * FOLLOW_SMOOTHING)
    delta.subVectors(desired, controls.target).multiplyScalar(k)
    controls.target.add(delta)
    camera.position.add(delta)
  }, -2)

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={target}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.7}
      zoomSpeed={0.9}
      panSpeed={0.8}
      screenSpacePanning={false}
      minDistance={2.2}
      maxDistance={140}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI / 2 - 0.04}
    />
  )
}
