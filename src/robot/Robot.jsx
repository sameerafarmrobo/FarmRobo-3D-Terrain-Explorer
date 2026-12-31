import R1Robot from './R1Robot.jsx'
import R5Robot from './R5Robot.jsx'

/** The chosen robot, 'r1v2' or 'r5'. All other props as for R1Robot. */
export default function Robot({ id, ...props }) {
  return id === 'r5' ? <R5Robot {...props} /> : <R1Robot {...props} />
}
