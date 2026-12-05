/**
 * Fotos de productos. Se guardan en IndexedDB (no en localStorage) porque las imágenes
 * pesan mucho y el localStorage del navegador se llena con ~5 MB.
 */
import { useEffect, useState } from 'react';

const DB = 'facturas-fotos';
const STORE = 'photos';

let dbPromise: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise((resolve, reject) => {
        const t = d.transaction(STORE, mode);
        const r = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(r ? r.result : undefined);
        t.onerror = () => reject(t.error);
      })
  );
}

const cache = new Map<string, string | null>();
const EVT = 'product-photo-changed';

export async function getPhoto(id: string): Promise<string | null> {
  if (cache.has(id)) return cache.get(id)!;
  const v = ((await tx<string>('readonly', (s) => s.get(id))) as string | undefined) ?? null;
  cache.set(id, v);
  return v;
}

export async function savePhoto(id: string, dataUrl: string) {
  await tx('readwrite', (s) => s.put(dataUrl, id));
  cache.set(id, dataUrl);
  window.dispatchEvent(new CustomEvent(EVT, { detail: id }));
}

export async function deletePhoto(id: string) {
  await tx('readwrite', (s) => s.delete(id));
  cache.set(id, null);
  window.dispatchEvent(new CustomEvent(EVT, { detail: id }));
}

export async function getAllPhotos(): Promise<Record<string, string>> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const out: Record<string, string> = {};
    const req = d.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (c) {
        out[String(c.key)] = c.value as string;
        c.continue();
      } else resolve(out);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function putAllPhotos(photos: Record<string, string>) {
  for (const [id, url] of Object.entries(photos)) await savePhoto(id, url);
}

/** Devuelve la foto del producto (o null). Se actualiza sola si cambia. */
export function usePhoto(id?: string, enabled = true): string | null {
  const [url, setUrl] = useState<string | null>(id ? (cache.get(id) ?? null) : null);
  useEffect(() => {
    if (!id || !enabled) {
      setUrl(null);
      return;
    }
    let alive = true;
    getPhoto(id).then((v) => alive && setUrl(v));
    const h = (e: Event) => {
      if ((e as CustomEvent).detail === id) getPhoto(id).then((v) => alive && setUrl(v));
    };
    window.addEventListener(EVT, h);
    return () => {
      alive = false;
      window.removeEventListener(EVT, h);
    };
  }, [id, enabled]);
  return url;
}
