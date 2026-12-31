import { lazy, Suspense, useSyncExternalStore } from 'react'

const App = lazy(() => import('./App.jsx'))
const RobotExplorer = lazy(() => import('./explorer/RobotExplorer.jsx'))

const subscribe = (onChange) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** Two pages, chosen by the URL hash: '#/' terrain simulator, '#/robot' or '#/robot/r5' robot explorer. */
export default function Root() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return (
    <Suspense fallback={null}>
      {hash.startsWith('#/robot') ? (
        <RobotExplorer hash={hash} />
      ) : (
        <App />
      )}
    </Suspense>
  )
}
