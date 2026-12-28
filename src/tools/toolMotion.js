/**
 * What the fitted tool is doing this frame. Written by ToolMount, read by the tool
 * models for their moving parts. Mutable, not React state: it changes every frame.
 */
export const toolMotion = {
  dt: 0, // s
  step: 0, // m travelled forward this frame (negative in reverse)
  power: 0, // 0..1 drive to rotors and pumps
  engaged: 0, // 0..1; 0 = lifted clear of the ground
}
