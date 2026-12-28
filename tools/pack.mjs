// Makes the body file smaller without losing anything: each number becomes the difference from the one `step` places before it,
// numbers of one kind sit together, and big numbers are split into a list for each byte. `unpack` in src/body.js undoes it.
export function packed(head, parts) {
  const out = [Buffer.from(head)]
  for (const [list, step] of parts) {
    const size = list.BYTES_PER_ELEMENT, wide = 2 ** (8 * size), diff = Array.from(list, (x, i) => (((x - (i < step ? 0 : list[i - step])) % wide) + wide) % wide)
    // Small steps up and down both become small numbers.
    const folded = diff.map((x) => (x < wide / 2 ? 2 * x : 2 * (wide - x) - 1))
    for (let b = 0; b < size; b++) for (let s = 0; s < step; s++) out.push(Buffer.from(folded.filter((_, i) => i % step === s).map((x) => Math.floor(x / 256 ** b) % 256)))
  }
  return Buffer.concat(out)
}
