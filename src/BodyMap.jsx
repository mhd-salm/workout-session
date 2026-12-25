import { useEffect, useRef, useState } from 'react'
import { createFigure } from './figure'

// The figure standing still, coloured by how much each muscle has done.
export default function BodyMap({ heat }) {
  const canvas = useRef(null), live = useRef({ yaw: 60 })
  const [failed, setFailed] = useState(false)
  const draw = () => live.current.figure?.draw(0, { yaw: live.current.yaw, pitch: 8, zoom: 1.05 }, { tension: live.current.heat })
  useEffect(() => { live.current.heat = heat; draw() }, [heat])
  useEffect(() => {
    let closed = false, figure
    const l = live.current, resize = new ResizeObserver(() => draw())
    createFigure(canvas.current, 'bodyMap').then((made) => {
      if (closed) return made.dispose()
      figure = l.figure = made
      draw()
    }, () => { if (!closed) setFailed(true) })
    resize.observe(canvas.current)
    return () => { closed = true; resize.disconnect(); figure?.dispose(); l.figure = null }
  }, [])
  const turn = (yaw) => { live.current.yaw = yaw; draw() }
  if (failed) return <p className="note">This browser cannot show the 3D body map. The list below still works.</p>
  return (
    <div className="demo">
      <div className="stage">
        <canvas ref={canvas} role="img" aria-label="Body map of the muscles you trained this week. The list below has the same information." tabIndex={0}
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
