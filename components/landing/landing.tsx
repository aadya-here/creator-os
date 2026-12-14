"use client";

import { AnimatePresence, m } from "motion/react";
import { AgencyFeatures, AgencyHero, AgencyPricing } from "./agency";
import type { Lang } from "./copy";
import { CreatorPricing, DealFlow, Pain, Portfolio } from "./creator";
import { Features } from "./features";
import { AgencyForm, BrandForm, CreatorForm } from "./forms";
import { Hero } from "./hero";
import { Nav } from "./nav";
import { Providers, useLang } from "./providers";
import { BrandSoon, Faq, Footer, Founder, Switcher, WhatsAppFab } from "./shared";

/** Each audience gets its own focused run of sections, with its own pricing and CTA. */
function ModeContent() {
  const { t, mode } = useLang();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={mode}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        {mode === "creator" && (
          <>
            <Pain />
            <DealFlow />
            <Features />
            <Portfolio />
            <CreatorPricing />
            <Founder />
            <Faq items={t.faq.creator} />
            <CreatorForm />
          </>
        )}
        {mode === "agency" && (
          <>
            <AgencyHero />
            <AgencyFeatures />
            <AgencyPricing />
            <Founder />
            <Faq items={t.faq.agency} />
            <AgencyForm />
          </>
        )}
        {mode === "brand" && (
          <>
            <BrandSoon />
            <BrandForm />
            <Founder />
          </>
        )}
      </m.div>
    </AnimatePresence>
  );
}

export function Landing({ defaultLang = "en" }: { defaultLang?: Lang }) {
  return (
    <Providers defaultLang={defaultLang}>
      <Nav />
      {/* clip (not hidden) so off-screen entrance transforms never widen the mobile viewport, and sticky still works */}
      <div className="overflow-x-clip">
        <main>
          <Hero />
          <Switcher />
          <ModeContent />
        </main>
        <Footer />
      </div>
      <WhatsAppFab />
    </Providers>
  );
}
