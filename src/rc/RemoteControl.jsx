import { useEffect, useRef, useState } from 'react'
import './rc.css'
import { useStore } from '../sim/simStore.js'
import { closeRemote, emergencyStop, isOnline, openRemote, rc, releaseEmergencyStop } from './rcLink.js'
import { qrMatrix } from './qrCode.js'

const STATUS = {
  off: ['', 'Not connected'],
  opening: ['wait', 'Creating a code…'],
  waiting: ['wait', 'Waiting for a phone'],
  connected: ['on', 'Connected'],
  lost: ['off', 'Disconnected'],
  ended: ['off', 'Disconnected'],
  unavailable: ['off', 'Not available'],
}

const ENDED = {
  expired: 'The QR code has expired.',
  phoneLeft: 'The phone has disconnected. The robot has stopped.',
  connectionLost: 'The phone did not come back. The robot has stopped.',
  timeLimit: 'The session time is over.',
  server: 'The remote-control server has stopped.',
}

function QrCode({ url }) {
  const rows = qrMatrix(url)
  const path = rows.flatMap((row, r) => row.map((dark, c) => (dark ? `M${c + 4} ${r + 4}h1v1h-1z` : ''))).join('')
  const size = rows.length + 8
  return (
    <svg className="rc-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code that opens the remote control" shapeRendering="crispEdges">
      <path fill="#fff" d={`M0 0h${size}v${size}h-${size}z`} />
      <path d={path} />
    </svg>
  )
}

function Countdown({ until }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  return <p className="rc-hint">Works once. Expires in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
}

function Waiting({ links, expiresAt }) {
  const [address, setAddress] = useState(links[0]?.address)
  const link = links.find((l) => l.address === address)
  if (!link) return <p>This computer is not on a network. Connect it to the same Wi-Fi as the phone, then create a new code.</p>
  return (
    <>
      <QrCode url={link.url} />
      <p>Scan with the phone camera. {isOnline ? 'The phone can use mobile data or any Wi-Fi.' : 'The phone must be on the same Wi-Fi as this computer.'}</p>
      {links.length > 1 && (
        <label className="rc-network">
          Network
          <select value={address} onChange={(e) => setAddress(e.target.value)}>
            {links.map((l) => (
              <option key={l.address} value={l.address}>{l.name} ({l.address})</option>
            ))}
          </select>
        </label>
      )}
      <Countdown until={expiresAt} />
    </>
  )
}

/** RC button of the simulation controls, with the popup that connects a phone. */
export default function RemoteControl() {
  const { phase, reason, robot, links, expiresAt, armed, estop } = useStore(rc)
  const dialog = useRef(null)
  const [tone, label] = STATUS[phase]
  const active = phase === 'connected' || phase === 'lost'
  const dropped = phase === 'ended' && reason !== 'expired'

  // Out of the way once the phone is there, so the robot can be seen
  useEffect(() => {
    if (phase !== 'connected') return
    const id = setTimeout(() => dialog.current?.close(), 2000)
    return () => clearTimeout(id)
  }, [phase])

  const open = () => {
    dialog.current.showModal()
    if (!active && !estop) openRemote()
  }
  // A code nobody can see any more must not stay valid
  const onClose = () => ['opening', 'waiting', 'ended', 'unavailable'].includes(rc.get().phase) && closeRemote()

  return (
    <>
      <button type="button" className={`btn btn-ghost rc-button ${estop ? 'is-stopped' : ''}`} onClick={open} title="Drive the robot with a phone">
        {phase !== 'off' && <i className={`rc-dot ${tone}`} />}
        RC{estop ? ' · E-stop' : active || dropped ? ` · ${label}` : ''}
      </button>

      <dialog ref={dialog} className="rc-dialog" aria-labelledby="rc-title" onClose={onClose}>
        <header>
          <h2 id="rc-title">Remote control</h2>
          <button type="button" className="btn btn-ghost" aria-label="Close" onClick={() => dialog.current.close()}>✕</button>
        </header>
        {robot && <p className="rc-robot">Robot <strong>{robot.name}</strong> · ID {robot.id}</p>}
        <p className="rc-status" role="status"><i className={`rc-dot ${tone}`} />{label}{phase === 'connected' && (armed ? ' · Armed' : ' · Disarmed')}</p>

        {estop && (
          <div className="rc-stop">
            <p>Emergency stop is on. The robot cannot move.</p>
            <button type="button" className="btn" onClick={releaseEmergencyStop}>Release emergency stop</button>
          </div>
        )}
        {phase === 'opening' && isOnline && <p>If the remote-control server was asleep, this takes about a minute.</p>}
        {phase === 'waiting' && <Waiting links={links} expiresAt={expiresAt} />}
        {phase === 'lost' && <p>The phone lost its connection and the robot has stopped. Waiting for the phone to come back…</p>}
        {phase === 'ended' && <p>{ENDED[reason] ?? 'The session has ended.'}</p>}
        {phase === 'unavailable' && <p>{isOnline ? 'The remote-control server cannot be reached. Try again in a minute.' : 'The remote-control server is not running. Start the simulator with “npm run dev” or “npm run preview”.'}</p>}

        <footer>
          {phase === 'connected' && !estop && <button type="button" className="btn rc-danger" onClick={emergencyStop}>Emergency stop</button>}
          {active && <button type="button" className="btn btn-ghost" onClick={closeRemote}>Disconnect phone</button>}
          {['off', 'ended', 'unavailable'].includes(phase) && <button type="button" className="btn btn-start" onClick={openRemote}>New QR code</button>}
        </footer>
      </dialog>
    </>
  )
}
