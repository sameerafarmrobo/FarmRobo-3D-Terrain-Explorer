import { isField } from '../fields/fieldSetup.js'

const WHEEL_NAMES = { frontLeft: 'front-left', frontRight: 'front-right', rearLeft: 'rear-left', rearRight: 'rear-right' }

/** What the robot is doing, in words. t: simTelemetry */
export function statusText(t) {
  switch (t.status) {
    case 'driving':
      return 'Driving'
    case 'slipping':
      return `${t.tracked ? 'Tracks' : 'Wheels'} slipping · ${(t.slip * 100).toFixed(0)}%`
    case 'climbing': {
      const rocks = [...new Set(t.wheels.filter((w) => w.rockId && w.grounded).map((w) => w.rockId))]
      return `Climbing rock ${rocks.join(' + ')}`
    }
    case 'blocked': {
      const b = t.blockedBy
      if (!b) return 'Blocked'
      if (b.reason === 'wheel') return `Blocked · ${WHEEL_NAMES[b.wheel]} ${t.tracked ? 'track' : 'wheel'} can't climb ${b.rockId ? 'rock ' + b.rockId : 'slope'}`
      if (b.reason === 'chassis') return `Blocked · chassis would hit ${b.rockId ? 'rock ' + b.rockId : 'ground'}`
      return 'Blocked · tilt limit reached'
    }
    case 'finished':
      return isField(t.terrain) ? 'Field complete' : 'Test path complete'
    case 'stopped':
      return 'Stopped'
    default:
      return 'Ready'
  }
}
