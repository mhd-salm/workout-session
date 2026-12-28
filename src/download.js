// Fetches the 3D person's file. Figures.jsx starts it together with the 3D code, so one does not wait for the other.
import file from './body.bin?url'

let waiting = null
export function startBody() {
  if (!waiting) { waiting = fetch(file); waiting.catch(() => { waiting = null }) }
  return waiting
}
export const forgetBody = () => { waiting = null }
