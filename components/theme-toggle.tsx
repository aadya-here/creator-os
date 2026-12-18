"use client";

import { useEffect, useState } from "react";

type Choice = "system" | "light" | "dark";
const KEY = "kolabo-theme";
const dark = () => matchMedia("(prefers-color-scheme: dark)");

function apply(choice: Choice) {
  document.documentElement.dataset.theme = choice === "system" ? (dark().matches ? "dark" : "light") : choice;
}

/** System / Light / Dark. The choice lives in localStorage; app/layout.tsx applies it before paint. */
export function ThemeToggle({ labels }: { labels: Record<Choice, string> & { title: string } }) {
  const [choice, setChoice] = useState<Choice | null>(null); // null until mounted, so server and client markup match

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    // Reading localStorage has to wait for mount, so this one setState in an effect is intended.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(saved === "light" || saved === "dark" ? saved : "system");
  }, []);

  useEffect(() => {
    if (choice !== "system") return;
    const mq = dark();
    const follow = () => apply("system");
    mq.addEventListener("change", follow);
    return () => mq.removeEventListener("change", follow);
  }, [choice]);

  const pick = (c: Choice) => {
    if (c === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, c);
    apply(c);
    setChoice(c);
  };

  return (
    <div role="group" aria-label={labels.title} className="flex rounded-full bg-ink/5 p-1 text-sm font-semibold">
      {(["system", "light", "dark"] as const).map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => pick(c)}
          aria-pressed={choice === c}
          className={`min-h-11 min-w-11 rounded-full px-3 ${choice === c ? "bg-ink text-cream" : "text-ink-soft"}`}
        >
          {labels[c]}
        </button>
      ))}
    </div>
  );
}

/** One round button that flips light ↔ dark (for the landing nav). Saves the choice like ThemeToggle does. */
export function ThemeFlip({ label }: { label: string }) {
  const [isDark, setIsDark] = useState<boolean | null>(null);

  useEffect(() => {
    // the pre-paint script has already set data-theme; read it once mounted
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsDark(document.documentElement.dataset.theme === "dark");
    const obs = new MutationObserver(() => setIsDark(document.documentElement.dataset.theme === "dark"));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  const flip = () => {
    const next = isDark ? "light" : "dark";
    localStorage.setItem(KEY, next);
    apply(next);
  };

  return (
    <button type="button" onClick={flip} aria-label={label} aria-pressed={isDark ?? undefined} className="grid size-11 shrink-0 place-items-center rounded-full bg-ink/5 text-ink">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {isDark ? (
          <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
        ) : (
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
        )}
      </svg>
    </button>
  );
}
