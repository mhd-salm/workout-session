// A calendar file with one repeating event per training day. Works with phone and computer calendars.
import { DAYS } from './plan.js'
import { dateKey, weekday } from './store.js'

const plain = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' ')

export function calendarFile(lib, time, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, ''), start = time.replace(':', '') + '00'
  const events = DAYS.flatMap((_, i) => {
    const w = lib.week[i] === 'rest' ? null : lib.workout(lib.week[i])
    if (!w) return []
    const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((i - weekday(now) + 7) % 7))
    return ['BEGIN:VEVENT', `UID:gym-${i}@workout-session`, `DTSTAMP:${stamp}`, `DTSTART:${dateKey(first).replaceAll('-', '')}T${start}`, 'DURATION:PT1H', 'RRULE:FREQ=WEEKLY',
      `SUMMARY:Workout: ${plain(w.name)}`, `DESCRIPTION:${plain(w.exercises.map((ex) => ex.name).join(', '))}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:Time to train: ${plain(w.name)}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT']
  })
  // Long lines must be folded.
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//workout-session//EN', ...events, 'END:VCALENDAR'].map((l) => l.replace(/(.{60})(?=.)/gu, '$1\r\n ')).join('\r\n') + '\r\n'
}

export function downloadReminders(lib, time) {
  const url = URL.createObjectURL(new Blob([calendarFile(lib, time)], { type: 'text/calendar' })), link = document.createElement('a')
  link.href = url
  link.download = 'workout-reminders.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
