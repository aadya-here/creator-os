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
