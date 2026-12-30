import { createRcHub } from './rcHub.js'

// Remote-control relay as a server of its own, for a simulator on a static host such as Vercel.
// The hosting service adds HTTPS. See "Phone remote control" in README.md.
//
//   PORT             set by the hosting service
//   ALLOWED_ORIGINS  web sites whose simulator may connect, separated by commas; * stands for part of a name

const sites = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean)
  .map((s) => new RegExp(`^${s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+')}$`))
if (!sites.length) {
  console.error('Set ALLOWED_ORIGINS to the address of the simulator, for example https://example.vercel.app')
  process.exit(1)
}

const hub = createRcHub({ online: true })
const server = hub.createOnlineServer(({ headers }) => sites.some((site) => site.test(headers.origin ?? '')))
const port = Number(process.env.PORT) || 5181
server.listen(port, '0.0.0.0', () => console.log(`Remote-control server on port ${port}`))

process.on('SIGTERM', () => {
  hub.close() // tells the simulators, which stop their robots
  setTimeout(() => process.exit(0), 500)
})
