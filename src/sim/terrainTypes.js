// Selectable terrain types: physics behaviour + visual style.
//
// ⚠ PLACEHOLDERS: wheel–soil interaction values below are illustrative
// assumptions, NOT measured FarmRobo data. Replace them when field tests or
// the design team provide real traction / sinkage figures.
//
// Physics fields
//   speedFactor     motor speed reachable on this surface (rolling resistance), 0..1
//   traction        grip available for accelerating / climbing, 0..1
//   slipBase        steady wheel slip ratio while driving, 0..1
//   slipAccelGain   extra slip per m/s² of acceleration demand
//   slipNoise       random slip fluctuation amplitude (patchy surface)
//   slipClimbGain   extra slip when the tyre climbs a steep contact angle
//   sinkBase        static wheel sinkage into the surface (m)
//   sinkSlipGain    extra sinkage per unit slip (slip-sinkage, digging in) (m)
//   yawGrip         fraction of commanded turn rate achieved (side grip)
//   lateralDrift    sideways sliding (m/s per m/s of speed) on slippery ground
//   rockScatter     density of scattered rocks (1 = Stage 2 rock field)
//   courseRocks     whether the Stage 2 rock-crossing rocks are placed on the path
//   trackMarks      tyre imprint colour/opacity left behind (null = none)

export const TERRAINS = {
  rock: {
    id: 'rock',
    label: 'Rock',
    description: 'Firm soil with rock obstacles (Stage 2 course)',
    speedFactor: 1,
    traction: 1,
    slipBase: 0.02,
    slipAccelGain: 0.01,
    slipNoise: 0.005,
    slipClimbGain: 0.08,
    sinkBase: 0,
    sinkSlipGain: 0,
    yawGrip: 1,
    lateralDrift: 0,
    rockScatter: 1,
    courseRocks: true,
    trackMarks: null,
  },
  sand: {
    id: 'sand',
    label: 'Sand',
    description: 'Loose dry sand: wheels sink, movement is reduced',
    speedFactor: 0.55,
    traction: 0.6,
    slipBase: 0.14,
    slipAccelGain: 0.12,
    slipNoise: 0.03,
    slipClimbGain: 0.25,
    sinkBase: 0.045,
    sinkSlipGain: 0.07,
    yawGrip: 0.75,
    lateralDrift: 0.01,
    rockScatter: 0.25,
    courseRocks: false,
    trackMarks: { color: '#8f744f', opacity: 0.55 },
  },
  mud: {
    id: 'mud',
    label: 'Mud',
    description: 'Wet clay: wheel slip, low traction, slow movement',
    speedFactor: 0.42,
    traction: 0.35,
    slipBase: 0.28,
    slipAccelGain: 0.25,
    slipNoise: 0.14,
    slipClimbGain: 0.4,
    sinkBase: 0.03,
    sinkSlipGain: 0.05,
    yawGrip: 0.55,
    lateralDrift: 0.07,
    rockScatter: 0.15,
    courseRocks: false,
    trackMarks: { color: '#1b130c', opacity: 0.7 },
  },
  grass: {
    id: 'grass',
    label: 'Grass',
    description: 'Pasture: normal movement, mild uneven tussocks',
    speedFactor: 0.95,
    traction: 0.85,
    slipBase: 0.04,
    slipAccelGain: 0.03,
    slipNoise: 0.015,
    slipClimbGain: 0.1,
    sinkBase: 0.008,
    sinkSlipGain: 0.01,
    yawGrip: 0.95,
    lateralDrift: 0,
    rockScatter: 0.3,
    courseRocks: false,
    trackMarks: { color: '#33501f', opacity: 0.35 },
  },
}

export const TERRAIN_IDS = Object.keys(TERRAINS)
export const DEFAULT_TERRAIN = 'rock'
