// Progress photos, kept in this browser only.
const store = (mode, work) => new Promise((resolve, reject) => {
  const open = indexedDB.open('gym-photos', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('photos', { keyPath: 'at' })
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const db = open.result, tx = db.transaction('photos', mode), request = work(tx.objectStore('photos'))
    tx.oncomplete = () => { db.close(); resolve(request.result) }
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error) }
  }
})

export async function addPhoto(file) {
  // Shrunk, so many photos fit. Drawing it again also drops hidden data such as the location.
  const image = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * k); canvas.height = Math.round(image.height * k)
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  await store('readwrite', (s) => s.put({ at: Date.now(), blob }))
}
export const listPhotos = async () => (await store('readonly', (s) => s.getAll())).reverse()
export const removePhoto = (at) => store('readwrite', (s) => s.delete(at))
