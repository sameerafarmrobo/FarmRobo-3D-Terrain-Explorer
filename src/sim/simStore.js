import { useSyncExternalStore } from 'react'
import { VEHICLE_CONFIG } from './vehicleConfig.js'
import { DEFAULT_TERRAIN } from './terrainTypes.js'

// Tiny dependency-free stores shared by the 3D scene and the HUD.

export function createStore(initial) {
  let state = initial
  const listeners = new Set()
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
      listeners.forEach((l) => l())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** User-facing simulation controls. */
export const simControls = createStore({
  running: false, // Start / Pause
  resetCount: 0, // incremented by Reset
  mode: 'course', // 'course' (autopilot on the test path) | 'manual' (keyboard)
  terrain: DEFAULT_TERRAIN, // 'rock' | 'sand' | 'mud' | 'grass'
  steeringMode: VEHICLE_CONFIG.steeringMode, // R1V2 only: the R5 always skid-steers
  speedMode: 'medium', // manual driving: 'slow' | 'medium' | 'high', see speedModes.js
  robot: 'r1v2', // 'r1v2' | 'r5', see src/robot/simRobot.js
  pathCleared: false, // no rocks on and beside the test path: while a tool is fitted, and for the R5
  follow: true, // camera follows the robot
})

/** Live SIMULATION DATA published by the simulation (~10 Hz). Not real robot telemetry. */
export const simTelemetry = createStore({
  status: 'ready',
  blockedBy: null,
  terrain: DEFAULT_TERRAIN,
  speed: 0,
  wheelSpeed: 0,
  slip: 0,
  sink: 0,
  pitchDeg: 0,
  rollDeg: 0,
  distance: 0,
  progress: 0,
  finished: false,
  wheels: [],
})

/** Robot pose updated every frame (mutable, read by the follow camera; not React state). */
export const livePose = { x: 0, y: 0, z: 0, yaw: 0 }

export function useStore(store) {
  return useSyncExternalStore(store.subscribe, store.get)
}

export const startSim = () => simControls.set({ running: true })
/** Somebody takes the wheel, as a press of a drive key does. */
export function driveManually() {
  const c = simControls.get()
  if (c.mode !== 'manual' || !c.running) simControls.set({ mode: 'manual', running: true })
}
export const pauseSim = () => simControls.set({ running: false })
export const resetSim = () => simControls.set((s) => ({ running: false, resetCount: s.resetCount + 1 }))
/** Switch terrain type: stops the simulation and resets the robot to the start on the new surface. */
export const setTerrain = (terrain) =>
  simControls.set((s) => (s.terrain === terrain ? {} : { terrain, running: false, resetCount: s.resetCount + 1 }))
