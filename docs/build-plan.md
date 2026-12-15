# Kolabo v1 — build plan

**Source:** `PRD-v1-launch.md` (Modules 1 and 2) · **Written:** 15 Dec 2026 · **Builder:** solo
**Stack (decided):** Next.js 16 (App Router) · Supabase (Postgres + RLS, Auth, Storage, Cron) · Tailwind 4 · Motion · phone.email for phone verification · Razorpay

---

## 0. Where we are today

| Area | Status |
|---|---|
| Landing page (creator / agency / brand modes, EN + Hinglish, `/hi`) | Done, on branch `landing-page` |
| Waitlist / demo / brand forms → `/api/interest` | Done; needs `WAITLIST_WEBHOOK_URL` to actually store |
| Auth: Google (Supabase OAuth) | Done, tested |
| Auth: phone via phone.email, link phone to Google account | Done; works only on the domain registered with phone.email |
| `profiles` + `phone_verifications` tables with RLS | Done, migration applied |
| Everything else in the PRD | Not started |

**Housekeeping before M0 work (½ day):**
1. Commit the phone.email switch (Eko files are still in `aae248e`; the working tree deletes them).
2. Drop the unused `otp_requests` table.
3. Deploy to Vercel and connect the domain. Register that domain with phone.email.
4. Create a **second Supabase project for development**. Today dev and prod share one database, so every test writes to production data.
5. Write the `CLAUDE.md` the PRD refers to (it doesn't exist yet): decisions, conventions, money in paise, RLS rules.
6. Add error monitoring (Sentry free tier) and analytics (PostHog free tier). The PRD's §12 funnel needs events from day one.

---

## 1. Decisions to lock before building

These shape the schema or architecture. Each one has a recommendation; change it now rather than mid-build.

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | Where deal stage lives | Each deliverable stores `stage_id`; the deal's current stage is **derived in a SQL view** (`deal_board`) | PRD §6.2: the deal shows the earliest deliverable stage until all are Approved. Deriving it means it can't drift. |
| D2 | Invoice numbers | Assigned **when an invoice is issued (sent)**, not at draft, by a single `issue_invoice()` database function that locks a per-workspace, per-financial-year counter | PRD §5 and §11: sequential per FY, never reused. Drafts don't consume numbers; voided invoices keep theirs. |
| D3 | Free 10-invoice limit | Enforced **inside `issue_invoice()`** in the database, not only in the UI | Can't be bypassed by calling the API directly. |
| D4 | How the app talks to the database | Server Actions + Supabase server client under RLS for writes; Supabase client reads for the pipeline | One security model (RLS) everywhere; the service role only for webhooks, cron and public share pages. |
| D5 | Instant UI + offline (PRD §11) | TanStack Query with optimistic mutations and a **persisted mutation queue** (IndexedDB) | Stage moves must feel instant and survive bad 4G. |
| D6 | Public share pages | Unguessable 128-bit token; page data comes from a `SECURITY DEFINER` function `get_shared_document(token)`, never from anonymous table access | Brands have no account; RLS stays closed to anonymous users. |
| D7 | PDFs | `@react-pdf/renderer` in a route handler → private Supabase Storage bucket → short-lived signed URLs | No headless browser to run; works on Vercel. |
| D8 | i18n inside the app | Keep the typed dictionary pattern from the landing (`messages/en.ts`, `messages/hi.ts`), locale from `profiles.preferred_locale`; numbers and dates through `Intl` with `en-IN` | Already working; no extra library. |
| D9 | PWA + push | Web app manifest + Serwist service worker; Web Push with VAPID keys | PRD: no native apps; push is the default reminder channel. |
| D10 | Scheduled jobs | Supabase Cron calling a protected route (`/api/cron/*`) every 15 min / daily | Reminders, overdue status, digests. |
| D11 | WhatsApp messages from Kolabo | **Defer to M3.** Until then all sharing uses `wa.me` links and the Web Share API (free, no approval needed) | PRD open question 3 (Meta direct vs provider) doesn't block M0–M2. |
| D12 | Portfolio URL `kolabo.in/@slug` | Route `app/p/[slug]` plus a rewrite from `/@:slug` | Next.js can't name a folder `@slug` (`@` is reserved for parallel routes). |

---

## 2. Milestones

Dates are the PRD's. Each milestone ends with its acceptance checks passing on a mid-range Android phone over throttled 4G.

### M0 — Foundations · 16–31 Dec 2026

**Goal:** the whole data model with RLS, a signed-in app shell, and onboarding up to "add your first deal".

1. **Schema, one migration per area** (all money in integer paise, all tables RLS-on):
   - `workspaces`, `workspace_members` (+ create a creator workspace on first sign-in)
   - `brands`, `deals`, `deal_access`, `deliverables`, `stages` (seeded defaults per workspace), `stage_events`
   - `contracts`, `invoices`, `invoice_counters`, `payments`
   - `agency_creator_links`, `entitlements`, `purchases`, `usage_counters`
   - `portfolio_settings`, `notifications`, `audit_log`
   - Build the agency tables **now**, even though the agency UI is M4. M4 then becomes UI-only, which it has to be: the PRD gives agencies 6 days.
2. **RLS helper functions:** `is_member(workspace_id, min_role)` and `can_access_deal(deal_id, permission)`. The latter covers ownership and `deal_access`. Every policy uses these two.
3. **RLS test suite:** a script that signs in as creator A, creator B, agency member and agency viewer, and asserts §8's permission table row by row. Run it in CI against the dev project.
4. **App shell:** bottom tab bar (Pipeline · Calendar · Income · Brands · More), language switch, safe-area padding, 44px targets.
5. **PWA:** manifest, icons, service worker with offline app shell, install prompt.
6. **Onboarding (PRD §6.1):** language → "Do you have a brand deal right now?" → Yes opens Add deal; No shows the pipeline with a dismissible sample deal.
7. **Analytics wiring:** `signup_completed`, plus a typed `track()` helper for the rest of §12.

**Done when:** a new user signs up (Google or phone), lands in their own workspace, and can't read anything from another workspace (RLS tests green).

### M1 — Private alpha · 1–25 Jan 2027

**Goal:** creators run real deals through the pipeline. 10 creators onboarded by hand.

1. **Add deal** with only brand + amount required; brand autocomplete creates brand-book entries (§6.1, §6.7).
2. **Pipeline home (§6.2):**
   - Column view (horizontal scroll) **and** stage-grouped list, behind a toggle. Track which one people keep.
   - Column header: count + total ("Draft · 3 · ₹85,000").
   - Card: brand, value, next due date, deliverable progress ("2/3 approved"), *missing info* and *overdue* badges.
   - **"Move to next stage" button** (required) plus drag as an extra.
3. **Soft gates:** a bottom sheet asks for the stage's one field, with "Skip for now". Skips are logged in `stage_events.skipped_gate` and badge the card.
4. **Deliverables:** types, mini-stage, shoot and due dates, script, raw, draft and post links, and a "Revision requested" action that increments `revision_count`.
5. **Deal detail (§6.3):** header with a stage-aware primary action, deliverables, timeline from `stage_events`, documents, notes, and "Message brand" via `wa.me`.
6. **Stage settings:** rename, reorder, hide, add, restore defaults.
7. **Brand book (§6.7):** contact details, deal history, total billed. Average days to pay fills in once payments exist in M2.
8. **Optimistic updates + offline queue (D5)** for stage moves and form drafts.
9. **Hindi copy** for everything above (native review in M5).

**Done when:** 30 active deals load in under 2 s on a mid-range Android over 4G; moving a card is instant and syncs in the background; a deal can be logged in under a minute.

### M2 — Documents · 26 Jan – 8 Feb 2027

**Goal:** contract → invoice → paid, all over WhatsApp.

1. **Profile details at the moment they're needed (§6.1):** GSTIN, PAN last 4, UPI ID, address and logo are asked for only when the first contract or invoice needs them.
2. **Contract generator (§6.4):** template with clause options (dropdowns and toggles), PDF, share link, status draft → sent → viewed → accepted. The brand accepts with name + timestamp. "Not legal advice" disclaimer. The template needs a lawyer's review before launch.
3. **Invoices (§6.5):**
   - Prefilled from deliverables; GST if a GSTIN is set; TDS shown as expected deduction; UPI deep link + QR; bank details.
   - Numbering via `issue_invoice()` (D2); free limit enforced there (D3). The 11th issue shows the upgrade screen (purchase itself comes in M3).
   - Share: WhatsApp first (Web Share API with the PDF where supported, `wa.me` link otherwise), copy link, download.
   - Status draft → sent → viewed → paid / overdue (cron marks overdue).
4. **Payments:** record full or partial; fully paid moves the deal to "Payment received" and archives it, with a 7-day undo. Audit log on payments and invoice edits.
5. **Public share pages (§6.8):** `/c/[token]` and `/i/[token]`, `noindex`, record `viewed_at`, "Accept" and "Pay via UPI" buttons, "Sent with Kolabo" footer linking to the landing page.
6. **Archive** with search by brand, date, value.
7. **Phone required before first invoice:** reuse the link-phone flow that already exists.

**Done when:** from an approved deal, create + share an invoice in ≤ 3 taps with profile details already filled; numbers are sequential per FY with no gaps from drafts; the limit can't be bypassed through the API.

### M3 — Closed beta · 9–22 Feb 2027

**Goal:** nothing is forgotten, and creators can pay. 30 creators.

1. **Calendar (§6.6):** week view default, month optional, coloured by brand.
2. **Reminders:** opt-in morning digest, deadline-tomorrow, invoice overdue at 7 / 15 / 30 days, by push. WhatsApp reminders only after D11 is resolved, with the fair-use cap (e.g. 30/month).
3. **Notifications (§9):** contract/invoice viewed, contract accepted, deadline, overdue; in-app list + push.
4. **Income dashboard (§6.10):** free (received this month, still to come, pipeline value); Pro (monthly chart, per-brand, FY tax summary with GST collected and TDS deducted).
5. **Portfolio (§6.9):** opt-in `/@slug`, "verified via Kolabo" for deals that went contract → delivery → payment, rates hidden by default.
6. **Upgrade + Razorpay (§6.11):** tier screen in plain words, Razorpay Orders (UPI first), signed webhook → `purchases` + `entitlements` (idempotent), features unlock without reload, upgrade charges the difference, purchase GST invoice by email.

**Done when:** a test creator gets a morning digest push; a test purchase unlocks invoicing instantly; the portfolio shows only completed, opted-in deals.

### M4 — Agencies · 23–28 Feb 2027 (high risk: 6 days)

Possible only because M0 built the agency tables and RLS. Scope:

1. Agency workspace setup + team invites with roles (§7.1).
2. Invite a creator by phone / WhatsApp link; accept inside the app or through signup; one agency per creator; the creator can end the link with a clear explanation of what the agency keeps (§7.2).
3. Roster pipeline with creator name and photo on cards, filters by creator, brand, stage and owner (§7.3).
4. Billing mode per deal (`billed_by`), commission and payouts, CSV export (§7.4–7.5).
5. Agency dashboard: roster list, due this week, overdue with one-tap WhatsApp follow-up (§7.6).
6. Agency subscription on Razorpay: ₹2,000 + ₹299 per linked creator, 14-day setup period, read-only after non-payment (§7.7).

**If time runs short, cut in this order:** CSV export → agency dashboard extras → team roles beyond owner/member. Never cut the RLS checks.

### M5 — Community launch · March 2027

Beta fixes, native Hindi copy review, rate-card lead magnet on the landing page, privacy policy + terms + DPDPA consent, data export and account deletion in settings, daily backups confirmed, performance pass on a budget phone.

---

## 3. Calendar view

| Weeks | Milestone | Main output |
|---|---|---|
| 15–17 Dec | Housekeeping | Deploy, domain, dev project, CLAUDE.md |
| 18–31 Dec | M0 | Schema + RLS + tests, shell, PWA, onboarding |
| 1–12 Jan | M1a | Add deal, pipeline, soft gates, deliverables |
| 13–25 Jan | M1b | Deal detail, brand book, offline queue, alpha users |
| 26 Jan – 8 Feb | M2 | Contracts, invoices, share pages, payments |
| 9–22 Feb | M3 | Calendar, reminders, income, portfolio, Razorpay |
| 23–28 Feb | M4 | Agencies (UI on top of M0 schema) |
| March | M5 | Launch polish |

---

## 4. Before launch (outside the code)

- Lawyer-reviewed contract template · privacy policy and terms (DPDPA) · company GSTIN · Razorpay merchant account (KYC takes days: start in January) · phone.email pricing after the free 6 months · WhatsApp Business API provider decision (if M3 includes WhatsApp reminders).

## 5. Open questions (from PRD §15, plus new)

1. Starter price ₹499 vs ₹999. The landing already says "from ₹499 launch price".
2. Contract acceptance: name + timestamp, or OTP? (Name + timestamp is the M2 plan.)
3. WhatsApp reminders: Meta direct or a provider (D11).
4. Which tier gets USD invoicing.
5. Agency billing: per linked creator, or per creator with an active deal that month.
6. **New:** phone.email allows one domain. Do we need a separate client ID for staging/preview deploys?
7. **New:** what happens to a phone-only account's data when it's merged into a Google account? (Today it's deleted because it has no data. From M1 onward, deals must move across first.)
