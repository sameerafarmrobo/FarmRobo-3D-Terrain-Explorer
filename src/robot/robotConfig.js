// Shared FarmRobo dimensions (metres). Robot forward direction is +X.
// The next stage (terrain physics) will drive wheel positions from these.

export const ROBOT = {
  wheelRadius: 0.34,
  wheelWidth: 0.22,
  wheelBase: 1.45, // front axle to rear axle (X)
  trackWidth: 1.25, // left wheel centre to right wheel centre (Z)

  chassis: {
    length: 1.7,
    width: 0.78,
    height: 0.34,
    clearance: 0.42, // chassis underside above wheel-contact plane
  },

  colors: {
    body: '#e9ece8',
    accent: '#2f9e4f', // FarmRobo green
    dark: '#23272b',
    metal: '#9aa1a8',
    solar: '#14233f',
    tyre: '#1c1c1c',
    rim: '#c9ced3',
  },
}

/** Wheel mount positions relative to the robot origin (ground contact plane at y = 0). */
export const WHEEL_MOUNTS = [
  { id: 'frontLeft', side: 'left', position: [ROBOT.wheelBase / 2, ROBOT.wheelRadius, -ROBOT.trackWidth / 2] },
  { id: 'frontRight', side: 'right', position: [ROBOT.wheelBase / 2, ROBOT.wheelRadius, ROBOT.trackWidth / 2] },
  { id: 'rearLeft', side: 'left', position: [-ROBOT.wheelBase / 2, ROBOT.wheelRadius, -ROBOT.trackWidth / 2] },
  { id: 'rearRight', side: 'right', position: [-ROBOT.wheelBase / 2, ROBOT.wheelRadius, ROBOT.trackWidth / 2] },
]
