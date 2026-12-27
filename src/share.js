// A workout as text to send to someone, and the whole log as a spreadsheet.
import { DEFAULT_KG, loadText } from './plan.js'
import { volume } from './stats.js'
import { countDone, fromKey, sessionDone } from './store.js'

const logged = (s, lib) => Object.entries(s.sets).filter(([id, sets]) => countDone(sets) && lib.exercise(id)).map(([id, sets]) => ({ ex: lib.exercise(id), sets, kg: s.kg?.[id] ?? DEFAULT_KG }))
// Under five minutes means the sets were ticked off afterwards, so that says nothing.
export const minutesSpent = (s) => (s?.spent >= 300 ? Math.round(s.spent / 60) : 0)

export function summary(data, lib, key) {
  const s = data.sessions[key], kg = Math.round(volume(data, lib, key)), sets = sessionDone(s), min = minutesSpent(s)
  return [
    `${lib.workout(s.workoutId)?.name ?? 'Workout'}, ${fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`,
    [`${sets} ${sets === 1 ? 'set' : 'sets'}`, kg && `${kg.toLocaleString('en-GB')} kg lifted`, min && `about ${min} min`].filter(Boolean).join(', '),
    '',
    ...logged(s, lib).map(({ ex, sets, kg }) => `${ex.name}: ${sets.filter((r) => r != null).join(', ')} ${ex.unit === 'sec' ? 'sec' : 'reps'}${ex.load === 'body' ? '' : ` with ${loadText({ ...ex, kg })}`}`),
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

const cell = (x) => (/[",\r\n]/.test(x) ? `"${String(x).replaceAll('"', '""')}"` : x)
// One row for each set. The mark at the start makes Excel read accents correctly.
export function spreadsheet(data, lib) {
  const rows = [['Date', 'Workout', 'Exercise', 'Set', 'Reps', 'Seconds', 'Weight of one dumbbell (kg)', 'Dumbbells', 'Each side', 'Felt', 'Workout note']]
  for (const key of Object.keys(data.sessions).sort()) {
    const s = data.sessions[key]
    for (const { ex, sets, kg } of logged(s, lib)) sets.forEach((r, i) => {
      if (r != null) rows.push([key, lib.workout(s.workoutId)?.name ?? '', ex.name, i + 1, ex.unit === 'sec' ? '' : r, ex.unit === 'sec' ? r : '', ex.load === 'body' ? '' : kg, { pair: 2, single: 1, body: 0 }[ex.load], ex.side ? 'yes' : 'no', s.feel?.[ex.id] ?? s.rate ?? '', s.note ?? ''])
    })
  }
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
