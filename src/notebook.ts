// Each case owns an IndexedDB database and a localStorage fallback under the same case-specific key.
export function createNotebook<T>(key: string, initial: () => T) {
  let database: Promise<IDBDatabase> | undefined
  let useLocal = false
  function local(update: (state: T) => T) {
    const write = () => {
      const raw = localStorage.getItem(key)
      const old = raw ? (JSON.parse(raw) as T) : initial()
      const next = update(old)
      if (!raw || next !== old) localStorage.setItem(key, JSON.stringify(next))
      return next
    }
    return navigator.locks ? navigator.locks.request(key, write) : write()
  }
  return async function change(update: (state: T) => T): Promise<T> {
    if (useLocal) return local(update)
    if (!database)
      database = new Promise((resolve, reject) => {
        const request = indexedDB.open(key, 1)
        request.onupgradeneeded = () => request.result.createObjectStore('notebook')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    let handle: IDBDatabase
    try {
      handle = await database
    } catch {
      useLocal = true
      return local(update)
    }
    return new Promise((resolve, reject) => {
      const tx = handle.transaction('notebook', 'readwrite')
      const store = tx.objectStore('notebook')
      const request = store.get('state')
      let next: T
      request.onsuccess = () => {
        const old = request.result as T | undefined
        try {
          next = update(old ?? initial())
          if (old === undefined || next !== old) store.put(next, 'state')
        } catch (error) {
          tx.abort()
          reject(error)
        }
      }
      tx.oncomplete = () => resolve(next)
      tx.onabort = () => reject(tx.error ?? Error('本机存档写入失败'))
      tx.onerror = () => reject(tx.error)
    })
  }
}
