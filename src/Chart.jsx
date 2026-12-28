import { useEffect, useRef, useState } from 'react'
import { fromKey } from './store'

const shortDate = (key) => fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const amount = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 })

// One line over time. `fit` zooms in on the values instead of starting at zero.
export default function LineChart({ points, unit, title, fit }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  const [at, setAt] = useState(null)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  const H = 180, L = 46, R = 14, T = 14, B = 26
  const values = points.map((p) => p.value), high = Math.max(...values), low = Math.min(...values)
  const pad = fit ? Math.max(1, (high - low) * 0.25) : 0
  // Round numbers on the scale: two steps of 1, 2, 2.5 or 5 times a power of ten.
  const from = fit ? Math.max(0, low - pad) : 0, raw = Math.max(1, (fit ? high + pad : high) - from) / 2, ten = 10 ** Math.floor(Math.log10(raw))
  let step = [1, 2, 2.5, 5, 10].map((k) => k * ten).find((k) => k >= raw), bottom = Math.floor(from / step) * step
  if (bottom + 2 * step < high) { step *= 2; bottom = Math.floor(from / step) * step }
  const top = bottom + 2 * step
  const t0 = fromKey(points[0].key).getTime(), span = fromKey(points.at(-1).key).getTime() - t0
  const x = (p) => (span ? L + ((fromKey(p.key).getTime() - t0) / span) * (width - L - R) : (L + width - R) / 2)
  const y = (v) => H - B - ((v - bottom) / (top - bottom)) * (H - T - B)
  const near = (e) => {
    const mx = e.clientX - box.current.getBoundingClientRect().left
    setAt(points.reduce((a, p, i) => (Math.abs(x(p) - mx) < Math.abs(x(points[a]) - mx) ? i : a), 0))
  }
  const p = points[Math.min(at ?? points.length - 1, points.length - 1)]
  return (
    <figure className="chart">
      <figcaption>{title}<b>{amount(p.value)} {unit} <small>{shortDate(p.key)}</small></b></figcaption>
      <div ref={box}>
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={`${title}, from ${amount(points[0].value)} to ${amount(points.at(-1).value)} ${unit}`} onPointerMove={near} onPointerDown={near} onPointerLeave={() => setAt(null)}>
            {[bottom, (bottom + top) / 2, top].map((v) => <g key={v}><line x1={L} x2={width - R} y1={y(v)} y2={y(v)} /><text x={L - 8} y={y(v) + 4} textAnchor="end">{amount(v)}</text></g>)}
            <text x={span ? L : x(points[0])} y={H - 6} textAnchor={span ? 'start' : 'middle'}>{shortDate(points[0].key)}</text>
            {span > 0 && <text x={width - R} y={H - 6} textAnchor="end">{shortDate(points.at(-1).key)}</text>}
            {at !== null && <line className="cross" x1={x(p)} x2={x(p)} y1={T} y2={H - B} />}
            <polyline points={points.map((q) => `${x(q)},${y(q.value)}`).join(' ')} />
            {(points.length < 25 ? points : [p]).map((q) => <circle key={q.key} cx={x(q)} cy={y(q.value)} r={q === p ? 5.5 : 4} />)}
          </svg>
        )}
      </div>
      <details><summary>All numbers</summary><table><tbody>{points.toReversed().map((q) => <tr key={q.key}><td>{shortDate(q.key)}</td><td>{amount(q.value)} {unit}</td></tr>)}</tbody></table></details>
    </figure>
  )
}
