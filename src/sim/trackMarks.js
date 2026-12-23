// Ring buffer of tyre imprints left on soft ground. Filled by the simulation
// (RobotController), drawn by scene/TrackMarks.jsx. No React state: it changes every frame.

export const MAX_TRACK_MARKS = 6000
export const TRACK_SPACING = 0.11 // m of wheel travel between imprints

export const trackMarks = {
  // per mark: x, y, z, nx, ny, nz (surface normal), heading
  data: new Float32Array(MAX_TRACK_MARKS * 7),
  written: 0, // total marks ever written (ring index = written % MAX)
  version: 0, // bumped on clear so the renderer can rebuild
}

export function addTrackMark(x, y, z, nx, ny, nz, heading) {
  const i = (trackMarks.written % MAX_TRACK_MARKS) * 7
  const d = trackMarks.data
  d[i] = x
  d[i + 1] = y
  d[i + 2] = z
  d[i + 3] = nx
  d[i + 4] = ny
  d[i + 5] = nz
  d[i + 6] = heading
  trackMarks.written++
}

export function clearTrackMarks() {
  trackMarks.written = 0
  trackMarks.version++
}
