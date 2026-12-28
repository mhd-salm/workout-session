// Phones only play sound once a tap has started it, so buttons call `unlockSound` first.
let ctx, muted = false
export const mute = (off) => { muted = off }
// By default the browser decides. `playback` is heard with the silent switch on, but can pause music. Only Safari has it.
export const canBeLoud = () => 'audioSession' in navigator
export const loud = (on) => { if (canBeLoud()) navigator.audioSession.type = on ? 'playback' : 'auto' }
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    ctx.resume()
  } catch { /* sound is optional */ }
}

export function beep(pitch = 880, length = 0.35) {
  if (!ctx || muted) return
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    gain.gain.value = 0.15
    osc.frequency.value = pitch
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + length)
  } catch { /* sound is optional */ }
}

// Says a line out loud with the device's own voice, replacing one still being said.
export function speak(text) {
  try {
    speechSynthesis.cancel()
    if (!text) return
    const line = new SpeechSynthesisUtterance(text)
    line.lang = 'en-GB'
    speechSynthesis.speak(line)
  } catch { /* sound is optional */ }
}
