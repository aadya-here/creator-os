"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { appCopy, type AppCopy } from "@/lib/app/copy";
import { useLang } from "./landing/providers";

export const input = "min-h-12 w-full rounded-2xl border-2 border-line bg-paper px-4 text-base font-semibold outline-none focus:border-ink disabled:opacity-60";
export const btn = "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-bold disabled:opacity-60";
export const btnPrimary = `${btn} bg-coral text-on-primary`;
export const btnDark = `${btn} bg-ink text-cream`;
export const btnLight = `${btn} border border-line bg-paper`;
export const card = "rounded-3xl border border-line bg-paper p-4 lg:p-5";

export const WRITE_FAILED = "kolabo:write-failed";

export function useT() {
  const { lang } = useLang();
  return { t: appCopy[lang], lang, locale: lang === "hi" ? "hi-IN" : "en-IN" };
}

/** Runs a server action, shows its error, and refreshes the page data when it works. */
export function useRun() {
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = <R extends { ok: boolean; error?: string }>(fn: () => Promise<R>, after?: (r: R) => void) =>
    start(async () => {
      setError(null);
      try {
        const r = await fn();
        if (!r.ok) {
          // the trial provider (components/app/trial.tsx) opens the pay-up popup when the trial is the reason
          window.dispatchEvent(new CustomEvent(WRITE_FAILED, { detail: r.error }));
          return setError(errText(t, r.error));
        }
        if (after) after(r);
        else router.refresh();
      } catch (e) {
        // a redirect surfaces as a thrown error that Next handles itself
        if (e instanceof TypeError) setError(t.errors.offline);
        else throw e;
      }
    });
  return { run, pending, error, setError };
}

export const errText = (t: AppCopy, key?: string) => (key && (t.errors as Record<string, string>)[key]) || t.errors.server;

/** Bottom sheet on phones, centred dialog on desktop. Uses <dialog> so focus and Escape work properly. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[2rem] bg-cream p-0 text-ink backdrop:bg-ink/40 lg:m-auto lg:max-w-md lg:rounded-[2rem]"
    >
      {open && (
        <div className="max-h-[92dvh] overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <h2 id={id} className="mb-4 font-display text-2xl font-extrabold">{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** A text field that saves when you leave it. */
export function Field({ label, value, onCommit, type = "text", multiline = false, placeholder, inputMode, hint, maxLength }: {
  label: string; value: string; onCommit: (v: string) => void; type?: string; multiline?: boolean; placeholder?: string;
  inputMode?: "numeric" | "text" | "tel" | "email" | "url"; hint?: string; maxLength?: number;
}) {
  const [v, setV] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) { setSeen(value); setV(value); } // follow changes from the server
  const id = useId();
  const common = { id, value: v, placeholder, maxLength, onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setV(e.target.value), onBlur: () => v !== value && onCommit(v) };
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">{label}</label>
      {multiline ? <textarea rows={3} className={`${input} py-3 font-normal`} {...common} /> : <input type={type} inputMode={inputMode} className={input} {...common} />}
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

export function Chip({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "good" | "warn" | "bad" | "dark" }) {
  const tones = { plain: "bg-ink/5", good: "bg-paid-soft text-paid", warn: "bg-accent-soft text-ink", bad: "bg-late-soft text-late", dark: "bg-ink text-cream" };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function Notice({ children }: { children: React.ReactNode }) {
  return children ? <p role="alert" className="mt-3 text-sm font-semibold text-late">{children}</p> : null;
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-line p-8 text-center">
      <p className="font-display text-xl font-extrabold">{title}</p>
      {body && <p className="mx-auto mt-2 max-w-xs text-ink-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <h1 className="font-display text-3xl font-extrabold">{children}</h1>
      {aside}
    </div>
  );
}
