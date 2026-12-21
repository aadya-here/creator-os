"use client";

import { appCopy } from "@/lib/app/copy";
import { useLang } from "@/components/landing/providers";

export default function AppError({ unstable_retry }: { error: Error; unstable_retry: () => void }) {
  const { lang } = useLang();
  const t = appCopy[lang].errors;
  return (
    <div className="pt-24 text-center">
      <h1 className="font-display text-2xl font-extrabold">{t.crash}</h1>
      <button onClick={() => unstable_retry()} className="mt-6 min-h-12 rounded-2xl bg-ink px-6 font-semibold text-cream">
        {t.retry}
      </button>
    </div>
  );
}
