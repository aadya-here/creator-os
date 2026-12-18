"use client";

import { AnimatePresence, m, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import type { Mode } from "./copy";
import { useLang } from "./providers";
import { ThemeFlip } from "../theme-toggle";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display text-xl font-extrabold tracking-tight ${className}`}>
      kolabo<span className="text-coral">.</span>
    </span>
  );
}

/** `large` gives 44px buttons (app screens); the landing page keeps the compact size. */
export function LangToggle({ dark = false, large = false }: { dark?: boolean; large?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language" className={`relative flex rounded-full p-1 text-sm font-semibold ${dark ? "bg-white/10" : "bg-ink/5"}`}>
      {(["en", "hi"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`relative z-10 ${large ? "min-h-11" : "min-h-9"} min-w-11 rounded-full px-3 transition-colors ${
            lang === l ? (dark ? "text-ink" : "text-cream") : dark ? "text-white/70" : "text-ink-soft"
          }`}
        >
          {lang === l && (
            <m.span layoutId={dark ? "lang-pill-dark" : "lang-pill"} className={`absolute inset-0 -z-10 rounded-full ${dark ? "bg-white" : "bg-ink"}`} />
          )}
          {l === "en" ? "EN" : "हिं"}
        </button>
      ))}
    </div>
  );
}

/** One-tap language flip, for the crowded mobile bar. */
function LangFlip() {
  const { lang, setLang } = useLang();
  return (
    <m.button
      whileTap={{ scale: 0.9 }}
      onClick={() => setLang(lang === "en" ? "hi" : "en")}
      aria-label={lang === "en" ? "हिंदी में देखें" : "View in English"}
      className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full bg-ink/5 text-sm font-bold"
    >
      {lang === "en" ? "हिं" : "EN"}
    </m.button>
  );
}

const MODES: Mode[] = ["creator", "agency", "brand"];

export function ModeToggle({ id, size = "md", scrollOnChange = false }: { id: string; size?: "sm" | "md"; scrollOnChange?: boolean }) {
  const { t, mode, setMode } = useLang();
  const sm = size === "sm";
  return (
    <div
      role="tablist"
      aria-label="Kolabo for"
      className={`relative grid grid-cols-3 rounded-full bg-ink/[0.06] p-1 ${sm ? "w-full max-w-[300px] text-[13px]" : "w-full max-w-md text-[15px]"}`}
    >
      {MODES.map((md) => {
        const active = mode === md;
        return (
          <button
            key={md}
            role="tab"
            aria-selected={active}
            onClick={() => setMode(md, { scroll: scrollOnChange })}
            className={`relative z-10 flex items-center justify-center gap-1 rounded-full font-semibold transition-colors duration-200 ${
              sm ? "min-h-10 px-2" : "min-h-12 px-3"
            } ${active ? "text-cream" : "text-ink-soft"}`}
          >
            {active && (
              <m.span
                layoutId={`mode-pill-${id}`}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 -z-10 rounded-full bg-ink shadow-[0_6px_16px_-8px_rgba(23,19,14,0.7)]"
              />
            )}
            {t.nav.modes[md]}
            {md === "brand" && (
              <span className={`rounded-full px-1.5 py-px text-[9px] leading-tight font-bold uppercase ${active ? "bg-marigold text-on-accent" : "bg-accent-soft text-ink"}`}>
                {t.nav.soon}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Nav() {
  const { t, mode } = useLang();
  const { scrollY } = useScroll();
  const [past, setPast] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // After roughly one screen, the bar turns into the audience switch.
  useMotionValueEvent(scrollY, "change", (y) => {
    setScrolled(y > 12);
    setPast(y > window.innerHeight * 0.85);
  });

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3">
      <nav
        className={`mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-full py-1.5 pr-1.5 pl-5 transition-[background-color,box-shadow,padding] duration-300 ${
          scrolled ? "bg-paper/90 shadow-[0_8px_30px_-12px_rgba(23,19,14,0.25)] backdrop-blur-md" : "bg-transparent"
        } ${past ? "max-md:pl-1.5" : ""}`}
      >
        <a href="#top" aria-label="Kolabo home" className={past ? "max-md:hidden" : ""}>
          <Logo />
        </a>

        <AnimatePresence>
          {past && (
            <m.div
              key="modes"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              className="flex flex-1 justify-center"
            >
              <ModeToggle id="nav" size="sm" scrollOnChange />
            </m.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2">
          <div className={past ? "max-md:hidden" : ""}>
            <ThemeFlip label={t.nav.theme} />
          </div>
          <div className={past ? "max-md:hidden" : ""}>
            <LangToggle />
          </div>
          {past && (
            <div className="md:hidden">
              <LangFlip />
            </div>
          )}
          <a href="/demo" className="hidden min-h-11 items-center px-3 text-sm font-semibold text-ink-soft hover:text-ink lg:flex">
            {t.nav.demo}
          </a>
          <a
            href="/signup"
            className={`min-h-11 items-center rounded-full border border-line bg-paper px-4 text-sm font-semibold ${past ? "hidden md:flex" : "flex"}`}
          >
            {t.nav.signup}
          </a>
          <m.a
            href="#join"
            whileTap={{ scale: 0.95 }}
            className="hidden min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-cream md:flex"
          >
            {t.nav.cta[mode]}
          </m.a>
        </div>
      </nav>
    </header>
  );
}
