"use client";

import { AnimatePresence, m, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { Eyebrow, H2 } from "./creator";
import { WhatsAppIcon } from "./hero";
import { Logo, ModeToggle } from "./nav";
import { useLang } from "./providers";
import { Reveal } from "./reveal";

/** The audience switch, inline, right after the hero (the nav carries the same switch from here on). */
export function Switcher() {
  const { t } = useLang();
  return (
    <section id="for" className="scroll-mt-0 px-5 pt-14 pb-4 md:pt-20">
      <Reveal className="mx-auto flex max-w-xl flex-col items-center text-center">
        <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">{t.switcher.title}</h2>
        <p className="mt-2 mb-6 text-ink-soft">{t.switcher.sub}</p>
        <ModeToggle id="inline" />
      </Reveal>
    </section>
  );
}

export function BrandSoon() {
  const { t } = useLang();
  const b = t.brand;
  return (
    <section className="px-5 py-16 md:py-24">
      <Reveal className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-marigold/25 px-3 py-1 text-xs font-bold tracking-wide text-[#8a5a00] uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-[#8a5a00]" />
          {b.soon}
        </span>
        <Eyebrow className="mt-5 text-coral">{b.eyebrow}</Eyebrow>
        <H2>{b.title}</H2>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">{b.body}</p>
      </Reveal>
      <ul className="mx-auto mt-10 grid max-w-3xl gap-3 md:grid-cols-3">
        {b.points.map((p, i) => (
          <m.li
            key={p}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="rounded-2xl border border-dashed border-ink/20 bg-paper/60 p-4 text-center font-semibold"
          >
            {p}
          </m.li>
        ))}
      </ul>
    </section>
  );
}

export function Founder() {
  const { t } = useLang();
  const f = t.founder;
  return (
    <section className="px-5 py-20 md:py-28">
      <Reveal className="mx-auto max-w-2xl">
        <Eyebrow>{f.eyebrow}</Eyebrow>
        <div className="mt-5 space-y-4 font-display text-xl leading-snug font-medium md:text-2xl">
          {f.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        <div className="mt-8 flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-full bg-ink font-display text-lg font-bold text-cream">V</span>
          <p className="font-semibold">— {f.sign}</p>
        </div>
      </Reveal>
    </section>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const { t } = useLang();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="px-5 pb-16 md:pb-24">
      <div className="mx-auto max-w-3xl">
        <Reveal>
          <h2 className="text-center font-display text-4xl font-extrabold tracking-tight md:text-5xl">{t.faq.title}</h2>
        </Reveal>
        <div className="mt-10 space-y-3">
          {items.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="overflow-hidden rounded-2xl border border-line bg-paper">
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex min-h-16 w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold"
                >
                  {f.q}
                  <m.span animate={{ rotate: isOpen ? 45 : 0 }} className="grid size-8 shrink-0 place-items-center rounded-full bg-cream text-lg">
                    +
                  </m.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <m.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 34 }}
                    >
                      <p className="px-5 pb-5 leading-relaxed text-ink-soft">{f.a}</p>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const WA_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER; // e.g. 919876543210

/** Floating WhatsApp button on phones. Hidden over the hero and while the signup form is on screen. */
export function WhatsAppFab() {
  const { t, mode } = useLang();
  const { scrollY } = useScroll();
  const [past, setPast] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  // Checked on scroll (not with an observer) because the form is swapped out when the audience changes.
  useMotionValueEvent(scrollY, "change", (y) => {
    setPast(y > window.innerHeight * 0.85);
    const r = document.getElementById("join")?.getBoundingClientRect();
    setFormVisible(!!r && r.top < window.innerHeight && r.bottom > 0);
  });

  const text = encodeURIComponent(
    mode === "agency" ? "Hi! I run a talent agency and want a Kolabo demo." : mode === "brand" ? "Hi! I'm from a brand, interested in Kolabo." : "Hi! I want to join the Kolabo beta.",
  );
  const href = WA_NUMBER ? `https://wa.me/${WA_NUMBER}?text=${text}` : "#join";

  return (
    <AnimatePresence>
      {past && !formVisible && (
        <m.a
          href={href}
          target={WA_NUMBER ? "_blank" : undefined}
          rel="noopener noreferrer"
          aria-label={t.fab}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 400, damping: 22 }}
          className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid size-14 place-items-center rounded-full bg-[#25d366] text-white shadow-[0_12px_30px_-8px_rgba(37,211,102,0.7)] md:hidden"
        >
          <WhatsAppIcon className="size-7" />
        </m.a>
      )}
    </AnimatePresence>
  );
}

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="px-5 pt-6 pb-24 md:pb-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-ink-soft md:flex-row">
        <div className="flex items-center gap-3">
          <Logo className="text-ink" />
          <span>{t.footer.tag}</span>
        </div>
        <p>© 2026 Kolabo · {t.footer.made}</p>
      </div>
    </footer>
  );
}
