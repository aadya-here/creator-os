"use client";

import {
  AnimatePresence,
  m,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatINR } from "./copy";
import { useLang } from "./providers";

const ease = [0.22, 1, 0.36, 1] as const;

function Words({ text, delay = 0, className = "" }: { text: string; delay?: number; className?: string }) {
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <m.span
            className="inline-block"
            initial={{ y: "105%" }}
            animate={{ y: "0%" }}
            transition={{ duration: 0.8, ease, delay: delay + i * 0.07 }}
          >
            {w}
            {" "}
          </m.span>
        </span>
      ))}
    </span>
  );
}

export function Hero() {
  const { t, lang, setMode } = useLang();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });

  // Scroll-linked 3D: the phone leans back and the chips drift at different depths.
  const rotateX = useTransform(scrollYProgress, [0, 1], [8, 28]);
  const phoneY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const chipNear = useTransform(scrollYProgress, [0, 1], [0, -160]);
  const chipFar = useTransform(scrollYProgress, [0, 1], [0, -70]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  // Pointer tilt only on devices with a real mouse; phones get scroll-driven motion instead.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const tiltY = useSpring(useTransform(px, [-0.5, 0.5], [-14, 14]), { stiffness: 120, damping: 20 });
  const tiltX = useSpring(useTransform(py, [-0.5, 0.5], [10, -10]), { stiffness: 120, damping: 20 });
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };

  return (
    <section
      ref={ref}
      id="top"
      onPointerMove={onPointerMove}
      className="relative isolate overflow-hidden px-5 pt-28 pb-16 md:pt-36 md:pb-28"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-14 md:grid-cols-[1.1fr_1fr]">
        <m.div style={{ opacity: fade }} className="text-center md:text-left">
          <m.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-paper/70 px-3.5 py-1.5 text-xs font-semibold text-ink-soft md:mx-0"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-mint opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-mint" />
            </span>
            {t.hero.badge}
          </m.p>

          <h1 key={lang} className="font-display text-[2.75rem] leading-[1.02] font-extrabold tracking-tight sm:text-6xl md:text-7xl">
            <Words text={t.hero.titleA} className="block" />
            <Words text={t.hero.titleB} delay={0.25} className="block text-coral" />
          </h1>

          <m.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.5 }}
            className="mx-auto mt-6 max-w-lg text-[1.05rem] leading-relaxed text-ink-soft md:mx-0 md:text-lg"
          >
            {t.hero.sub}
          </m.p>

          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.65 }}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start"
          >
            <m.a
              href="#join"
              onClick={(e) => {
                // The hero speaks to creators: make sure the creator form is the one we land on.
                e.preventDefault();
                setMode("creator");
                requestAnimationFrame(() => document.getElementById("join")?.scrollIntoView({ behavior: "smooth" }));
              }}
              whileTap={{ scale: 0.96 }}
              whileHover={{ y: -2 }}
              className="flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-ink px-7 text-base font-semibold text-cream shadow-[0_12px_30px_-10px_rgba(23,19,14,0.6)]"
            >
              <WhatsAppIcon className="size-5 text-[#25d366]" />
              {t.hero.cta}
            </m.a>
            <a href="#for" className="flex min-h-12 items-center justify-center gap-1 text-base font-semibold text-ink-soft underline decoration-ink/20 underline-offset-4">
              {t.hero.link} ↓
            </a>
          </m.div>
          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.75 }}
            className="mt-3 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start"
          >
            <m.a
              href="/signup"
              whileTap={{ scale: 0.96 }}
              whileHover={{ y: -2 }}
              className="flex min-h-12 items-center justify-center rounded-full bg-coral px-6 text-base font-semibold text-on-primary"
            >
              {t.hero.signup}
            </m.a>
            <m.a
              href="/demo"
              whileTap={{ scale: 0.96 }}
              whileHover={{ y: -2 }}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-line bg-paper px-6 text-base font-semibold"
            >
              {t.hero.demo} →
            </m.a>
          </m.div>
          <m.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
            className="mt-4 text-sm text-ink-soft"
          >
            {t.hero.proof}
          </m.p>
        </m.div>

        {/* 3D phone stage */}
        <div className="relative mx-auto w-full max-w-[340px] [perspective:1200px]">
          <m.div
            initial={{ opacity: 0, y: 60, rotateX: 30 }}
            animate={{ opacity: 1, y: 0, rotateX: 8 }}
            transition={{ duration: 1.1, ease, delay: 0.2 }}
            style={{ y: phoneY, rotateX, transformStyle: "preserve-3d" }}
          >
            <m.div style={{ rotateY: tiltY, rotateX: tiltX, transformStyle: "preserve-3d" }}>
              <Phone />
            </m.div>
          </m.div>

          <FloatChip style={{ y: chipNear }} className="-left-6 top-[18%] sm:-left-16" delay={1.1} floatDelay="0s">
            <span className="grid size-7 place-items-center rounded-full bg-[#25d366] text-white">✓</span>
            {t.chips.invoice}
          </FloatChip>
          <FloatChip style={{ y: chipFar }} className="-right-4 top-[46%] sm:-right-14" delay={1.3} floatDelay="-2s">
            <span className="grid size-7 place-items-center rounded-full bg-indigo/10 text-indigo">👀</span>
            {t.chips.viewed}
          </FloatChip>
          <FloatChip style={{ y: chipNear }} className="-left-3 bottom-[10%] sm:-left-12" delay={1.5} floatDelay="-4s">
            <span className="grid size-7 place-items-center rounded-full bg-mint/15 text-mint">₹</span>
            <span>
              {t.chips.paid} <b>{formatINR(45000)}</b>
            </span>
          </FloatChip>
        </div>
      </div>
    </section>
  );
}

function FloatChip({
  children,
  className,
  style,
  delay,
  floatDelay,
}: {
  children: React.ReactNode;
  className: string;
  style: React.ComponentProps<typeof m.div>["style"];
  delay: number;
  floatDelay: string;
}) {
  return (
    <m.div style={style} className={`pointer-events-none absolute z-10 ${className}`}>
      <m.div
        initial={{ opacity: 0, scale: 0.6, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 18, delay }}
      >
        <div
          className="animate-float flex items-center gap-2 rounded-2xl border border-white/70 bg-paper/95 py-2 pr-3.5 pl-2 text-[13px] font-semibold whitespace-nowrap shadow-[0_18px_40px_-16px_rgba(23,19,14,0.35)]"
          style={{ animationDelay: floatDelay }}
        >
          {children}
        </div>
      </m.div>
    </m.div>
  );
}

const STAGE_COLORS = ["#5e6680", "#2b4ba8", "#b3362f", "#0c1736", "#18295c", "#1c7a50", "#2b4ba8", "#1c7a50"];

/** Auto-playing pipeline inside a phone frame. Pauses when off-screen to save battery. */
function Phone() {
  const { t } = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const [stage, setStage] = useState(0);
  const last = t.stages.length - 1;

  useEffect(() => {
    if (!inView) return;
    const id = setTimeout(() => setStage((s) => (s >= last ? 0 : s + 1)), stage === last ? 2600 : 1400);
    return () => clearTimeout(id);
  }, [inView, stage, last]);

  const paid = stage === last;

  return (
    <div
      ref={ref}
      data-theme="light" className="relative rounded-[2.75rem] border-[10px] border-ink bg-ink shadow-[0_50px_80px_-30px_rgba(23,19,14,0.55),0_30px_40px_-30px_rgba(255,90,54,0.5)]"
    >
      <div className="relative h-[560px] overflow-hidden rounded-[2.1rem] bg-cream">
        {/* notch */}
        <div className="absolute top-2 left-1/2 z-20 h-6 w-24 -translate-x-1/2 rounded-full bg-ink" />

        <div className="px-4 pt-12">
          <p className="text-xs text-ink-soft">{t.phone.greeting} 👋</p>
          <p className="font-display text-xl font-bold">{t.phone.pipeline}</p>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              [formatINR(125000), t.phone.active],
              [formatINR(paid ? 48000 : 93000), t.phone.due],
              [formatINR(paid ? 77000 : 32000), t.phone.paid],
            ].map(([v, l], i) => (
              <div key={i} className="rounded-xl bg-paper px-1 py-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  <m.p
                    key={v}
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -12, opacity: 0 }}
                    className={`text-sm font-bold ${i === 2 ? "text-mint" : ""}`}
                  >
                    {v}
                  </m.p>
                </AnimatePresence>
                <p className="text-[10px] text-ink-soft">{l}</p>
              </div>
            ))}
          </div>

          {/* The live deal card */}
          <m.div
            layout
            className="relative mt-4 overflow-hidden rounded-2xl bg-paper p-3.5 shadow-[0_10px_30px_-15px_rgba(23,19,14,0.35)]"
            animate={paid ? { scale: [1, 1.04, 1] } : { scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="grid size-9 place-items-center rounded-xl bg-rani text-sm font-bold text-on-status">G</div>
                <div>
                  <p className="text-sm font-bold">Glow Theory</p>
                  <p className="text-[11px] text-ink-soft">{t.phone.deliverables}</p>
                </div>
              </div>
              <p className="text-sm font-bold">₹45,000</p>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <AnimatePresence mode="wait" initial={false}>
                <m.span
                  key={stage + t.stages[stage]}
                  initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
                  style={{ background: STAGE_COLORS[stage] }}
                >
                  {t.stages[stage]}
                </m.span>
              </AnimatePresence>
              <span className="text-[11px] text-ink-soft">
                {stage + 1}/{t.stages.length}
              </span>
            </div>

            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line">
              <m.div
                className="h-full origin-left rounded-full bg-gradient-to-r from-marigold to-coral"
                animate={{ scaleX: (stage + 1) / t.stages.length }}
                transition={{ type: "spring", stiffness: 120, damping: 20 }}
              />
            </div>

            <AnimatePresence>
              {paid && (
                <m.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 grid place-items-center bg-mint/95 text-on-status"
                >
                  <m.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="text-center">
                    <p className="text-2xl">🎉</p>
                    <p className="font-display text-lg font-bold">{t.stages[last]}</p>
                    <p className="text-xs opacity-90">₹45,000</p>
                  </m.div>
                </m.div>
              )}
            </AnimatePresence>
          </m.div>

          {/* Static supporting cards */}
          {[
            { b: "Masala Co.", v: "₹18,500", s: 4, c: "bg-marigold text-on-accent" },
            { b: "Pind Snacks", v: "₹22,000", s: 2, c: "bg-indigo text-white" },
            { b: "Nila Home", v: "₹39,500", s: 1, c: "bg-coral text-on-primary" },
          ].map((d) => (
            <div key={d.b} className="mt-2.5 flex items-center justify-between rounded-2xl bg-paper/80 p-3">
              <div className="flex items-center gap-2.5">
                <div className={`grid size-8 place-items-center rounded-lg text-xs font-bold ${d.c}`}>{d.b[0]}</div>
                <div>
                  <p className="text-[13px] font-semibold">{d.b}</p>
                  <p className="text-[10px] text-ink-soft">{t.stages[d.s]}</p>
                </div>
              </div>
              <p className="text-[13px] font-semibold">{d.v}</p>
            </div>
          ))}
        </div>

        {/* bottom fade + tab bar */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-cream to-transparent" />
        <div className="absolute inset-x-6 bottom-4 flex justify-center">
          <div className="rounded-full bg-ink px-5 py-2.5 text-xs font-semibold text-cream">{t.phone.newDeal}</div>
        </div>
      </div>
    </div>
  );
}

export function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
