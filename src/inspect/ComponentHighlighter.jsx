import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { componentMeshes, findComponents } from '../robot/robotComponents.js'
import { createHighlighter } from './highlight.js'
import { inspect } from './inspectStore.js'

const SELECTED = 1
const HOVERED = 0.65

/**
 * Connects a robot model to the Component Explorer: reports which components the
 * model contains and highlights the hovered and selected ones. Render it inside
 * the component that owns the model, so it mounts once a GLTF has loaded.
 */
export default function ComponentHighlighter({ robotRef }) {
  const invalidate = useThree((s) => s.invalidate)

  useEffect(() => {
    const found = findComponents(robotRef.current)
    const highlighter = createHighlighter()
    inspect.set({ available: [...found.keys()] })

    let last = ''
    const update = () => {
      const { view, ...picked } = inspect.get()
      // The list exists only in Robot View; a selection made there is kept but not shown on the terrain
      const { hoveredId, selectedId } = view === 'robot' ? picked : { hoveredId: null, selectedId: null }
      const key = `${hoveredId}|${selectedId}`
      if (key === last) return
      last = key
      const wanted = new Map()
      const mark = (id, strength) => {
        for (const mesh of componentMeshes(id, found)) wanted.set(mesh, strength)
      }
      mark(hoveredId, HOVERED)
      mark(selectedId, SELECTED) // wins where the two overlap
      highlighter.apply(wanted)
      invalidate()
    }
    update()
    const unsubscribe = inspect.subscribe(update)
    return () => {
      unsubscribe()
      highlighter.dispose()
    }
  }, [robotRef, invalidate])

  return null
}
