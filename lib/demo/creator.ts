/**
 * Sample data for the signed-out creator demo (/demo/creator). Shaped like the database rows the real pages
 * read, typed with the components' own types so drift breaks the build. Dates are relative to today.
 */
import type { BoardDeal } from "@/components/app/pipeline";
import type { CalItem } from "@/components/app/calendar";
import type { IncomeData } from "@/components/app/income";
import type { ArchiveRow, BrandDeal, BrandRow, Note } from "@/components/app/lists";
import type { Brand, ContractRow, DealRow, Deliverable, EventRow, InvoiceRow } from "@/components/app/types";
import { addDays, financialYear, todayIST } from "@/lib/app/dates";
import type { Plan } from "@/lib/app/plans";
import { DEFAULT_ORDER, type StageRow } from "@/lib/app/stages";
import { average, paidOnTime, payDays, speedOf } from "@/lib/app/pay-speed";
import { summarize, yearsWithData, type TaxInvoice, type TaxPayment } from "@/lib/app/tax";

const LEVEL: Record<string, "deal" | "deliverable"> = {
  initiation: "deal", finalised: "deal", awaiting_script: "deliverable", shot: "deliverable", draft: "deliverable", approved: "deliverable", invoice_raised: "deal", payment_received: "deal",
};
const GATE: Record<string, string | null> = {
  initiation: null, finalised: "amount_deliverables", awaiting_script: "contract", shot: "script", draft: "raw_url", approved: "draft_url", invoice_raised: "post_url", payment_received: "payment",
};
export const stages: StageRow[] = DEFAULT_ORDER.map((key, i) => ({ id: `st-${key}`, key, custom_name: null, position: (i + 1) * 10, level: LEVEL[key], gate_field: GATE[key], is_hidden: false }));
const st = (key: string) => stages.find((s) => s.key === key)!;

export const creatorName = "Riya Sharma";
export const plan: Plan = { kind: "creator", paid: false, trialEndsAt: null, invoicesUsed: 8, invoiceLimit: 10 };

type DemoBrand = Brand & { since: string };
type DemoInvoice = InvoiceRow & { deal_id: string; date: string; sent_at: string | null; gst_paise: number; paid_on: string | null };
type DemoDeal = DealRow & { board: string; created: number; missing?: boolean };

function make() {
  const brand = (id: string, name: string, contact: string, extra: Partial<Brand> = {}): DemoBrand => ({
    id, name, contact_name: contact, phone: "9876543210", email: null, gstin: null, billing_address: null, notes: null, since: "", ...extra,
  });
  const brands: DemoBrand[] = [
    brand("b-mamaearth", "Mamaearth", "Neha Kapoor", { gstin: "07AADCH0954B1ZX", billing_address: "Honasa Consumer Ltd, Sector 44, Gurugram", notes: "Prefers drafts on WhatsApp before 6 pm." }),
    brand("b-boat", "boAt", "Kabir Mehta"),
    brand("b-sugar", "Sugar Cosmetics", "Ananya Rao"),
    brand("b-lenskart", "Lenskart", "Rohit Jain"),
    brand("b-bombay", "Bombay Shaving Co.", "Vikram Singh"),
    brand("b-nykaa", "Nykaa", "Priya Desai", { billing_address: "Nykaa E-Retail, Mumbai" }),
    brand("b-mokobara", "Mokobara", "Sahil Verma"),
    brand("b-wholetruth", "The Whole Truth", "Isha Menon"),
  ];

  const deal = (id: string, brand_id: string, title: string, rupees: number, board: string, created: number, extra: Partial<DemoDeal> = {}): DemoDeal => ({
    id, brand_id, title, value_paise: rupees * 100, status: "active", payment_terms_days: 30, notes: null, archived_at: null,
    stage_id: st(LEVEL[board] === "deliverable" ? "finalised" : board).id, board, created, ...extra,
  });
  const deals: DemoDeal[] = [
    deal("d-mamaearth", "b-mamaearth", "Winter skincare · 2 Reels + Story", 45000, "draft", -20),
    deal("d-boat", "b-boat", "Airdopes launch Reel", 30000, "draft", -18, { missing: true }),
    deal("d-sugar", "b-sugar", "YouTube integration", 60000, "awaiting_script", -10),
    deal("d-lenskart", "b-lenskart", "Blue-cut glasses Reel", 25000, "shot", -14),
    deal("d-bombay", "b-bombay", "1 Reel · 2 Stories", 18000, "awaiting_script", -6),
    deal("d-mokobara", "b-mokobara", "Travel Reel", 35000, "invoice_raised", -40),
    deal("d-nykaa", "b-nykaa", "Festive look · 2 Reels", 40000, "invoice_raised", -70),
    deal("d-wholetruth", "b-wholetruth", "Protein bar Reel", 22000, "finalised", -3),
    deal("d-newdm", "b-boat", "Diwali gifting (DM)", 15000, "initiation", -1),
    // finished
    deal("d-mama-old", "b-mamaearth", "Onion shampoo · 1 Reel", 35000, "payment_received", -90, { status: "archived", archived_at: addDays(todayIST(), -40) + "T10:00:00Z" }),
    deal("d-lens-old", "b-lenskart", "Monsoon Reel", 25000, "payment_received", -75, { status: "archived", archived_at: addDays(todayIST(), -16) + "T10:00:00Z" }),
    deal("d-truth-old", "b-wholetruth", "Peanut butter Reel", 22000, "payment_received", -55, { status: "archived", archived_at: addDays(todayIST(), -10) + "T10:00:00Z" }),
    deal("d-boat-cancel", "b-boat", "Rockerz Story", 12000, "finalised", -45, { status: "cancelled", archived_at: addDays(todayIST(), -30) + "T10:00:00Z" }),
    deal("d-nykaa-old", "b-nykaa", "Summer glow Reel", 30000, "payment_received", -380, { status: "archived", archived_at: addDays(todayIST(), -300) + "T10:00:00Z" }),
  ];

  const today = () => todayIST();
  const on = (n: number) => addDays(today(), n);

  const dl = (id: string, type: string, title: string, stageKey: string | null, due: number | null, extra: Partial<Deliverable> = {}): Deliverable => ({
    id, type, title, stage_id: stageKey ? st(stageKey).id : null, due_date: due === null ? null : on(due), shoot_date: null, revision_count: 0,
    script_text: null, script_url: null, raw_url: null, draft_url: null, post_url: null, ...extra,
  });
  const deliverables: Record<string, Deliverable[]> = {
    "d-mamaearth": [
      dl("v-me-1", "reel", "Reel 1 — Morning routine", "approved", -6, { script_url: "https://docs.google.com/document/d/reel1", raw_url: "https://drive.google.com/raw1", draft_url: "https://drive.google.com/draft1-v2", revision_count: 1 }),
      dl("v-me-2", "reel", "Reel 2 — Before / after", "draft", 0, { shoot_date: on(-3), script_url: "https://docs.google.com/document/d/reel2", raw_url: "https://drive.google.com/raw2", revision_count: 1 }),
      dl("v-me-3", "story", "Story — Swipe-up", "approved", -4, { draft_url: "https://drive.google.com/story" }),
    ],
    "d-boat": [dl("v-boat", "reel", "Launch Reel", "draft", 2, { revision_count: 2, raw_url: "https://drive.google.com/boat-raw" })],
    "d-sugar": [dl("v-sugar", "video", "YouTube integration", "awaiting_script", 5, { shoot_date: on(3) })],
    "d-lenskart": [dl("v-lens", "reel", "Blue-cut Reel", "shot", 4, { shoot_date: on(1), script_url: "https://docs.google.com/document/d/lens" })],
    "d-bombay": [dl("v-bsc-1", "reel", "Shaving kit Reel", "awaiting_script", 8), dl("v-bsc-2", "story", "Story pack", "awaiting_script", 9)],
    "d-mokobara": [dl("v-moko", "reel", "Travel Reel", "approved", -20, { post_url: "https://instagram.com/p/moko" })],
    "d-nykaa": [dl("v-nyk-1", "reel", "Festive look Reel 1", "approved", -50, { post_url: "https://instagram.com/p/nyk1" }), dl("v-nyk-2", "reel", "Festive look Reel 2", "approved", -48, { post_url: "https://instagram.com/p/nyk2" })],
    "d-wholetruth": [dl("v-wt", "reel", "Protein bar Reel", null, 12)],
    "d-newdm": [],
    "d-mama-old": [dl("v-mo", "reel", "Onion shampoo Reel", "approved", -60, { post_url: "https://instagram.com/p/onion" })],
    "d-lens-old": [dl("v-lo", "reel", "Monsoon Reel", "approved", -45, { post_url: "https://instagram.com/p/monsoon" })],
    "d-truth-old": [dl("v-to", "reel", "Peanut butter Reel", "approved", -35, { post_url: "https://instagram.com/p/pb" })],
  };

  /** Revision notes per deliverable (deliverable_revisions). */
  const revisions: Record<string, { id: string; note: string; created_at: string }[]> = {
    "v-me-2": [{ id: "r1", note: "Hook is too long — show the product in the first 3 seconds.", created_at: on(-1) + "T09:00:00Z" }],
    "v-me-1": [{ id: "r2", note: "Mention the SPF on screen as text, not only voice-over.", created_at: on(-9) + "T09:00:00Z" }],
    "v-boat": [{ id: "r3", note: "Use the black variant, not white.", created_at: on(-4) + "T09:00:00Z" }, { id: "r4", note: "Music too loud over the voice.", created_at: on(-2) + "T09:00:00Z" }],
  };

  const events: Record<string, EventRow[]> = {
    "d-mamaearth": [
      { id: 4, deliverable_id: "v-me-2", to_stage_id: st("draft").id, skipped_gate: false, gate_resolved_at: null, at: on(0) + "T08:30:00Z" },
      { id: 3, deliverable_id: "v-me-1", to_stage_id: st("approved").id, skipped_gate: false, gate_resolved_at: null, at: on(-2) + "T12:00:00Z" },
      { id: 2, deliverable_id: null, to_stage_id: st("finalised").id, skipped_gate: false, gate_resolved_at: null, at: on(-18) + "T12:00:00Z" },
      { id: 1, deliverable_id: null, to_stage_id: st("initiation").id, skipped_gate: false, gate_resolved_at: null, at: on(-20) + "T12:00:00Z" },
    ],
    "d-boat": [{ id: 5, deliverable_id: "v-boat", to_stage_id: st("draft").id, skipped_gate: true, gate_resolved_at: null, at: on(-5) + "T12:00:00Z" }],
  };

  const contracts: Record<string, ContractRow[]> = {
    "d-mamaearth": [{ id: "c-me", status: "viewed", share_token: "demo", sent_at: on(-17) + "T10:00:00Z", viewed_at: on(-17) + "T11:00:00Z", created_at: on(-18) + "T10:00:00Z" }],
    "d-lenskart": [{ id: "c-lk", status: "sent", share_token: "demo", sent_at: on(-12) + "T10:00:00Z", viewed_at: null, created_at: on(-12) + "T10:00:00Z" }],
  };

  const inv = (id: string, deal_id: string, n: number, rupees: number, sent: number, extra: Partial<DemoInvoice> = {}): DemoInvoice => {
    const total = rupees * 100;
    const fy = financialYear(on(sent));
    return {
      id, deal_id, number: `KOL/${fy}/${String(n).padStart(4, "0")}`, status: "sent", due_date: on(sent + 30), total_paise: Math.round(total * 1.18), gst_paise: Math.round(total * 0.18),
      tds_paise: Math.round(total * 0.1), share_token: "demo", created_at: on(sent) + "T10:00:00Z", date: on(sent), sent_at: on(sent) + "T10:00:00Z", paid_paise: 0, paid_on: null, ...extra,
    };
  };
  const paid = (rupees: number, on_: string) => ({ status: "paid", paid_paise: Math.round(rupees * 100 * 1.08), paid_on: on_ });
  const invoices: DemoInvoice[] = [
    inv("i-nykaa", "d-nykaa", 4, 40000, -42, { status: "viewed" }),
    inv("i-moko", "d-mokobara", 6, 35000, -24, { status: "viewed" }),
    inv("i-mama-old", "d-mama-old", 1, 35000, -67, paid(35000, on(-40))),
    inv("i-lens-old", "d-lens-old", 2, 25000, -36, paid(25000, on(-16))),
    inv("i-truth-old", "d-truth-old", 3, 22000, -28, paid(22000, on(-10))),
    inv("i-older-1", "d-mama-old", 5, 48000, -150, paid(48000, on(-128))),
    inv("i-older-2", "d-lens-old", 7, 30000, -110, paid(30000, on(-95))),
    inv("i-nykaa-old", "d-nykaa-old", 1, 30000, -345, paid(30000, on(-300))),
  ];

  const notes: Note[] = [
    { id: "n1", kind: "digest", payload: { title: "3 things today, Riya", body: "Shoot for Lenskart tomorrow · Mamaearth Reel 2 draft is due · Nykaa owes ₹43,200, 12 days late", url: "/app" }, created_at: on(0) + "T02:30:00Z", read_at: null },
    { id: "n2", kind: "viewed", payload: { title: "Mokobara opened your invoice", body: "₹41,300 · due in 6 days", url: "/app/deals/d-mokobara" }, created_at: on(0) + "T05:00:00Z", read_at: null },
    { id: "n3", kind: "overdue", payload: { title: "Nykaa payment is overdue", body: "Send a polite reminder on WhatsApp", url: "/app/deals/d-nykaa" }, created_at: on(-1) + "T04:00:00Z", read_at: null },
    { id: "n4", kind: "paid", payload: { title: "₹23,760 received", body: "The Whole Truth · paid in 18 days", url: "/app/deals/d-truth-old" }, created_at: on(-10) + "T09:00:00Z", read_at: on(-10) + "T10:00:00Z" },
  ];

  const calendarBlocks = [{ date: on(5), note: "Family function, no shoots" }];
  return { brands, deals, deliverables, revisions, events, contracts, invoices, notes, calendarBlocks };
}

/** Rebuilt once a day so relative dates ("due today", "12 days late") stay true on a long-running server. */
let cache: { day: string; data: ReturnType<typeof make> } | null = null;
export function demoData() {
  const day = todayIST();
  if (!cache || cache.day !== day) cache = { day, data: make() };
  return cache.data;
}

/* ───────── derived, the way the real pages compute them ───────── */

const today = () => todayIST();

export const brandName = (id: string) => demoData().brands.find((b) => b.id === id)?.name ?? "";
const dealInvoices = (id: string) => demoData().invoices.filter((i) => i.deal_id === id);

export function board(): BoardDeal[] {
  const { deals, deliverables } = demoData();
  return deals
    .filter((d) => d.status === "active")
    .map((d) => {
      const list = deliverables[d.id] ?? [];
      const approvedPos = st("approved").position;
      const s = st(d.board);
      const open = list.filter((x) => !x.stage_id || stages.find((y) => y.id === x.stage_id)!.position < approvedPos);
      return {
        id: d.id, brand_name: brandName(d.brand_id), value_paise: d.value_paise, stage_id: s.id, stage_key: s.key, stage_name: null, stage_position: s.position,
        deliverables_total: list.length, deliverables_approved: list.length - open.length,
        next_due_date: open.map((x) => x.due_date).filter((x): x is string => !!x).sort()[0] ?? null, missing_info: !!d.missing,
        created: d.created,
      };
    })
    .sort((a, b) => a.stage_position - b.stage_position || b.created - a.created)
    .map((x) => {
      const { created, ...row } = x;
      void created; // only used for sorting
      return row;
    }) as BoardDeal[];
}

export function dealPage(id: string) {
  const { brands, deals, deliverables, events, contracts, revisions, calendarBlocks } = demoData();
  const d = deals.find((x) => x.id === id);
  if (!d) return null;
  const b = brands.find((x) => x.id === d.brand_id)!;
  return {
    deal: d as DealRow,
    shownStageId: st(d.board).id,
    brand: b as Brand,
    stages,
    deliverables: (deliverables[id] ?? []).map((x) => ({ ...x, revisions: revisions[x.id] ?? [] })),
    events: events[id] ?? [],
    contracts: contracts[id] ?? [],
    invoices: dealInvoices(id) as InvoiceRow[],
    today: today(),
    undoable: d.status === "archived",
    blocks: calendarBlocks,
  };
}

export const blocks = () => demoData().calendarBlocks;

export function calendarItems(): CalItem[] {
  const { brands, deals, deliverables, invoices } = demoData();
  const idx = new Map(brands.map((b, i) => [b.id, i]));
  const items: CalItem[] = [];
  for (const d of deals.filter((x) => x.status === "active")) {
    for (const x of deliverables[d.id] ?? []) {
      const label = x.title || x.type;
      if (x.shoot_date) items.push({ id: `s${x.id}`, dealId: d.id, date: x.shoot_date, kind: "shoot", label, brand: brandName(d.brand_id), color: idx.get(d.brand_id) ?? 0 });
      if (x.due_date) items.push({ id: `d${x.id}`, dealId: d.id, date: x.due_date, kind: "due", label, brand: brandName(d.brand_id), color: idx.get(d.brand_id) ?? 0 });
    }
  }
  for (const i of invoices.filter((x) => x.status === "sent" || x.status === "viewed")) {
    const d = deals.find((x) => x.id === i.deal_id)!;
    if (i.due_date) items.push({ id: `i${i.id}`, dealId: d.id, date: i.due_date, kind: "invoice", label: i.number ?? "", brand: brandName(d.brand_id), color: idx.get(d.brand_id) ?? 0 });
  }
  return items;
}

export function income(): IncomeData {
  const { deals, invoices } = demoData();
  const t = today();
  const fy = financialYear(t);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${t.slice(0, 7)}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (5 - i));
    return { key: d.toISOString().slice(0, 7), paise: 0 };
  });
  const totals = new Map<string, number>();
  let thisMonth = 0;
  for (const i of invoices.filter((x) => x.paid_on)) {
    const m = months.find((x) => x.key === i.paid_on!.slice(0, 7));
    if (m) m.paise += i.paid_paise;
    if (i.paid_on!.slice(0, 7) === t.slice(0, 7)) thisMonth += i.paid_paise;
    const name = brandName(deals.find((d) => d.id === i.deal_id)!.brand_id);
    totals.set(name, (totals.get(name) ?? 0) + i.paid_paise);
  }
  const open = invoices.filter((i) => i.status === "sent" || i.status === "viewed");
  const owed = (i: DemoInvoice) => i.total_paise - i.tds_paise;
  return {
    thisMonth,
    toCome: open.reduce((n, i) => n + owed(i), 0),
    overdue: open.filter((i) => i.due_date && i.due_date < t).reduce((n, i) => n + owed(i), 0),
    pipeline: board().filter((b) => b.stage_key !== "payment_received" && b.stage_key !== "invoice_raised").reduce((n, b) => n + b.value_paise, 0),
    months,
    brands: [...totals].map(([name, paise]) => ({ name, paise })).sort((a, b) => b.paise - a.paise),
    tax: yearsWithData(fy, taxInvoices(), taxPayments()).map((y) => summarize(y, taxInvoices(), taxPayments())),
  };
}

const taxInvoices = (): TaxInvoice[] => {
  const { deals, invoices } = demoData();
  return invoices.map((i) => ({
    number: i.number, date: i.date, status: i.status, brand: brandName(deals.find((d) => d.id === i.deal_id)!.brand_id),
    subtotal: i.total_paise - i.gst_paise, gst: i.gst_paise, tds: i.tds_paise, total: i.total_paise,
  }));
};
const taxPayments = (): TaxPayment[] => demoData().invoices.filter((i) => i.paid_on).map((i) => ({ received_on: i.paid_on!, amount: i.paid_paise }));

const asPaid = (i: { id: string; status: string; sent_at: string | null }) => ({ id: i.id, status: i.status, sent_on: i.sent_at ? i.sent_at.slice(0, 10) : null });

export function brandRows(): BrandRow[] {
  const { brands, deals, invoices } = demoData();
  const t = today();
  return brands.map((b) => {
    const ids = deals.filter((d) => d.brand_id === b.id).map((d) => d.id);
    const mine = invoices.filter((i) => ids.includes(i.deal_id));
    const late = mine.some((i) => i.status !== "paid" && !!i.due_date && i.due_date < t);
    const avgDays = average(payDays(mine.map(asPaid), mine.filter((i) => i.paid_on).map((i) => ({ invoice_id: i.id, received_on: i.paid_on! }))).map((x) => x.days));
    return { id: b.id, name: b.name, contact: b.contact_name, deals: ids.length, billed: mine.reduce((n, i) => n + i.total_paise, 0), late, avgDays, speed: speedOf(avgDays, late) };
  });
}

export function brandPage(id: string) {
  const { brands, deals, invoices } = demoData();
  const b = brands.find((x) => x.id === id);
  if (!b) return null;
  const mine = deals.filter((d) => d.brand_id === id);
  const invs = invoices.filter((i) => mine.some((d) => d.id === i.deal_id));
  const gaps = payDays(invs.map(asPaid), invs.filter((i) => i.paid_on).map((i) => ({ invoice_id: i.id, received_on: i.paid_on! }))).map((x) => x.days);
  const t = today();
  return {
    brand: b as Brand,
    deals: mine.map((d): BrandDeal => ({ id: d.id, title: d.title, value: d.value_paise, status: d.status, stage: d.board })),
    billed: invs.reduce((n, i) => n + i.total_paise, 0),
    avgDays: average(gaps),
    lateCount: invs.filter((i) => i.status !== "paid" && !!i.due_date && i.due_date < t).length,
  };
}

export function archiveRows(): ArchiveRow[] {
  const { deals, invoices } = demoData();
  return deals
    .filter((d) => d.status !== "active")
    .sort((x, y) => (y.archived_at ?? "").localeCompare(x.archived_at ?? ""))
    .map((d) => {
      const mine = invoices.filter((i) => i.deal_id === d.id);
      const onTime = paidOnTime(mine, mine.filter((i) => i.paid_on).map((i) => ({ invoice_id: i.id, received_on: i.paid_on! })));
      return { id: d.id, brand: brandName(d.brand_id), title: d.title, value: d.value_paise, stage: "", status: d.status, at: d.archived_at, onTime };
    });
}

/** Invoices that can take a payment, for the "Mark paid" sheet. */
export function payable(dealId: string) {

  return dealInvoices(dealId)
    .filter((i) => i.status === "sent" || i.status === "viewed")
    .map((i) => ({ id: i.id, number: i.number ?? "", remainingPaise: i.total_paise - i.tds_paise - i.paid_paise }));
}
