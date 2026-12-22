import { useEffect, useRef, useState } from 'react'
import { createFigure } from './figure'
import { POSES } from './poses'

const MUSCLES = {
  chest: 'chest', triceps: 'triceps', shoulders: 'shoulders', rearShoulders: 'rear shoulders', back: 'back', biceps: 'biceps', forearms: 'forearms',
  quads: 'front thighs', hamstrings: 'back thighs', glutes: 'glutes', innerThighs: 'inner thighs', calves: 'calves', abs: 'abs', obliques: 'side abs',
}
const ease = (x) => x * x * (3 - 2 * x)
// One rep: pause, move, pause, return a little slower.
const REP = 4.4, LOOP = 3
const progress = (s, loop) => loop ? s / LOOP : (s < 0.6 ? 0 : s < 2 ? ease((s - 0.6) / 1.4) : s < 2.6 ? 1 : 1 - ease((s - 2.6) / 1.8))

export default function Demo({ id, name }) {
  const pose = POSES[id]
  const canvas = useRef(null)
  const view = useRef({ yaw: pose.view, seconds: 0, rep: 0, dirty: true })
  const [playing, setPlaying] = useState(() => !pose.hold && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [phase, setPhase] = useState('start')
  const [failed, setFailed] = useState(false)
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    let figure
    try { figure = createFigure(canvas.current, id) } catch { setFailed(true); return }
    let frame, last = performance.now(), onScreen = true
    // Rest when scrolled out of view, to save battery.
    const watch = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting })
    watch.observe(canvas.current)
    const v = view.current
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (playingRef.current && onScreen) {
        v.seconds += dt
        const length = pose.loop ? LOOP : REP
        if (v.seconds >= length) { v.seconds -= length; v.rep++ }
        setPhase(v.seconds < 0.6 ? 'start' : v.seconds >= 2 && v.seconds < 2.6 ? 'finish' : 'moving')
        v.dirty = true
      }
      if (v.dirty) {
        v.dirty = false
        figure.draw(progress(v.seconds, pose.loop), v.yaw, !!pose.alternate && v.rep % 2 === 1)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const resize = new ResizeObserver(() => { v.dirty = true })
    resize.observe(canvas.current)
    return () => { cancelAnimationFrame(frame); resize.disconnect(); watch.disconnect(); figure.dispose() }
  }, [id, pose])

  const turn = (degrees) => { view.current.yaw += degrees; view.current.dirty = true }
  const jump = (where) => {
    Object.assign(view.current, { seconds: where === 'start' ? 0 : 2.2, dirty: true })
    setPhase(where)
    setPlaying(false)
  }
  const dragX = useRef(null)
  const drag = (e) => {
    if (dragX.current === null) return
    turn((dragX.current - e.clientX) * 0.6)
    dragX.current = e.clientX
  }
  const release = () => { dragX.current = null }

  if (failed) return <p className="note">This browser cannot show the 3D figure. The written steps below still apply.</p>
  return (
    <figure className="demo">
      <canvas ref={canvas} tabIndex={0} role="img"
        aria-label={`3D figure showing the ${name.toLowerCase()}. Use the left and right arrow keys to turn it.`}
        onPointerDown={(e) => { dragX.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={drag} onPointerUp={release} onPointerCancel={release}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') turn(-15); if (e.key === 'ArrowRight') turn(15) }} />
      <figcaption><i /> Works your {pose.muscles.map((m) => MUSCLES[m]).join(', ')}. Drag to turn.</figcaption>
      {!pose.hold && (
        <div className="demo-controls">
          {!pose.loop && <button aria-pressed={phase === 'start'} onClick={() => jump('start')}>Start</button>}
          {!pose.loop && <button aria-pressed={phase === 'finish'} onClick={() => jump('finish')}>Finish</button>}
          <button onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
        </div>
      )}
    </figure>
  )
}
