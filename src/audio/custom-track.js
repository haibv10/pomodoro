const DB_NAME = 'pomo';
const STORE = 'f';
const KEY = 'amb';

export const customTrack = { url: '', name: '' };

function withStore(mode, action) {
  return new Promise((resolve, reject) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const transaction = request.result.transaction(STORE, mode);
        const query = action(transaction.objectStore(STORE));
        transaction.oncomplete = () => resolve(query.result);
        transaction.onerror = () => reject(transaction.error);
      };
    } catch (error) {
      reject(error);
    }
  });
}

export function setCustomTrack(file, persist) {
  if (customTrack.url) URL.revokeObjectURL(customTrack.url);
  customTrack.url = URL.createObjectURL(file);
  customTrack.name = file.name || 'File của bạn';
  if (persist) withStore('readwrite', (store) => store.put(file, KEY)).catch(() => {});
}

export function loadCustomTrack() {
  return withStore('readonly', (store) => store.get(KEY))
    .then((file) => {
      if (file) setCustomTrack(file, false);
      return Boolean(file);
    })
    .catch(() => false);
}
