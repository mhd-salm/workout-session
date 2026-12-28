import { useState } from 'react'
import { PRESETS, WEEKS } from './plan'
import { change } from './store'

// Asked once, before the first workout. Everything here can be changed later in Settings and Plan.
export default function Welcome({ data, setData }) {
  const [equipment, setEquipment] = useState(data.equipment), [kg, setKg] = useState(data.dumbbell), [days, setDays] = useState(5), [ill, setIll] = useState(null)
  const set = change(setData)
  const save = () => set(() => ({ welcomed: true, equipment, ...(equipment === 'dumbbells' && { dumbbell: kg }), week: WEEKS.find(([n]) => n === days)[2] }))
  return (
    <section className="panel welcome">
      <h2>Welcome. Set up your workouts</h2>
      <p>Four quick questions. You can change all of this later. Already using the app on another device? Skip this and sign in under Settings.</p>
      <h3>What do you have?</h3>
      <div className="gear" role="group" aria-label="What do you have?">{[['dumbbells', 'Dumbbells'], ['none', 'No equipment']].map(([id, name]) => <button key={id} aria-pressed={equipment === id} onClick={() => setEquipment(id)}>{name}</button>)}</div>
      {equipment === 'dumbbells' && <>
        <h3>How heavy is one dumbbell, in kg?</h3>
        <div className="presets" role="group" aria-label="Weight of one dumbbell">{PRESETS.map((x) => <button key={x} aria-pressed={kg === x} aria-label={`${x} kilograms`} onClick={() => setKg(x)}>{x}</button>)}</div>
      </>}
      <h3>How many days a week?</h3>
      <div className="starts" role="group" aria-label="Training days a week">{WEEKS.map(([n]) => <button key={n} className="plain" aria-pressed={days === n} onClick={() => setDays(n)}>{n} days</button>)}</div>
      <h3>Is any of this true for you?</h3>
      <p>A heart, kidney or metabolic condition such as diabetes. Chest pain, dizziness or unusual breathlessness. A doctor has told you to be careful with exercise.</p>
      <div className="pair" role="group" aria-label="Is any of this true for you?">{[[false, 'No'], [true, 'Yes']].map(([x, name]) => <button key={name} className="plain" aria-pressed={ill === x} onClick={() => setIll(x)}>{name}</button>)}</div>
      {ill && <p className="mistake">Please check with a doctor before you start. This answer is not saved or sent anywhere.</p>}
      <button className="log" onClick={save}>Save and see my workout</button>
      <button className="plain" onClick={() => set(() => ({ welcomed: true }))}>Skip this</button>
    </section>
  )
}
