// Undoes `packed` in tools/pack.mjs: numbers stored as steps from the one before, one list for each byte.
export function unpack(bytes, at, Type, count, step) {
  const out = new Type(count), size = Type.BYTES_PER_ELEMENT, each = count / step
  for (let s = 0; s < step; s++) {
    let x = 0
    for (let i = 0; i < each; i++) {
      let v = 0
      for (let b = 0; b < size; b++) v |= bytes[at + (b * step + s) * each + i] << (8 * b)
      x += v & 1 ? -((v + 1) >>> 1) : v >>> 1
      out[i * step + s] = x // wraps round by itself
    }
  }
  return out
}
