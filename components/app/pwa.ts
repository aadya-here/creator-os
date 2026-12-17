/** Service worker (offline screen) and the "add to home screen" prompt. */
type InstallEvent = Event & { prompt: () => Promise<void> };

let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function registerPwa() {
  const onPrompt = (e: Event) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    notify();
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  // Production only: a service worker caching dev builds causes confusing stale pages.
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
  return () => window.removeEventListener("beforeinstallprompt", onPrompt);
}

export const installStore = {
  subscribe: (cb: () => void) => {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  canInstall: () => installEvent !== null,
  async install() {
    await installEvent?.prompt();
    installEvent = null;
    notify();
  },
};
