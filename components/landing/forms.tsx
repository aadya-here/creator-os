"use client";

import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import type { Lang, Mode } from "./copy";
import { useLang } from "./providers";

type Status = "idle" | "sending" | "done" | "error";
type Errors = Record<string, string>;

const PHONE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanPhone = (v: string) => v.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");

async function send(kind: Mode, data: Record<string, string>) {
  const res = await fetch("/api/interest", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, ...data }),
  });
  if (!res.ok) throw new Error(String(res.status));
}

const inputCls =
  "min-h-12 w-full rounded-xl border bg-cream px-4 text-base text-ink outline-none transition-colors placeholder:text-ink-soft/50 focus:border-coral";

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-left">
      <span className="text-sm font-semibold">{label}</span>
      <div className="mt-1.5">{children}</div>
      <AnimatePresence>
        {error && (
          <m.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1 block text-xs font-semibold text-late">
            {error}
          </m.span>
        )}
      </AnimatePresence>
    </label>
  );
}

function Shell({ title, sub, status, success, children, onSubmit }: {
  title: string;
  sub: string;
  status: Status;
  success: string;
  children: React.ReactNode;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}) {
  const { t } = useLang();
  return (
    <section id="join" className="scroll-mt-20 px-3 py-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.25rem] bg-coral px-5 py-14 text-on-primary md:py-20">
        <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(60% 60% at 50% 0%, rgba(255,177,31,0.6), transparent 70%)" }} />
        <div className="relative mx-auto max-w-md text-center">
          <h2 className="font-display text-4xl leading-tight font-extrabold tracking-tight md:text-5xl">{title}</h2>
          <p className="mt-3 text-lg text-white/85">{sub}</p>
          <AnimatePresence mode="wait" initial={false}>
            {status === "done" ? (
              <m.div
                key="ok"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="mt-8 rounded-[1.5rem] bg-paper p-6 font-semibold text-ink"
              >
                <p className="text-4xl">🎉</p>
                <p className="mt-2 text-lg">{success}</p>
              </m.div>
            ) : (
              <m.form key="form" exit={{ opacity: 0, scale: 0.96 }} onSubmit={onSubmit} noValidate className="mt-8 space-y-4 rounded-[1.5rem] bg-paper p-5 text-ink">
                {/* honeypot for bots */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
                {children}
                <m.button
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  disabled={status === "sending"}
                  className="min-h-14 w-full rounded-2xl bg-ink text-base font-semibold text-cream disabled:opacity-60"
                >
                  {status === "sending" ? t.forms.sending : title}
                </m.button>
                {status === "error" && <p className="text-sm font-semibold text-late">{t.forms.error}</p>}
              </m.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function useSubmit(kind: Mode, validate: (d: Record<string, string>) => Errors) {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Errors>({});
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (data.website) return setStatus("done"); // bot
    const errs = validate(data);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setStatus("sending");
    try {
      if (data.phone) data.phone = cleanPhone(data.phone);
      await send(kind, data);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  };
  return { status, errors, onSubmit };
}

function PhoneInput({ placeholder }: { placeholder: string }) {
  return (
    <div className="flex items-center rounded-xl border border-line bg-cream pl-4 focus-within:border-coral">
      <span className="font-semibold text-ink-soft">+91</span>
      <input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={placeholder} className="min-h-12 w-full bg-transparent px-3 text-base outline-none" />
    </div>
  );
}

export function CreatorForm() {
  const { t, lang } = useLang();
  const f = t.forms.creator;
  const [pref, setPref] = useState<Lang>(lang);
  const { status, errors, onSubmit } = useSubmit("creator", (d) => {
    const e: Errors = {};
    if (!d.name?.trim()) e.name = t.forms.required;
    if (!d.handle?.replace("@", "").trim()) e.handle = t.forms.required;
    if (!PHONE_RE.test(cleanPhone(d.phone ?? ""))) e.phone = t.forms.invalidPhone;
    return e;
  });
  return (
    <Shell title={f.title} sub={f.sub} status={status} success={f.success} onSubmit={onSubmit}>
      <Field label={f.name} error={errors.name}>
        <input name="name" autoComplete="given-name" className={`${inputCls} border-line`} />
      </Field>
      <Field label={f.handle} error={errors.handle}>
        <div className="flex items-center rounded-xl border border-line bg-cream pl-4 focus-within:border-coral">
          <span className="font-semibold text-ink-soft">@</span>
          <input name="handle" autoCapitalize="none" autoCorrect="off" className="min-h-12 w-full bg-transparent px-2 text-base outline-none" />
        </div>
      </Field>
      <Field label={f.phone} error={errors.phone}>
        <PhoneInput placeholder="98765 43210" />
      </Field>
      <fieldset className="text-left">
        <legend className="text-sm font-semibold">{f.language}</legend>
        <input type="hidden" name="language" value={pref} />
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {(["hi", "en"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setPref(l)}
              aria-pressed={pref === l}
              className={`min-h-12 rounded-xl border font-semibold transition-colors ${pref === l ? "border-ink bg-ink text-cream" : "border-line bg-cream"}`}
            >
              {l === "hi" ? "हिंदी / Hinglish" : "English"}
            </button>
          ))}
        </div>
      </fieldset>
    </Shell>
  );
}

export function AgencyForm() {
  const { t } = useLang();
  const f = t.forms.agency;
  const demoUrl = process.env.NEXT_PUBLIC_AGENCY_DEMO_URL;
  const { status, errors, onSubmit } = useSubmit("agency", (d) => {
    const e: Errors = {};
    if (!d.name?.trim()) e.name = t.forms.required;
    if (!d.agency?.trim()) e.agency = t.forms.required;
    if (!PHONE_RE.test(cleanPhone(d.phone ?? ""))) e.phone = t.forms.invalidPhone;
    return e;
  });
  return (
    <Shell title={t.agency.cta} sub={t.agency.ctaSub} status={status} success={f.success} onSubmit={onSubmit}>
      <Field label={f.name} error={errors.name}>
        <input name="name" autoComplete="name" className={`${inputCls} border-line`} />
      </Field>
      <Field label={f.agency} error={errors.agency}>
        <input name="agency" autoComplete="organization" className={`${inputCls} border-line`} />
      </Field>
      <Field label={f.phone} error={errors.phone}>
        <PhoneInput placeholder="98765 43210" />
      </Field>
      <Field label={f.roster}>
        <select name="roster" defaultValue="6-15" className={`${inputCls} border-line`}>
          <option value="1-5">1–5</option>
          <option value="6-15">6–15</option>
          <option value="16-30">16–30</option>
          <option value="30+">30+</option>
        </select>
      </Field>
      {demoUrl && (
        <a href={demoUrl} target="_blank" rel="noopener noreferrer" className="block text-sm font-semibold underline underline-offset-4">
          📅 {f.title} →
        </a>
      )}
    </Shell>
  );
}

export function BrandForm() {
  const { t } = useLang();
  const f = t.forms.brand;
  const { status, errors, onSubmit } = useSubmit("brand", (d) => {
    const e: Errors = {};
    if (!EMAIL_RE.test(d.email ?? "")) e.email = t.forms.invalidEmail;
    if (!d.brand?.trim()) e.brand = t.forms.required;
    return e;
  });
  return (
    <Shell title={f.title} sub={f.sub} status={status} success={f.success} onSubmit={onSubmit}>
      <Field label={f.email} error={errors.email}>
        <input name="email" type="email" autoComplete="email" inputMode="email" className={`${inputCls} border-line`} />
      </Field>
      <Field label={f.brand} error={errors.brand}>
        <input name="brand" autoComplete="organization" className={`${inputCls} border-line`} />
      </Field>
      <Field label={f.volume}>
        <select name="volume" defaultValue="1-5" className={`${inputCls} border-line`}>
          <option value="1-5">1–5</option>
          <option value="6-20">6–20</option>
          <option value="21-50">21–50</option>
          <option value="50+">50+</option>
        </select>
      </Field>
    </Shell>
  );
}
