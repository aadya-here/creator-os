"use client";

import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { copy, type Copy, type Lang, type Mode } from "./copy";

type Ctx = {
  lang: Lang;
  t: Copy;
  setLang: (l: Lang) => void;
  mode: Mode;
  setMode: (m: Mode, opts?: { scroll?: boolean }) => void;
};
const LandingCtx = createContext<Ctx | null>(null);

export function useLang() {
  const v = useContext(LandingCtx);
  if (!v) throw new Error("useLang must be used inside <Providers>");
  return v;
}

/* ── Language: saved choice > route default (/hi) > browser locale (PRD §6.1) ── */
const LANG_KEY = "kolabo-lang";
const LANG_EVENT = "kolabo-lang-change";

function subscribeLang(cb: () => void) {
  window.addEventListener(LANG_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(LANG_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/* ── Audience mode: kept in ?for= so agency outreach can link straight to ?for=agency ── */
let modeState: Mode | null = null;
const modeListeners = new Set<() => void>();

function readMode(): Mode {
  if (!modeState) {
    const p = new URLSearchParams(window.location.search).get("for");
    modeState = p === "agency" || p === "brand" ? p : "creator";
  }
  return modeState;
}

function subscribeMode(cb: () => void) {
  modeListeners.add(cb);
  return () => {
    modeListeners.delete(cb);
  };
}

function writeMode(m: Mode) {
  modeState = m;
  const url = new URL(window.location.href);
  if (m === "creator") url.searchParams.delete("for");
  else url.searchParams.set("for", m);
  window.history.replaceState(null, "", url);
  modeListeners.forEach((l) => l());
}

export function Providers({
  children,
  defaultLang = "en",
  preferDefault = false, // signed-in app: the saved profile language beats the browser's
}: {
  children: React.ReactNode;
  defaultLang?: Lang;
  preferDefault?: boolean;
}) {
  const readLang = useCallback((): Lang => {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "hi") return saved;
    if (preferDefault || defaultLang === "hi") return defaultLang;
    return navigator.languages?.some((l) => l.toLowerCase().startsWith("hi")) ? "hi" : "en";
  }, [defaultLang, preferDefault]);

  const lang = useSyncExternalStore(subscribeLang, readLang, () => defaultLang);
  const mode = useSyncExternalStore(subscribeMode, readMode, () => "creator" as Mode);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (l: Lang) => {
    localStorage.setItem(LANG_KEY, l);
    window.dispatchEvent(new Event(LANG_EVENT));
  };

  const setMode = (m: Mode, opts?: { scroll?: boolean }) => {
    writeMode(m);
    if (!opts?.scroll) return;
    // Bring the visitor to the top of the switched content, not wherever they were in the old one.
    const el = document.getElementById("for");
    if (el && Math.abs(el.getBoundingClientRect().top) > 120) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }
  };

  return (
    <LandingCtx.Provider value={{ lang, t: copy[lang], setLang, mode, setMode }}>
      {/* reducedMotion="user" turns transform animations off for people who ask for less motion */}
      <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 260, damping: 30 }}>
        <LazyMotion features={domMax} strict>
          {children}
        </LazyMotion>
      </MotionConfig>
    </LandingCtx.Provider>
  );
}
