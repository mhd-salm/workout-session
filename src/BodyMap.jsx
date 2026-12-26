import { useEffect, useRef, useState } from 'react'
import { createFigure } from './figure'

const PLAIN = {}
// The figure standing still in the person's own shape, coloured by how much each muscle has done.
export default function BodyMap({ heat = PLAIN, shape, label }) {
  const canvas = useRef(null), live = useRef({ yaw: 60 })
  const [failed, setFailed] = useState(false)
  const draw = () => live.current.figure?.draw(0, { yaw: live.current.yaw, pitch: 8, zoom: 1.05 }, { tension: live.current.heat })
  useEffect(() => { live.current.heat = heat; draw() }, [heat])
  useEffect(() => { live.current.shape = shape; live.current.figure?.reshape(shape); draw() }, [shape])
  useEffect(() => {
    let closed = false, figure
    const l = live.current, resize = new ResizeObserver(() => draw())
    createFigure(canvas.current, 'bodyMap', l.shape).then((made) => {
      if (closed) return made.dispose()
      figure = l.figure = made
      figure.reshape(l.shape)
      draw()
      canvas.current.classList.add('drawn')
    }, () => { if (!closed) setFailed(true) })
    resize.observe(canvas.current)
    return () => { closed = true; resize.disconnect(); figure?.dispose(); l.figure = null }
  }, [])
  const turn = (yaw) => { live.current.yaw = yaw; draw() }
  if (failed) return <p className="note">This browser cannot show the 3D figure. The numbers below still work.</p>
  return (
    <div className="demo">
      <div className="stage">
        <canvas ref={canvas} role="img" aria-label={label} tabIndex={0}
          onKeyDown={(e) => { const by = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (by) { e.preventDefault(); turn(live.current.yaw + by) } }}
          onPointerDown={(e) => { live.current.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { const l = live.current; if (l.x == null) return; turn(l.yaw + (l.x - e.clientX) * 0.5); l.x = e.clientX }}
          onPointerUp={() => { live.current.x = null }} onPointerCancel={() => { live.current.x = null }} />
      </div>
      <div className="demo-views" role="group" aria-label="View from">
        {[['Front', 75], ['Side', 0], ['Back', -105]].map(([label, yaw]) => <button key={label} onClick={() => turn(yaw)}>{label}</button>)}
      </div>
    </div>
  )
}
