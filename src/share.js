// A workout as text to send to someone, and the whole log as a spreadsheet.
import { loadText } from './plan.js'
import { volume } from './stats.js'
import { countDone, fromKey, kgAt, saveFile, sessionDone } from './store.js'

const logged = (s, lib) => Object.entries(s.sets).filter(([id, sets]) => countDone(sets) && lib.exercise(id)).map(([id, sets]) => ({ ex: lib.exercise(id), sets }))
// "10, 10 reps with 2 × 10 kg, then 8 with 2 × 12 kg"
export function setsText(s, ex) {
  const unit = ex.unit === 'sec' ? 'sec' : 'reps', groups = []
  s.sets[ex.id].forEach((r, i) => { if (r == null) return; const kg = kgAt(s, ex.id, i), last = groups.at(-1); if (last && (ex.load === 'body' || last.kg === kg)) last.reps.push(r); else groups.push({ kg, reps: [r] }) })
  return groups.map((g, i) => `${g.reps.join(', ')}${i ? '' : ` ${unit}`}${ex.load === 'body' ? '' : ` with ${loadText({ ...ex, kg: g.kg })}`}`).join(', then ')
}
// Under five minutes means the sets were ticked off afterwards, so that says nothing.
export const minutesSpent = (s) => (s?.spent >= 300 ? Math.round(s.spent / 60) : 0)

export function summary(data, lib, key) {
  const s = data.sessions[key], kg = Math.round(volume(data, lib, key)), sets = sessionDone(s), min = minutesSpent(s)
  return [
    `${lib.workout(s.workoutId)?.name ?? 'Workout'}, ${fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    [`${sets} ${sets === 1 ? 'set' : 'sets'}`, kg && `${kg.toLocaleString('en-GB')} kg lifted`, min && `about ${min} min`].filter(Boolean).join(', '),
    '',
    ...logged(s, lib).map(({ ex }) => `${ex.name}: ${setsText(s, ex)}`),
  ].join('\n')
}

// Opens the phone's share menu, or copies the text where there is none. Gives back what to tell the person.
export async function share(text) {
  try {
    if (navigator.share) { await navigator.share({ text }); return 'Shared.' }
    await navigator.clipboard.writeText(text)
    return 'Copied. Paste it anywhere.'
  } catch (e) { return e?.name === 'AbortError' ? '' : 'Sharing did not work on this device.' }
}

// The same as a picture. Phones open the share menu, computers save it.
export async function picture(data, lib, key) {
  try {
    const s = data.sessions[key], kg = Math.round(volume(data, lib, key)), sets = sessionDone(s), min = minutesSpent(s), all = logged(s, lib), W = 1080, H = 1350
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = canvas.getContext('2d')
    const write = (text, x, y, size, weight = 400, room = W - 2 * x) => { do c.font = `${weight} ${size--}px 'Figtree Variable', system-ui, sans-serif`; while (size > 20 && c.measureText(text).width > room); c.fillText(text, x, y) }
    c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--fill')
    c.fillRect(0, 0, W, H)
    c.fillStyle = '#fff'
    write(fromKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), 80, 140, 40)
    write(lib.workout(s.workoutId)?.name ?? 'Workout', 80, 250, 104, 800)
    const facts = [[sets, sets === 1 ? 'set' : 'sets'], kg && [kg.toLocaleString('en-GB'), 'kg lifted'], min && [min, 'minutes']].filter(Boolean)
    facts.forEach(([n, what], i) => { const x = 80 + i * 310; write(String(n), x, 420, 88, 800, 290); write(what, x, 470, 36, 400, 290) })
    const shown = all.length > 7 ? all.slice(0, 6) : all
    shown.forEach(({ ex }, i) => { write(ex.name, 80, 580 + i * 110, 42, 700); write(setsText(s, ex), 80, 624 + i * 110, 34) })
    if (all.length > shown.length) write(`and ${all.length - shown.length} more`, 80, 580 + shown.length * 110, 38)
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png')), file = new File([blob], `workout-${key}.png`, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return 'Shared.' }
    saveFile(file.name, blob, file.type)
    return 'Saved as a picture.'
  } catch (e) { return e?.name === 'AbortError' ? '' : 'Sharing did not work on this device.' }
}

const cell = (x) => (/[",\r\n]/.test(x) ? `"${String(x).replaceAll('"', '""')}"` : x)
// One row for each set. The mark at the start makes Excel read accents correctly.
export function spreadsheet(data, lib) {
  const rows = [['Date', 'Workout', 'Exercise', 'Set', 'Reps', 'Seconds', 'Weight of one dumbbell (kg)', 'Dumbbells', 'Each side', 'Felt', 'Workout note']]
  for (const key of Object.keys(data.sessions).sort()) {
    const s = data.sessions[key]
    for (const { ex, sets } of logged(s, lib)) sets.forEach((r, i) => {
      if (r != null) rows.push([key, lib.workout(s.workoutId)?.name ?? '', ex.name, i + 1, ex.unit === 'sec' ? '' : r, ex.unit === 'sec' ? r : '', ex.load === 'body' ? '' : kgAt(s, ex.id, i), { pair: 2, single: 1, body: 0 }[ex.load], ex.side ? 'yes' : 'no', s.feel?.[ex.id] ?? s.rate ?? '', s.note ?? ''])
    })
  }
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
