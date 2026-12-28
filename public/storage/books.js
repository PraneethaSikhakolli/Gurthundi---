// Chapter text is kept out of the small synchronous study snapshot.
async function transact(mode, fn) {
  const db = await new Promise((resolve, reject) => {
    const r = indexedDB.open("gurthundi.books", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("books", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("books", mode);
      const req = fn(tx.objectStore("books"));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const saveBook = (book) => transact("readwrite", (s) => s.put(book));
export const allBooks = () => transact("readonly", (s) => s.getAll());
export const clearBooks = () => transact("readwrite", (s) => s.clear());
export const deleteBook = (id) => transact("readwrite", (s) => s.delete(id));
