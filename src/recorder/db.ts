/** Recordings waiting to be saved, kept in the extension's own IndexedDB until the person saves or discards them. */
export interface StoredRecording {
  id: string;
  name: string;
  createdAt: number;
  durationMs: number;
  width: number;
  height: number;
  webm: Blob;
  mp4?: Blob;
}

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("everyscreen-recordings", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("recordings", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = run(db.transaction("recordings", mode).objectStore("recordings"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const putRecording = (r: StoredRecording) => tx("readwrite", (s) => s.put(r));
export const getRecording = (id: string) => tx<StoredRecording | undefined>("readonly", (s) => s.get(id));
export const deleteRecording = (id: string) => tx("readwrite", (s) => s.delete(id));
