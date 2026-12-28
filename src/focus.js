import { useEffect, useRef } from 'react'

// Puts the keyboard and screen reader at the start of something that just opened.
export function useFirst(what = 'h2, input, select, button') {
  const box = useRef(null)
  useEffect(() => { box.current?.querySelector(what)?.focus() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return box
}
// Goes on the button that opened it, and brings the focus back there on closing.
export function useReturn(open) {
  const button = useRef(null), was = useRef(open)
  useEffect(() => { if (was.current && !open) button.current?.focus(); was.current = open }, [open])
  return button
}
