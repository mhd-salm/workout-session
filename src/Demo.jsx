import { useContext, useEffect, useRef, useState } from 'react'
import { createFigure } from './figure'
import { MOTION, finishTime, hasReps, motionAt, repLength } from './motion'
import { MISTAKES, POSES } from './poses'
import { Shape } from './shape'
import { NAMES, heatColour, musclesOf, tensionAt } from './tension'

const between = (x, low, high) => Math.min(high, Math.max(low, x))
const PITCH = 11

export default function Demo({ id, name, avoid, brief }) {
  const pose = POSES[id], shape = useContext(Shape)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const stage = useRef(null)
  const canvas = useRef(null)
  const [playing, setPlaying] = useState(!still)
  const [wrong, setWrong] = useState(false)
  const [phase, setPhase] = useState('start')
  const [cue, setCue] = useState('')
  const bars = useRef({})
  const strain = MISTAKES[id]?.mark.some((m) => m === 'lowerBack' || m === 'back' || m === 'hips') ? 1 : 0
  const [full, setFull] = useState(false)
  const [failed, setFailed] = useState(false)
  // Everything that changes every frame lives here, outside React.
  const live = useRef(null)
  live.current ??= {
    seconds: 0, rep: 0, clock: 0, rate: playing ? 1 : 0, goTo: null, wrong: 0, dirty: true, touched: false,
    view: { yaw: pose.view, pitch: PITCH, zoom: 1 }, aim: { yaw: pose.view, pitch: PITCH, zoom: 1 },
  }
  live.current.shape ??= shape
  Object.assign(live.current, { playing, wantWrong: wrong ? 1 : 0 })

  useEffect(() => {
    const l = live.current, length = repLength(id)
    let figure, closed = false
    createFigure(canvas.current, id, l.shape).then(
      (made) => { if (closed) return made.dispose(); figure = l.figure = made; made.reshape(l.shape); l.dirty = true; canvas.current.classList.add('drawn') },
      () => { if (!closed) setFailed(true) })
    // Hanging dumbbells trail behind the hips.
    const drift = Math.sign((pose.b.hip?.[0] ?? 0) - (pose.a.hip?.[0] ?? 0))
    let frame, last = performance.now(), onScreen = true, drawn = 0, slow = 0
    // Rest when scrolled out of view, to save battery.
    const watch = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting })
    watch.observe(canvas.current)

    const tick = (now) => {
      frame = requestAnimationFrame(tick)
      const gone = now - last, dt = Math.min(0.05, gone / 1000)
      last = now
      if (!onScreen || !figure) return
      const glide = (from, to, speed) => Math.abs(to - from) < 0.001 ? to : still ? to : from + (to - from) * (1 - Math.exp(-speed * dt))

      // Speed up and slow down gently instead of freezing.
      l.rate = glide(l.rate, l.playing ? 1 : 0, 9)
      if (l.goTo !== null) {
        // Move through the rep to the position that was asked for.
        l.seconds = glide(l.seconds, l.goTo, 6)
        if (l.seconds === l.goTo) l.goTo = null
        l.dirty = true
      } else if (l.rate > 0) {
        l.seconds += dt * l.rate
        if (l.seconds >= length) { l.seconds -= length; l.rep++ }
      }
      l.clock += dt * l.rate
      if (l.rate > 0) l.dirty = true

      const nextWrong = glide(l.wrong, l.wantWrong, 6)
      if (nextWrong !== l.wrong) { l.wrong = nextWrong; l.dirty = true }
      for (const key of ['yaw', 'pitch', 'zoom']) {
        const next = glide(l.view[key], l.aim[key], 12)
        if (next !== l.view[key]) { l.view[key] = next; l.dirty = true }
      }
      if (!l.dirty) return
      l.dirty = false
      // Under 25 pictures a second for most of the first 60: draw with fewer dots. Long gaps are the page being away.
      if (drawn < 60 && gone < 250) { if (gone > 40) slow++; if (++drawn === 60) { if (slow > 40) figure.ease(); else drawn = slow = 0 } }

      const m = motionAt(id, l.seconds)
      setPhase(m.phase)
      setCue(m.cue)
      // The figure and the bars below it show the same live tension.
      const tension = tensionAt(id, m, MOTION[id].first === 'lift', l.wrong * strain)
      for (const [muscle, el] of Object.entries(bars.current)) if (el) { const v = tension[muscle] ?? 0; el.style.scale = `${v} 1`; el.style.background = heatColour(v) }
      // A slow drift of the camera shows depth, until the person takes over.
      const wander = l.touched ? 0 : 3 * Math.sin(l.clock * 0.45)
      figure.draw(m.t, { ...l.view, yaw: l.view.yaw + wander }, {
        mirrored: !!pose.alternate && l.rep % 2 === 1,
        wrong: l.wrong, breath: m.breath, tension,
        sway: [0.12 * Math.sin(l.clock * 1.1), 0.1 * Math.sin(l.clock * 0.8 + 1)],
        swing: -m.speed * 1.2 * drift * l.rate,
        pulse: 0.5 + 0.5 * Math.sin(l.clock * 5),
      })
    }
    frame = requestAnimationFrame(tick)
    const resize = new ResizeObserver(() => { l.dirty = true })
    resize.observe(canvas.current)
    return () => { cancelAnimationFrame(frame); resize.disconnect(); watch.disconnect(); closed = true; figure?.dispose(); l.figure = null }
  }, [id, pose, still, strain])
  // A new measurement reshapes the figure in place.
  useEffect(() => { const l = live.current; l.shape = shape; l.figure?.reshape(shape); l.dirty = true }, [shape])

  const move = (yaw, pitch = 0) => {
    const l = live.current
    if (!l.touched) {
      l.touched = true
      l.view.yaw = l.aim.yaw = l.view.yaw + 3 * Math.sin(l.clock * 0.45)
    }
    l.aim.yaw += yaw
    l.aim.pitch = between(l.aim.pitch + pitch, 1, 85)
  }
  const zoom = (by) => { const { aim } = live.current; aim.zoom = between(aim.zoom * by, 0.7, 3.5) }
  const look = (yaw, pitch = PITCH) => {
    move(0)
    const { aim } = live.current
    const target = yaw - (pose.a.side ? 90 : 0)
    // Take the short way round.
    aim.yaw += ((((target - aim.yaw) % 360) + 540) % 360) - 180
    aim.pitch = pitch
    aim.zoom = 1
  }
  const jump = (where) => {
    const l = live.current
    l.goTo = where === 'start' ? (l.seconds > repLength(id) / 2 ? repLength(id) - 0.001 : 0) : finishTime(id)
    setPlaying(false)
  }

  // One finger or the mouse turns the figure; two fingers zoom.
  const fingers = useRef(new Map())
  const press = (e) => { fingers.current.set(e.pointerId, [e.clientX, e.clientY]); e.currentTarget.setPointerCapture(e.pointerId) }
  const drag = (e) => {
    const all = fingers.current, before = all.get(e.pointerId)
    if (!before) return
    const spread = () => { const [a, b] = [...all.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }
    const was = all.size === 2 ? spread() : 0
    all.set(e.pointerId, [e.clientX, e.clientY])
    if (all.size === 2) zoom(spread() / Math.max(1, was))
    else move((before[0] - e.clientX) * 0.5, (e.clientY - before[1]) * 0.35)
  }
  const release = (e) => fingers.current.delete(e.pointerId)
  const keys = (e) => {
    const action = { ArrowLeft: () => move(-15), ArrowRight: () => move(15), ArrowUp: () => move(0, 10), ArrowDown: () => move(0, -10), '+': () => zoom(1.25), '=': () => zoom(1.25), '-': () => zoom(0.8) }[e.key]
    if (action) { e.preventDefault(); action() }
  }

  // In full screen the wheel zooms; on the page it keeps scrolling.
  useEffect(() => {
    if (!full) return
    const el = stage.current
    const wheel = (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0012)) }
    const escape = (e) => { if (e.key === 'Escape') setFull(false) }
    el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', escape)
    document.body.style.overflow = 'hidden'
    return () => { el.removeEventListener('wheel', wheel); window.removeEventListener('keydown', escape); document.body.style.overflow = '' }
  }, [full])

  if (failed) return <p className="note">This browser cannot show the 3D figure. The written steps still apply.</p>
  // `brief` leaves only the moving figure, for the guided workout.
  return (
    <figure className={full ? 'demo full' : 'demo'}>
      {MISTAKES[id] && !brief && (
        <div className="demo-form" role="group" aria-label="Which form to show">
          <button aria-pressed={!wrong} onClick={() => setWrong(false)}>✓ Correct form</button>
          <button aria-pressed={wrong} onClick={() => setWrong(true)}>✕ Common mistake</button>
        </div>
      )}
      <div ref={stage} className={wrong ? 'stage wrong' : 'stage'}>
        <canvas ref={canvas} tabIndex={0} role="img"
          aria-label={`3D figure showing ${wrong ? 'the common mistake in' : 'correct form for'} the ${name.toLowerCase()}. Arrow keys turn it, plus and minus zoom.`}
          onPointerDown={press} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onKeyDown={keys} />
        <p className="cue" aria-hidden="true">{wrong ? 'Not like this' : cue}</p>
        <div className="demo-tools">
          <button aria-label="Zoom in" onClick={() => zoom(1.3)}>+</button>
          <button aria-label="Zoom out" onClick={() => zoom(1 / 1.3)}>−</button>
          {!brief && <button aria-label={full ? 'Close full screen' : 'Full screen'} onClick={() => setFull(!full)}>{full ? '✕' : '⛶'}</button>}
        </div>
      </div>
      {wrong && <p className="mistake"><b>Avoid:</b> {avoid}</p>}
      {!brief && <><div className="demo-controls">
        {hasReps(id) && (
          <>
            <button aria-pressed={phase === 'start'} onClick={() => jump('start')}>Start</button>
            <button aria-pressed={phase === 'finish'} onClick={() => jump('finish')}>Finish</button>
          </>
        )}
        <button onClick={() => { live.current.goTo = null; setPlaying(!playing) }}>{playing ? 'Pause' : 'Play'}</button>
      </div>
      <div className="demo-views" role="group" aria-label="View from">
        {[['Front', 90], ['Side', 0], ['Back', -90], ['Above', 0, 80]].map(([label, yaw, pitch]) => (
          <button key={label} onClick={() => look(yaw, pitch)}>{label}</button>
        ))}
      </div>
      <figcaption>
        <b>Muscle tension right now</b>
        <ul className="tension">
          {[...new Set([...musclesOf(id), ...(wrong && strain ? ['lowerBack'] : [])])].map((m) => (
            <li key={m}><span>{NAMES[m]}</span><i><i ref={(el) => { bars.current[m] = el }} /></i></li>
          ))}
        </ul>
        <small>Yellow is light, red is hardest. Estimated from how the move loads your body.</small>
      </figcaption></>}
    </figure>
  )
}
