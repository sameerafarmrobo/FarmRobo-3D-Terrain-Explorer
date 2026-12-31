/** Sticks of the transmitter panel, −1..1. Mutable: they change with every pointer move. */
export const panelSticks = { throttle: 0, turn: 0 }

/** Driver input as from the keyboard: forward and left are positive. */
export const readSticks = () => ({ throttle: panelSticks.throttle, steer: 0 - panelSticks.turn })
