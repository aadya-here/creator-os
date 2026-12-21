/** Sample data for the agency and business demos (/demo/agency, /demo/business). Relative to today. */
import type { BoardDeal } from "@/components/app/pipeline";
import { addDays, todayIST } from "@/lib/app/dates";
import type { Plan } from "@/lib/app/plans";
import { stages } from "./creator";

const on = (n: number) => addDays(todayIST(), n);
const trialEnds = (days: number) => new Date(Date.now() + days * 864e5).toISOString();

/* ───────── agency: Spotlight Talent ───────── */

export const agencyPlan = (): Plan => ({ kind: "agency", paid: false, trialEndsAt: trialEnds(12), invoicesUsed: null, invoiceLimit: 10 });

export type RosterCreator = { id: string; name: string; niche: string; language: string; followers: string; inPlayPaise: number; cutPaise: number; deals: number; next: string; nextTone: "plain" | "warn" | "bad" };
export const roster: RosterCreator[] = [
  { id: "riya", name: "Riya Sharma", niche: "Beauty", language: "Hindi", followers: "410k", inPlayPaise: 2_85_000_00, cutPaise: 57_000_00, deals: 9, next: "Mamaearth draft due today", nextTone: "warn" },
  { id: "arjun", name: "Arjun Kale", niche: "Tech", language: "Marathi", followers: "220k", inPlayPaise: 1_60_000_00, cutPaise: 32_000_00, deals: 4, next: "boAt invoice 9 days late", nextTone: "bad" },
  { id: "pooja", name: "Pooja Nair", niche: "Food", language: "Malayalam", followers: "180k", inPlayPaise: 90_000_00, cutPaise: 18_000_00, deals: 3, next: "2 deals ready to invoice", nextTone: "plain" },
  { id: "mohit", name: "Mohit Singh", niche: "Fitness", language: "Hindi", followers: "640k", inPlayPaise: 3_20_000_00, cutPaise: 64_000_00, deals: 6, next: "2 shoots this week", nextTone: "plain" },
  { id: "sana", name: "Sana Qureshi", niche: "Fashion", language: "Urdu / Hindi", followers: "95k", inPlayPaise: 48_000_00, cutPaise: 9_600_00, deals: 2, next: "Contract waiting to be signed", nextTone: "plain" },
];

export const agencyStats = () => ({
  commissionMonth: 1_18_500_00,
  paidDeals: 9,
  inPlay: roster.reduce((n, c) => n + c.inPlayPaise, 0),
  owedToCreators: 4_74_000_00,
  overdue: 2,
  lateDrafts: 3,
});

const st = (key: string) => stages.find((s) => s.key === key)!;
const bd = (id: string, creator: string, brand: string, rupees: number, stage: string, due: number | null, approved = 0, total = 1, missing = false): BoardDeal => ({
  id, brand_name: `${brand} · ${creator}`, value_paise: rupees * 100, stage_id: st(stage).id, stage_key: stage, stage_name: null, stage_position: st(stage).position,
  deliverables_total: total, deliverables_approved: approved, next_due_date: due === null ? null : on(due), missing_info: missing,
});
export const agencyBoard = (): BoardDeal[] => [
  bd("a1", "Sana", "FabIndia", 28000, "initiation", null, 0, 0),
  bd("a2", "Mohit", "MuscleBlaze", 90000, "finalised", 9, 0, 2),
  bd("a3", "Riya", "Sugar Cosmetics", 60000, "awaiting_script", 5),
  bd("a4", "Pooja", "Licious", 35000, "awaiting_script", 7),
  bd("a5", "Mohit", "Puma", 1_20000, "shot", 2, 0, 3),
  bd("a6", "Riya", "Mamaearth", 45000, "draft", 0, 2, 3),
  bd("a7", "Arjun", "OnePlus", 70000, "draft", 3, 0, 1, true),
  bd("a8", "Pooja", "Swiggy", 55000, "approved", null, 1, 1),
  bd("a9", "Arjun", "boAt", 40000, "invoice_raised", null, 1, 1),
].sort((a, b) => a.stage_position - b.stage_position);

export type Payout = { id: string; creator: string; brand: string; billedBy: "agency" | "creator"; grossPaise: number; pct: number; status: "owed" | "paid" | "waiting"; date: string };
export const payouts = (): Payout[] => [
  { id: "p1", creator: "Riya Sharma", brand: "Nykaa", billedBy: "agency", grossPaise: 40_000_00, pct: 20, status: "owed", date: on(-2) },
  { id: "p2", creator: "Mohit Singh", brand: "Decathlon", billedBy: "agency", grossPaise: 1_10_000_00, pct: 20, status: "owed", date: on(-1) },
  { id: "p3", creator: "Pooja Nair", brand: "Zomato", billedBy: "creator", grossPaise: 30_000_00, pct: 15, status: "waiting", date: on(-6) },
  { id: "p4", creator: "Arjun Kale", brand: "Noise", billedBy: "agency", grossPaise: 65_000_00, pct: 20, status: "paid", date: on(-9) },
  { id: "p5", creator: "Riya Sharma", brand: "The Whole Truth", billedBy: "creator", grossPaise: 22_000_00, pct: 20, status: "paid", date: on(-12) },
];

/* ───────── business: Glow Theory (D2C skincare) ───────── */

export const businessPlan = (): Plan => ({ kind: "business", paid: false, trialEndsAt: trialEnds(15), invoicesUsed: null, invoiceLimit: 10 });

export type Campaign = { id: string; name: string; budgetPaise: number; spentPaise: number; creators: number; live: number; total: number; ends: string; status: "live" | "planning" | "done" };
export const campaigns = (): Campaign[] => [
  { id: "winter", name: "Winter glow launch", budgetPaise: 3_00_000_00, spentPaise: 2_10_000_00, creators: 6, live: 5, total: 12, ends: on(14), status: "live" },
  { id: "sunscreen", name: "Sunscreen summer push", budgetPaise: 1_50_000_00, spentPaise: 0, creators: 4, live: 0, total: 8, ends: on(75), status: "planning" },
  { id: "diwali", name: "Diwali gift boxes", budgetPaise: 2_00_000_00, spentPaise: 1_92_000_00, creators: 8, live: 16, total: 16, ends: on(-40), status: "done" },
];

export type Approval = { id: string; creator: string; handle: string; what: string; campaign: string; due: string; round: number };
export const approvals = (): Approval[] => [
  { id: "ap1", creator: "Riya Sharma", handle: "@riyacooks", what: "Reel 2 — Before / after", campaign: "Winter glow launch", due: on(0), round: 2 },
  { id: "ap2", creator: "Kavya Iyer", handle: "@kavyaskin", what: "Story set — routine", campaign: "Winter glow launch", due: on(1), round: 1 },
  { id: "ap3", creator: "Neel Arora", handle: "@neelgrooms", what: "Reel — men's winter care", campaign: "Winter glow launch", due: on(3), round: 1 },
];

export type BizInvoice = { id: string; creator: string; number: string; amountPaise: number; tdsPaise: number; due: string; status: "due" | "late" | "paid" };
export const bizInvoices = (): BizInvoice[] => [
  { id: "bi1", creator: "Kavya Iyer", number: "KOL/2026-27/0012", amountPaise: 41_300_00, tdsPaise: 3_500_00, due: on(-4), status: "late" },
  { id: "bi2", creator: "Riya Sharma", number: "KOL/2026-27/0009", amountPaise: 53_100_00, tdsPaise: 4_500_00, due: on(6), status: "due" },
  { id: "bi3", creator: "Neel Arora", number: "KOL/2026-27/0003", amountPaise: 29_500_00, tdsPaise: 2_500_00, due: on(18), status: "due" },
  { id: "bi4", creator: "Meher Gill", number: "KOL/2026-27/0021", amountPaise: 23_600_00, tdsPaise: 2_000_00, due: on(-20), status: "paid" },
];

export type BizCreator = { id: string; name: string; handle: string; niche: string; followers: string; deals: number; onTime: string; rate: string };
export const bizCreators = (): BizCreator[] => [
  { id: "c1", name: "Riya Sharma", handle: "@riyacooks", niche: "Beauty · Hindi", followers: "410k", deals: 3, onTime: "100%", rate: "₹45,000 / Reel" },
  { id: "c2", name: "Kavya Iyer", handle: "@kavyaskin", niche: "Skincare · Tamil", followers: "260k", deals: 2, onTime: "90%", rate: "₹35,000 / Reel" },
  { id: "c3", name: "Neel Arora", handle: "@neelgrooms", niche: "Grooming · English", followers: "150k", deals: 1, onTime: "—", rate: "₹25,000 / Reel" },
  { id: "c4", name: "Meher Gill", handle: "@meherglow", niche: "Beauty · Punjabi", followers: "120k", deals: 2, onTime: "100%", rate: "₹20,000 / Reel" },
];
