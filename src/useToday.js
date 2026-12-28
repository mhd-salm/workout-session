import { useEffect, useState } from 'react'
import { dateKey } from './store'

// Today's date, kept right while the app stays open. `hold` keeps the same day, so something started before midnight stays in one piece.
export function useToday(hold) {
  const [today, setToday] = useState(() => dateKey(new Date()))
  useEffect(() => {
    if (hold) return
    const check = () => setToday(dateKey(new Date()))
    check()
    const id = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [hold])
  return today
}
