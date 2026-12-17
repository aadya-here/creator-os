import { contractSections, DISCLAIMER, type Clauses } from "@/lib/app/contract";

/** The agreement as a page: brand share page and the creator's live preview. */
export function ContractView({ c, creator }: { c: Clauses; creator?: string }) {
  return (
    <article data-theme="light" className="rounded-3xl border border-line bg-white p-5 text-sm leading-relaxed sm:p-8">
      <h2 className="font-display text-2xl font-extrabold tracking-tight">Collaboration Agreement</h2>
      <p className="mb-5 text-ink-soft">{creator || c.creatorName} × {c.brandName}</p>
      {c.manual ? (
        <p className="text-ink-soft">The creator sent this agreement outside Kolabo and marked it as sent.</p>
      ) : (
        contractSections(c).map((s, i) => (
          <section key={s.heading} className="mb-4">
            <h3 className="font-bold">{i + 1}. {s.heading}</h3>
            {s.body.map((line, j) => <p key={j} className="mt-1 text-ink-soft">{line}</p>)}
          </section>
        ))
      )}
      <p className="mt-6 border-t border-line pt-4 text-xs text-ink-soft">{DISCLAIMER}</p>
    </article>
  );
}
