import { useEffect, useState } from 'react'
import { cutShare } from './grassField.js'
import { coveredArea } from './mowing.js'

const read = () => ({ area: coveredArea().toFixed(1), cut: Math.round(cutShare('stubble') * 100) })

/** Live result of the mower: ground covered, and how much of the standing stubble is cut. */
export default function MowerProgress() {
  const [{ area, cut }, setState] = useState(read)
  useEffect(() => {
    const id = setInterval(() => setState((old) => {
      const now = read()
      return now.area === old.area && now.cut === old.cut ? old : now
    }), 250)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="tool-settings mow-progress">
      <div><span>Area mown</span><output>{area} m²</output></div>
      <div><span>Stubble cut</span><output>{cut}%</output></div>
      <progress max="100" value={cut} aria-label="Stubble cut" />
    </div>
  )
}
