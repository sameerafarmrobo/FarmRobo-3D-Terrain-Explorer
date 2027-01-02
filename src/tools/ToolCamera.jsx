import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { livePose, simControls, useStore } from '../sim/simStore.js'
import { tools } from './toolStore.js'

const VIEW_FROM = new THREE.Vector3(-2.6, 1.9, 3.8) // behind, to the robot's right: the sunlit side
const VIEW_FROM_FRONT = new THREE.Vector3(2.5, 1.5, 2.6) // the mower of the R5 is at its front
const DURATION = 1.1 // s
const UP = new THREE.Vector3(0, 1, 0)
const smooth = (t) => t * t * (3 - 2 * t)

/**
 * When a tool is fitted to a bare robot, swings the camera round once so the tool
 * is in view. Stops as soon as the user moves the camera; switching tools leaves it alone.
 */
export default function ToolCamera() {
  const fitted = useStore(tools).activeId !== null
  const controls = useThree((s) => s.controls)
  const move = useRef(null)

  useEffect(() => {
    if (!fitted || !simControls.get().follow) return
    move.current = { t: 0 }
    return () => { move.current = null }
  }, [fitted])

  useEffect(() => {
    if (!controls) return
    const stop = () => { move.current = null }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useFrame(({ camera, size }, dt) => {
    const m = move.current
    if (!m || !controls) return
    if (!m.from) {
      const portrait = size.width < size.height
      const goal = (tools.get().activeId === 'r5Mower' ? VIEW_FROM_FRONT : VIEW_FROM).clone().applyAxisAngle(UP, livePose.yaw).multiplyScalar(portrait ? 1.45 : 1)
      m.from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
      m.to = new THREE.Spherical().setFromVector3(goal)
      m.turn = Math.atan2(Math.sin(m.to.theta - m.from.theta), Math.cos(m.to.theta - m.from.theta))
    }
    m.t = Math.min(1, m.t + Math.min(dt, 0.05) / DURATION)
    const k = smooth(m.t)
    const { lerp } = THREE.MathUtils
    const now = new THREE.Spherical(lerp(m.from.radius, m.to.radius, k), lerp(m.from.phi, m.to.phi, k), m.from.theta + m.turn * k)
    camera.position.setFromSpherical(now).add(controls.target)
    if (m.t === 1) move.current = null
  }, -1.5) // after the follow camera (-2), before OrbitControls (-1)

  return null
}
