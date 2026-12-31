import { PropertyBinding } from 'three'

/**
 * Inspectable robot components and the scene-graph nodes that make them up.
 *
 * The UI lists a component only if at least one of its nodes exists in the loaded
 * model. When the CAD model (GLB/GLTF) arrives, either name its nodes as below or
 * add the CAD names to `nodes`; nothing else has to change.
 *
 * `group`: made of parts that are also listed on their own, so it is never picked
 * by clicking the robot.
 */
export const ROBOT_COMPONENTS = [
  { id: 'chassis', label: 'Main Chassis', nodes: ['structure', 'chassis'] },
  { id: 'wheels', label: 'Wheels (all)', nodes: ['wheels'], group: true },
  { id: 'frontLeftWheel', label: 'Front Left Wheel', nodes: ['frontLeft'] },
  { id: 'frontRightWheel', label: 'Front Right Wheel', nodes: ['frontRight'] },
  { id: 'rearLeftWheel', label: 'Rear Left Wheel', nodes: ['rearLeft'] },
  { id: 'rearRightWheel', label: 'Rear Right Wheel', nodes: ['rearRight'] },
  { id: 'suspension', label: 'Suspension', nodes: ['suspension'] },
  { id: 'motors', label: 'Motors', nodes: ['motor'] },
  { id: 'battery', label: 'Battery', nodes: ['battery'] },
  { id: 'power', label: 'Power Unit', nodes: ['power'] },
  { id: 'hydraulics', label: 'Hydraulics', nodes: ['hydraulic'] },
  { id: 'attachment', label: 'Rotavator', nodes: ['attachments'] },
  { id: 'solarPanel', label: 'Solar Panel', nodes: ['solarPanel'] },
  { id: 'sensors', label: 'Sensors (all)', nodes: ['lidar', 'obstacleSensors', 'camera', 'stereoCameras', 'gps', 'gnssAntenna'], group: true },
  { id: 'lidar', label: 'LiDAR', nodes: ['lidar'] },
  { id: 'obstacleSensors', label: 'Obstacle Sensors', nodes: ['obstacleSensors'] },
  { id: 'cameras', label: 'Cameras', nodes: ['camera', 'stereoCameras'] },
  { id: 'gnssAntenna', label: 'GNSS Antennas', nodes: ['gps', 'gnssAntenna'] },
  { id: 'sensorMast', label: 'Sensor Mast', nodes: ['sensorMast'] },
  { id: 'lights', label: 'Lights', nodes: ['headlightLeft', 'headlightRight', 'headlights', 'tailLights'] },
  { id: 'statusBeacon', label: 'Status Beacon', nodes: ['statusBeacon'] },
  { id: 'bumpers', label: 'Bumpers', nodes: ['frontBumper', 'rearBumper'] },
  { id: 'rearHitch', label: 'Rear Hitch', nodes: ['rearHitch'] },
  // R5
  { id: 'hood', label: 'Hood and Decks', nodes: ['hood'] },
  { id: 'tracks', label: 'Tracks (both)', nodes: ['tracks'], group: true },
  { id: 'leftTrack', label: 'Left Track', nodes: ['trackLeft'] },
  { id: 'rightTrack', label: 'Right Track', nodes: ['trackRight'] },
  { id: 'trackFrames', label: 'Track Frames', nodes: ['frames'] },
  { id: 'equipmentBay', label: 'Rear Equipment Bay', nodes: ['bay'] },
  { id: 'emergencyStop', label: 'Emergency Stop', nodes: ['estop'] },
  { id: 'breaker', label: 'Circuit Breaker', nodes: ['breaker'] },
  { id: 'powerSocket', label: 'Power Socket', nodes: ['socket'] },
  { id: 'toolMount', label: 'Front Tool Mount', nodes: ['mount'] },
]

/**
 * Finds the components present in a model.
 * Returns Map(componentId -> root nodes). GLTFLoader rewrites some characters in
 * node names (spaces, dots, ...), so both sides are compared in its rewritten form.
 */
export function findComponents(model) {
  const byName = new Map()
  model.traverse((node) => {
    if (!node.name) return
    const name = PropertyBinding.sanitizeNodeName(node.name)
    if (!byName.has(name)) byName.set(name, node)
  })
  const found = new Map()
  for (const { id, nodes } of ROBOT_COMPONENTS) {
    const present = nodes.map((n) => byName.get(PropertyBinding.sanitizeNodeName(n))).filter(Boolean)
    if (present.length) found.set(id, present)
  }
  return found
}

/** Component that a clicked mesh belongs to (nearest named ancestor), or null. */
export function componentOf(object, found) {
  for (let node = object; node; node = node.parent) {
    for (const { id, group } of ROBOT_COMPONENTS) {
      if (!group && found.get(id)?.includes(node)) return id
    }
  }
  return null
}

/**
 * Meshes of one component. Parts nested inside it that are components themselves
 * (e.g. the headlights inside the chassis) are left out.
 */
export function componentMeshes(id, found) {
  const own = found.get(id) ?? []
  const nested = new Set()
  if (!ROBOT_COMPONENTS.find((c) => c.id === id)?.group) {
    for (const [other, nodes] of found) if (other !== id) nodes.forEach((n) => nested.add(n))
    own.forEach((n) => nested.delete(n))
  }
  const meshes = []
  const visit = (node) => {
    if (nested.has(node)) return
    if (node.isMesh) meshes.push(node)
    node.children.forEach(visit)
  }
  own.forEach(visit)
  return meshes
}
