import { PRESETS, library, loadText, matching } from './plan'
import { target } from './PlanScreen'
import { useInstall } from './install'
import { canBeLoud } from './sound'
import YourData from './YourData'
import { COLOURS, MODES, RESTS, change, countDone, dateKey, sessionDone } from './store'

function Install() {
  const { ask, installed } = useInstall()
  if (installed) return null
  return (
    <section className="panel">
      <h2>Use it like an app</h2>
      <p>Put it on your home screen. It opens full screen, and works without internet after the first visit.</p>
      {ask ? <button className="log" onClick={ask}>Install the app</button> : (
        <ul className="steps">
          <li><b>iPhone or iPad:</b> open this page in Safari, tap Share, then Add to Home Screen.</li>
          <li><b>Android:</b> open the Chrome menu, then Install app or Add to Home screen.</li>
          <li><b>Computer:</b> in Chrome or Edge, use the install icon in the address bar.</li>
        </ul>
      )}
      <p>On an iPhone the installed app starts with an empty log. To bring yours along, export a backup from Your data on this page first, then restore it in the app.</p>
    </section>
  )
}

export default function Settings({ data, setData, lib, cloud }) {
  const set = change(setData)
  // A new weight also applies to anything not started yet today.
  const today = (d, ids, next) => {
    const key = dateKey(new Date()), s = d.sessions[key]
    if (!s?.kg || !ids.some((id) => id in s.kg && !countDone(s.sets[id]))) return {}
    // Written out in full, because a weight that is only missing would come back from another device.
    const now = library({ ...d, ...next }), kg = Object.fromEntries(Object.entries(s.kg).map(([id, was]) => [id, !ids.includes(id) || countDone(s.sets[id]) ? was : now.exercise(id)?.kg ?? was]))
    return { sessions: { ...d.sessions, [key]: { ...s, kg, at: Date.now() } } }
  }
  const weighted = lib.exercises.filter((ex) => ex.load !== 'body')
  const pick = (kg) => set((d) => { const next = { dumbbell: kg, kg: {}, ...(d.owned.length && !d.owned.includes(kg) && { owned: [...d.owned, kg].sort((a, b) => a - b) }) }; return { ...next, ...today(d, weighted.map((ex) => ex.id), next) } })
  const own = (kg) => set((d) => {
    const owned = d.owned.includes(kg) ? d.owned.filter((x) => x !== kg) : [...d.owned, kg].sort((a, b) => a - b)
    return { owned }
  })
  const pickOne = (id, kg) => set((d) => { const next = { kg: { ...d.kg, [id]: kg } }; return { ...next, ...today(d, [id], next) } })
  // Today switches too, unless some of it is already logged.
  const equip = (equipment) => set((d) => {
    const key = dateKey(new Date()), s = d.sessions[key]
    return { equipment, ...(s && !sessionDone(s) && { sessions: { ...d.sessions, [key]: { ...s, workoutId: matching(s.workoutId, equipment), at: Date.now() } } }) }
  })
  const bare = data.equipment === 'none'

  return (
    <>
      <header className="day">
        <h1>Settings</h1>
        <p>Tell the app what you have, and your plan changes to suit it.</p>
      </header>
      <div className="panels">
        <section className="panel">
          <h2>Colours</h2>
          <div className="colours" role="group" aria-label="App colour">
            {COLOURS.map(([id, name]) => <button key={id} data-colour={id} aria-pressed={data.colour === id} onClick={() => set(() => ({ colour: id }))}><i />{name}</button>)}
          </div>
          <div className="feel" role="group" aria-label="Light or dark">
            {MODES.map(([id, name]) => <button key={id} aria-pressed={data.mode === id} onClick={() => set(() => ({ mode: id }))}>{name}</button>)}
          </div>
          <p>Auto follows your phone or computer.</p>
        </section>

        <section className="panel">
          <h2>Rest and sound</h2>
          <div className="feel" role="group" aria-label="Rest between sets">
            <span>Rest between sets</span>
            {RESTS.map(([x, name]) => <button key={x} aria-pressed={data.restLength === x} onClick={() => set(() => ({ restLength: x }))}>{name}</button>)}
          </div>
          <p>Normal suits most people. Longer rests help when a set leaves you out of breath.</p>
          <label className="check"><input type="checkbox" checked={data.sound} onChange={(e) => { const sound = e.target.checked; set(() => ({ sound })) }} /> Beep when a timer ends</label>
          {canBeLoud() && data.sound && <label className="check"><input type="checkbox" checked={data.loud} onChange={(e) => { const loud = e.target.checked; set(() => ({ loud })) }} /> Beep even when the phone is on silent. This may pause your music.</label>}
        </section>

        <section className="panel">
          <h2>Your equipment</h2>
          <div className="gear" role="group" aria-label="Your equipment">
            {[['dumbbells', 'Dumbbells'], ['none', 'No equipment']].map(([id, name]) => <button key={id} aria-pressed={data.equipment === id} onClick={() => equip(id)}>{name}</button>)}
          </div>
          <p>{bare ? 'Five days that work your whole body using only the floor, a wall, a solid door frame and a small towel. A mat makes it more comfortable.' : 'Five days with two dumbbells, plus a few moves with no weight. Some moves also use a sturdy chair.'}</p>
          <p>Changes you make in Plan are kept for each choice.</p>
        </section>

        {!bare && <section className="panel">
          <h2>Dumbbell weight</h2>
          <p>The weight of one dumbbell, in kilograms.</p>
          <div className="presets" role="group" aria-label="Weight of one dumbbell">
            {PRESETS.map((kg) => <button key={kg} aria-pressed={data.dumbbell === kg} aria-label={`${kg} kilograms`} onClick={() => pick(kg)}>{kg}</button>)}
          </div>
          <p>Heavier dumbbells start you on fewer sets and reps. When a weight goes well, the app offers an extra set, and you decide.</p>
          <p><b>Too heavy?</b> If you can't do the lowest number of reps with good form, pick a lighter weight.</p>
        </section>}

        {!bare && <section className="panel">
          <h2>Dumbbells you own</h2>
          <p>Tap every weight you have. The app then only suggests those{data.owned.length ? '' : '. Until you pick some, it may suggest any weight'}.</p>
          <div className="presets" role="group" aria-label="Dumbbells you own">
            {PRESETS.map((kg) => <button key={kg} aria-pressed={data.owned.includes(kg)} aria-label={`I own ${kg} kilograms`} onClick={() => own(kg)}>{kg}</button>)}
          </div>
          {data.owned.length > 0 && !data.owned.includes(data.dumbbell) && <p className="harder now">Your plan uses {data.dumbbell} kg, which is not one of these. Pick your usual weight above.</p>}
        </section>}

        <YourData data={data} setData={setData} lib={lib} cloud={cloud} />
        <Install />

        {!bare && <section className="panel">
          <h2>Each exercise</h2>
          <p>Use a different weight for one exercise. Picking a dumbbell weight sets them all again.</p>
          <ul className="own">
            {weighted.map((ex) => (
              <li key={ex.id}>
                <div><b>{ex.name}</b><span>{target(ex)}</span></div>
                <select aria-label={`Weight for ${ex.name}`} value={ex.kg} onChange={(e) => pickOne(ex.id, +e.target.value)}>
                  {[...new Set([...(data.owned.length ? data.owned : PRESETS), ex.kg])].sort((a, b) => a - b).map((kg) => <option key={kg} value={kg}>{loadText({ ...ex, kg })}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </section>}
      </div>
      <p className="note credit"><small>3D figure: <a href="https://github.com/robin38n/human-muscle-rig" target="_blank" rel="noreferrer">human-muscle-rig</a> © 2026 Robin Neubauer, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, changed for this app. Adapted from <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/" target="_blank" rel="noreferrer">BodyParts3D</a>, © The Database Center for Life Science, licensed under CC Attribution 4.0 International.</small></p>
    </>
  )
}
