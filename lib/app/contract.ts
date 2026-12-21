import { formatPaise } from "./money";
import { fmtDate } from "./dates";

export type Clauses = {
  creatorName: string;
  creatorAddress: string;
  brandName: string;
  brandAddress: string;
  deliverables: { type: string; title: string; due: string | null }[];
  amountPaise: number;
  paymentTermsDays: number;
  advancePct: 0 | 25 | 50;
  usageMonths: 0 | 3 | 6 | 12 | 24;
  platforms: string[];
  paidAmplification: boolean;
  exclusivityDays: number; // 0 = none
  exclusivityCategory: string;
  revisions: number;
  cancellation: "flexible" | "standard" | "strict";
  manual?: boolean; // creator sent their own contract and only marked it as sent
};

export const PLATFORMS = ["Instagram", "YouTube", "Facebook", "X", "Brand website"] as const;

export const defaultClauses = (init: Partial<Clauses>): Clauses => ({
  creatorName: "",
  creatorAddress: "",
  brandName: "",
  brandAddress: "",
  deliverables: [],
  amountPaise: 0,
  paymentTermsDays: 30,
  advancePct: 0,
  usageMonths: 0,
  platforms: ["Instagram"],
  paidAmplification: false,
  exclusivityDays: 0,
  exclusivityCategory: "",
  revisions: 2,
  cancellation: "standard",
  ...init,
});

const CANCEL: Record<Clauses["cancellation"], string> = {
  flexible: "Either party may cancel before work starts with written notice and no charge. After work has started, the Creator is paid for work already completed.",
  standard: "Either party may cancel with 7 days' written notice. The Creator is paid for work already completed, and any advance already paid is not refunded for work done.",
  strict: "Once signed, the Brand may cancel only with 14 days' written notice and pays 50% of the total fee as a cancellation charge. The Creator keeps any advance paid.",
};

/** The agreement as plain sections: used by the preview, the PDF and the brand's share page. */
export function contractSections(c: Clauses): { heading: string; body: string[] }[] {
  const list = c.deliverables.length
    ? c.deliverables.map((d, i) => `${i + 1}. ${d.title || d.type}${d.due ? ` (due ${fmtDate(d.due, "en-IN", true)})` : ""}`)
    : ["Content as agreed between the parties in writing."];
  const advance = c.advancePct ? `${c.advancePct}% of the fee (${formatPaise((c.amountPaise * c.advancePct) / 100)}) is payable in advance, and the balance within ${c.paymentTermsDays} days of the final invoice.` : `The fee is payable within ${c.paymentTermsDays} days of the invoice date.`;
  return [
    { heading: "Parties", body: [`This Collaboration Agreement is between ${c.brandName || "the Brand"}${c.brandAddress ? `, ${c.brandAddress}` : ""} (the "Brand") and ${c.creatorName || "the Creator"}${c.creatorAddress ? `, ${c.creatorAddress}` : ""} (the "Creator").`] },
    { heading: "Deliverables", body: ["The Creator will produce and publish the following:", ...list] },
    { heading: "Fee and payment", body: [`The total fee is ${formatPaise(c.amountPaise)} plus applicable taxes. ${advance}`, "Payment is made directly to the Creator by UPI or bank transfer. Taxes, including any TDS, are the Brand's responsibility to deduct and deposit as the law requires."] },
    {
      heading: "Content usage",
      body: [
        c.usageMonths
          ? `The Brand may reuse the content on ${c.platforms.join(", ") || "its own channels"} for ${c.usageMonths} months from publication${c.paidAmplification ? ", including as paid advertisements" : ", but not as paid advertisements without written agreement"}.`
          : "The Creator publishes the content on their own channels. Any other use by the Brand, including paid advertising, needs a separate written agreement.",
        "The Creator keeps ownership of the content unless the parties agree otherwise in writing.",
      ],
    },
    { heading: "Exclusivity", body: [c.exclusivityDays ? `For ${c.exclusivityDays} days from publication, the Creator will not publish paid content for direct competitors of the Brand${c.exclusivityCategory ? ` in the category: ${c.exclusivityCategory}` : ""}.` : "No exclusivity applies."] },
    { heading: "Revisions", body: [`The fee includes up to ${c.revisions} round${c.revisions === 1 ? "" : "s"} of revisions per deliverable. Further revisions may be charged separately by agreement.`] },
    { heading: "Cancellation", body: [CANCEL[c.cancellation]] },
    { heading: "General", body: ["This agreement is the whole understanding between the parties on this collaboration. Changes must be in writing. Both parties will act in good faith and follow applicable advertising rules, including disclosure of paid partnerships."] },
  ];
}

export const DISCLAIMER = "This is a template to help creators and brands agree on the basics. It is not legal advice.";
