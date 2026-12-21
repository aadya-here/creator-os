/** Stage moves made without internet wait here (on this phone) and are replayed when it's back. */
const KEY = "kolabo-move-queue";
export type Queued = { dealId: string; at: number };
const EMPTY: Queued[] = [];
let cache: Queued[] | null = null;
const subs = new Set<() => void>();

function read(): Queued[] {
  if (cache === null) {
    try { cache = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { cache = []; }
  }
  return cache!;
}
function write(next: Queued[]) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  subs.forEach((s) => s());
}

export const queueStore = {
  subscribe(cb: () => void) {
    subs.add(cb);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; cb(); } };
    window.addEventListener("storage", onStorage);
    return () => { subs.delete(cb); window.removeEventListener("storage", onStorage); };
  },
  get: read,
  server: () => EMPTY,
  push: (dealId: string) => write([...read(), { dealId, at: Date.now() }]),
};

let flushing = false;
/** Replays queued moves in order. Stops at the first network failure; drops moves the server refuses. */
export async function flushQueue(run: (dealId: string) => Promise<{ ok: boolean }>): Promise<boolean> {
  if (flushing) return false;
  flushing = true;
  let did = false;
  try {
    for (const item of [...read()]) {
      try { await run(item.dealId); } catch { break; }
      write(read().filter((q) => q !== item && !(q.dealId === item.dealId && q.at === item.at)));
      did = true;
    }
  } finally { flushing = false; }
  return did;
}
