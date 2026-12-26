// Phones only play sound once a tap has started it, so buttons call `unlockSound` first.
let ctx
export function unlockSound() {
  try {
    ctx ??= new AudioContext()
    ctx.resume()
  } catch { /* sound is optional */ }
}

export function beep(pitch = 880, length = 0.35) {
  if (!ctx) return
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
