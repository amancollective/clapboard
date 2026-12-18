// Stores projects and frame images in this browser's IndexedDB, so large
// storyboards fit and nothing is uploaded.

const NAME = 'clapboard';
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('frames')) db.createObjectStore('frames');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result instanceof IDBRequest ? result.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('The browser stopped saving. Its storage may be full.'));
  });
}

export const listProjects = () => tx('projects', 'readonly', (s) => s.getAll());
export const getProject = (id) => tx('projects', 'readonly', (s) => s.get(id));
export const putProject = (p) => tx('projects', 'readwrite', (s) => s.put(p));
export const deleteProject = async (p) => {
  const ids = Object.values(p.shots || {}).flat().map((s) => s.frame).filter(Boolean);
  await tx('frames', 'readwrite', (s) => { for (const id of ids) s.delete(id); });
  await tx('projects', 'readwrite', (s) => s.delete(p.id));
};

export const getFrame = (id) => tx('frames', 'readonly', (s) => s.get(id));
export const putFrame = async (blob, id = (crypto.randomUUID?.() ?? `f${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`)) => {
  await tx('frames', 'readwrite', (s) => s.put(blob, id));
  return id;
};
export const deleteFrame = (id) => tx('frames', 'readwrite', (s) => s.delete(id));

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

// Decoded by hand: the app's security policy doesn't let it fetch data: links.
export function dataURLToBlob(url) {
  const [head, data] = url.split(',');
  const type = head.match(/^data:([^;]+)/)[1];
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}
