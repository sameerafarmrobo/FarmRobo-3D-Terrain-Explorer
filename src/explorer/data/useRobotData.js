import { useEffect, useState } from 'react'
import { loadRobot } from './robotDataSource.js'

/** Loads one robot. Returns { robot, error }; both are null while loading. */
export function useRobotData(robotId) {
  const [state, setState] = useState({ robot: null, error: null })

  useEffect(() => {
    const abort = new AbortController()
    loadRobot(robotId, { signal: abort.signal }).then(
      (robot) => !abort.signal.aborted && setState({ robot, error: null }),
      (error) => !abort.signal.aborted && setState({ robot: null, error }),
    )
    return () => abort.abort()
  }, [robotId])

  return state
}
