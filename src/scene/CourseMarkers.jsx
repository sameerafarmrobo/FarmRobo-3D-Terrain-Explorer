import { getGroundHeight } from './terrain/terrainDetail.js'
import { COURSE } from '../sim/obstacleCourse.js'

const POLE_H = 1.4
const OFFSET_Z = 1.75 // poles stand outside the robot's track

function Gate({ x, color, terrain }) {
  return (
    <group>
      {[-OFFSET_Z, OFFSET_Z].map((z) => {
        const y = getGroundHeight(terrain, x, z)
        return (
          <group key={z} position={[x, y, z]}>
            <mesh position={[0, POLE_H / 2, 0]} castShadow>
              <cylinderGeometry args={[0.025, 0.03, POLE_H, 10]} />
              <meshStandardMaterial color="#e8e8e2" roughness={0.5} />
            </mesh>
            {/* Coloured bands */}
            {[0.35, 0.75].map((h) => (
              <mesh key={h} position={[0, h, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.12, 10]} />
                <meshStandardMaterial color={color} roughness={0.5} />
              </mesh>
            ))}
            {/* Flag */}
            <mesh position={[0.2, POLE_H - 0.13, 0]} castShadow>
              <boxGeometry args={[0.38, 0.24, 0.01]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Start (green) and finish (orange) gates for the test path. */
export default function CourseMarkers({ terrain = 'rock' }) {
  return (
    <group name="course-markers">
      <Gate x={COURSE.start.x} color="#2f9e4f" terrain={terrain} />
      <Gate x={COURSE.finishX} color="#ff8a1f" terrain={terrain} />
    </group>
  )
}
