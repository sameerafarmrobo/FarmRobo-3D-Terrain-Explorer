// Soil of the fields: physics behaviour and tyre marks.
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
//   stoneRise       optional: height (m) of loose stones that tyres and tracks simply roll over
//   trackMarks      tyre imprint colour/opacity left behind (null = none)

// Soil all three fields share
const FIELD_SOIL = {
  traction: 0.85,
  slipBase: 0.04,
  slipAccelGain: 0.03,
  slipNoise: 0.015,
  slipClimbGain: 0.1,
  sinkBase: 0.008,
  sinkSlipGain: 0.01,
  yawGrip: 0.95,
  lateralDrift: 0,
  stoneRise: 0.045,
  trackMarks: { color: '#2e1d12', opacity: 0.4 },
}

/** Soil of the three fields (src/fields), by field id. */
export const TERRAINS = {
  seeding: { ...FIELD_SOIL, id: 'seeding', label: 'Seeding land', speedFactor: 0.9, slipBase: 0.06, sinkBase: 0.015 },
  stubble: { ...FIELD_SOIL, id: 'stubble', label: 'Stubble field', speedFactor: 0.95, trackMarks: { color: '#4a4122', opacity: 0.3 } },
  crops: { ...FIELD_SOIL, id: 'crops', label: 'Row crops', speedFactor: 0.95 },
}
export const DEFAULT_TERRAIN = 'seeding'
