export async function digest(value) {
  const canonical = (x) =>
    Array.isArray(x)
      ? x.map(canonical)
      : x && typeof x === "object"
        ? Object.fromEntries(
            Object.keys(x)
              .sort()
              .map((k) => [k, canonical(x[k])]),
          )
        : x;
  const bytes = new TextEncoder().encode(JSON.stringify(canonical(value)));
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
export class BrowserStore {
  recovered = new WeakMap();
  async open(qa = false) {
    this.db = await new Promise((resolve, reject) => {
      const r = indexedDB.open(
        qa==="009"?"v6-qa-009":qa === "008" ? "v6-qa-008" : qa === true ? "v6-qa-007" : "v6-v1",
        1,
      );
      r.onupgradeneeded = () => r.result.createObjectStore("lives");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return this;
  }
  async read(id) {
    return new Promise((resolve, reject) => {
      const r = this.db
        .transaction("lives")
        .objectStore("lives")
        [id ? "get" : "getAllKeys"](...(id ? [id] : []));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async load(id) {
    const row = await this.read(id);
    if (!row) return null;
    for (const slot of [row.current, row.backup]) {
      if (
        slot &&
        slot.value.lifeId === id &&
        (await digest(slot.value)) === slot.sha
      ) {
        if (slot === row.backup)
          this.recovered.set(slot.value, JSON.stringify(row));
        return slot.value;
      }
    }
    throw Error("存档校验失败");
  }
  async save(s, previous) {
    const current = { value: s, sha: await digest(s) };
    const previousHash = previous ? await digest(previous) : null;
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction("lives", "readwrite"),
        store = tx.objectStore("lives"),
        r = store.get(s.lifeId);
      tx.oncomplete = () => resolve();
      let stale=false;
      tx.onabort = () => reject(stale ? Error("STALE_REVISION") : tx.error || Error("AbortError"));
      r.onsuccess = () => {
        const row = r.result;
        const head = this.recovered.get(previous);
        if (
          head
            ? JSON.stringify(row) !== head
            : (row?.current?.sha ?? null) !== previousHash
        ) {
          stale=true;
          return tx.abort();
        }
        store.put(
          { current, backup: head ? row.backup : row?.current },
          s.lifeId,
        );
      };
    });
  }
}
