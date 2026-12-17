"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";

import { appCopy } from "@/lib/app/copy";
import { groupDigits, rupeesToPaise } from "@/lib/app/money";
import { useLang } from "../landing/providers";
import { useActions } from "./actions";

type Draft = { brand: string; amount: string; notes: string };
const EMPTY: Draft = { brand: "", amount: "", notes: "" };
const noop = () => () => {};

/** The form is rendered on the client only, so it can start from what was typed before the app was closed. */
export function NewDeal(props: { userId: string; brands: string[] }) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  return mounted ? <Form {...props} /> : null;
}

function readDraft(key: string): Draft {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return EMPTY;
  }
}

function Form({ userId, brands }: { userId: string; brands: string[] }) {
  const { createDeal } = useActions();
  const { lang } = useLang();
  const t = appCopy[lang];
  const key = `kolabo-deal-draft-${userId}`;
  const [draft, setDraft] = useState<Draft>(() => readDraft(key));
  const [showNotes, setShowNotes] = useState(() => !!draft.notes);
  const [error, setError] = useState<keyof typeof t.errors | null>(null);
  const [pending, start] = useTransition();

  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    setError(null);
    localStorage.setItem(key, JSON.stringify(next));
  };

  const query = draft.brand.trim().toLowerCase();
  const suggestions = query ? brands.filter((b) => b.toLowerCase().includes(query) && b.toLowerCase() !== query).slice(0, 4) : brands.slice(0, 4);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.brand.trim()) return setError("brand");
    if (rupeesToPaise(draft.amount) === null) return setError("amount");
    if (!navigator.onLine) return setError("offline");
    start(async () => {
      // On success the action redirects and never returns, so the draft is cleared first and restored on failure.
      localStorage.removeItem(key);
      const restore = () => localStorage.setItem(key, JSON.stringify(draft));
      try {
        const result = await createDeal(draft);
        if (result?.error) {
          restore();
          setError(result.error);
        }
      } catch (err) {
        // A redirect is delivered as a thrown error that Next handles; only real failures land here as TypeError.
        if (!(err instanceof TypeError)) throw err;
        restore();
        setError("offline");
      }
    });
  };

  const field = "min-h-14 w-full rounded-2xl border-2 border-line bg-paper px-4 text-lg font-semibold outline-none focus:border-ink";

  return (
    <form onSubmit={submit} noValidate>
      <Link href="/app" className="inline-flex min-h-11 items-center font-semibold text-ink-soft">
        ← {t.deal.back}
      </Link>
      <h1 className="mt-4 font-display text-3xl font-extrabold">{t.deal.title}</h1>

      <label htmlFor="brand" className="mt-8 mb-2 block text-sm font-bold">
        {t.deal.brand}
      </label>
      <input id="brand" className={field} value={draft.brand} onChange={(e) => update({ brand: e.target.value })} placeholder={t.deal.brandHint} maxLength={120} autoComplete="off" autoCapitalize="words" autoFocus />
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {suggestions.map((b) => (
            <button key={b} type="button" onClick={() => update({ brand: b })} className="min-h-11 rounded-full bg-ink/5 px-4 text-sm font-semibold">
              {b}
            </button>
          ))}
        </div>
      )}

      <label htmlFor="amount" className="mt-6 mb-2 block text-sm font-bold">
        {t.deal.amount}
      </label>
      <div className="relative">
        <span aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 text-lg font-bold text-ink-soft">₹</span>
        <input id="amount" className={`${field} pl-9`} value={draft.amount} onChange={(e) => update({ amount: groupDigits(e.target.value) })} inputMode="numeric" placeholder="15,000" autoComplete="off" />
      </div>

      {showNotes ? (
        <>
          <label htmlFor="notes" className="mt-6 mb-2 block text-sm font-bold">
            {t.deal.notes}
          </label>
          <textarea id="notes" rows={3} maxLength={2000} className={`${field} py-3 text-base font-normal`} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} />
        </>
      ) : (
        <button type="button" onClick={() => setShowNotes(true)} className="mt-4 min-h-11 text-sm font-semibold text-ink-soft">
          {t.deal.notesToggle}
        </button>
      )}

      <p role="alert" className="mt-4 min-h-6 text-sm font-semibold text-late">
        {error && (t.errors[error] as string)}
      </p>
      <button disabled={pending} className="mt-2 min-h-14 w-full rounded-2xl bg-coral font-bold text-on-primary disabled:opacity-60">
        {pending ? t.deal.saving : t.deal.save}
      </button>
    </form>
  );
}
