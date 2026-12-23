import { createStore, pauseSim } from '../sim/simStore.js'

export const SMALL_SCREEN = '(max-width: 640px)' // same breakpoint as Hud.css and inspect.css

/** Shared by the component list, both 3D views and the view switch. */
export const inspect = createStore({
  view: 'terrain', // 'terrain' | 'robot'
  available: [], // component ids found in the loaded model
  hoveredId: null,
  selectedId: null,
})

export const hoverComponent = (id) => {
  if (inspect.get().hoveredId !== id) inspect.set({ hoveredId: id })
}
/** Selects a component; selecting it again deselects it. */
export const toggleComponent = (id) => inspect.set((s) => ({ selectedId: s.selectedId === id ? null : id }))
export const clearSelection = () => inspect.set({ selectedId: null })

/** Switches view. The simulation is paused, not reset, while the robot is inspected. */
export function setView(view) {
  if (view === 'robot') pauseSim()
  inspect.set({ view, hoveredId: null })
}
