// The 3D figures are a big download, so they load when first shown. When that fails, the rest of the app carries on.
import { Component, useEffect, useState } from 'react'
import { startBody } from './download'

export class Catch extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.instead(() => this.setState({ failed: false })) : this.props.children }
}

function onDemand(load, words) {
  let ready = null, waiting = null
  const get = () => (waiting ??= load().then((m) => (ready = m.default)).finally(() => { waiting = null }))
  return function Piece(props) {
    const [Shown, setShown] = useState(() => ready), [failed, setFailed] = useState(false), [tries, setTries] = useState(0)
    useEffect(() => {
      if (Shown) return
      let gone = false
      setFailed(false)
      get().then((C) => { if (!gone) setShown(() => C) }, () => { if (!gone) setFailed(true) })
      return () => { gone = true }
    }, [Shown, tries])
    const sorry = (again) => <div className="demo-loading" role="alert"><p>The 3D figure did not load. Everything else still works.</p><button className="plain" onClick={again}>Try again</button></div>
    if (failed) return sorry(() => setTries(tries + 1))
    if (!Shown) return <div className="demo-loading" role="status">{words}</div>
    return <Catch instead={sorry}><Shown {...props} /></Catch>
  }
}
export const Demo = onDemand(() => { startBody().catch(() => {}); return import('./Demo') }, 'Loading the 3D figure…')
export const BodyMap = onDemand(() => { startBody().catch(() => {}); return import('./BodyMap') }, 'Loading your body map…')
