import { createRcHub } from './rcHub.js'

/** Runs the remote-control relay inside `npm run dev` and `npm run preview`. */
export default function remoteControl() {
  const start = ({ httpServer }) => {
    if (!httpServer) return
    const hub = createRcHub()
    hub.attach(httpServer)
    httpServer.once('close', hub.close)
  }
  return { name: 'farmrobo-remote-control', configureServer: start, configurePreviewServer: start }
}
