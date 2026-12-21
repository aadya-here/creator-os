# Kolabo — creator build plan

**Scope:** the creator experience only (PRD Module 1). Agencies and brands are out of scope here, except where a decision now avoids rework later.
**Based on:** `PRD-v1-launch.md` §5–§6, §8–§12, plus the landing brief.
**Written:** 15 Dec 2026 · **Updated:** 15 Dec 2026 with scope decisions (see §0)

---

## 0. Scope decisions (15 Dec 2026)

| Decision | What it means for this build |
|---|---|
| **No paid tiers / Razorpay for now** | No upgrade screen, purchases or entitlements. Every creator gets every feature. Invoices issued are still **counted** (so the free limit can be switched on later) but never blocked. Recording that a *brand* paid the creator stays: that's core. |
| **No WhatsApp messages sent by Kolabo** | Reminders go by push notification and in-app only. Sharing a contract or invoice *on* WhatsApp stays: it opens the creator's own WhatsApp with a link, costs nothing and needs no approval. |
| **No USD invoices** | INR only. |
| **Contract acceptance method: parked** | Build contracts up to "sent" and "viewed"; the Accept step waits for this decision. |
| **Pipeline layout** (not yet answered) | Default: stage-grouped list first, columns added in Phase C. |

---

## 1. The creator we're building for

**Riya** (primary): 22–28, Jaipur, Hindi-first, phone only, 20k–200k followers, 1–3 paid deals a month at ₹2k–15k. Not tool-savvy, doesn't read long screens, lives in WhatsApp.
**Arjun** (secondary): 25–32, metro, English/Hinglish, 4–8 deals a month, has an editor, cares about GST/TDS.

**Design rule:** every screen has to work for Riya on a ₹12,000 Android over patchy 4G, one-handed, in Hindi. If it works for her, it works for Arjun.

**Three promises the app must keep** (from the landing page):
1. Never miss a deadline.
2. Never chase a payment from memory.
3. Look professional to brands.

---

## 2. The journey, end to end

```
Landing ─► Sign up ─► Language ─► "Deal right now?" ─► Add deal (brand + ₹) ─► Pipeline
                                                                              │
     ┌────────────────────────────────────────────────────────────────────────┘
     ▼
 Move stage ─► Soft gate (one field or skip) ─► …Script ─► Shoot ─► Draft ─► Approved
     │                                                                    │
     │                          Contract (any time after Finalised) ◄─────┤
     ▼                                                                    ▼
 Reminders / calendar keep it moving                         Create invoice (≤3 taps) ─► WhatsApp
                                                                          │
                                         Brand opens link (viewed ✓) ◄────┘
                                                      │
                                     Pay via UPI ─► Creator marks paid ─► "Paisa mila" 🎉
                                                                          │
                                           Archive + verified portfolio entry + income
```

Every step below lists **what the creator sees**, **what we ask for**, **what we store**, and **what counts as done**.

---

## 3. Stage by stage

### 3.1 Sign up and onboarding (PRD §6.1)

**Built already:** Google sign-in, phone sign-in (phone.email), link a phone to a Google account, profiles with RLS.

**To build:**

| Screen | What the creator does | Notes |
|---|---|---|
| Language | Pick हिंदी / English (pre-selected from phone language) | Saved to `profiles.preferred_locale`; switchable anytime |
| One question | "Do you have a brand deal right now?" | **Yes** opens Add deal. **No** opens the pipeline with a sample deal they can open or dismiss |
| *(nothing else)* | — | GSTIN, UPI, PAN, logo, address: asked for only when the first contract or invoice needs them |

**Behind the scenes:** on first sign-in, create the creator's workspace (`kind = creator`), make them owner, seed the 8 default stages, create `portfolio_settings` (off).

**Done when:** a new user goes from landing to a logged deal in **under 90 seconds**. Target: ≥60% add a real deal in their first session.

### 3.2 Add a deal

**Asks for:** brand name (autocomplete from their brand book) and amount. Everything else is optional and collapsed: deliverables, payment terms (default 30 days), notes.

**Stores:** `brands` row (created if new), `deals` row in stage 1 "Initiation", `stage_events` entry.

**Details that matter:**
- Amount field: numeric keypad, formats as you type (`1,25,000`), stored in paise.
- Brand autocomplete works offline from cached brands.
- After saving: a short success moment, then back to the pipeline with the new card highlighted.

**Done when:** a deal saves with only brand + amount, in under a minute on first use.

### 3.3 Pipeline: the home screen (PRD §6.2)

**Two layouts behind one toggle** (keep whichever creators use more):
- **Columns:** stages scroll sideways, one column per stage.
- **List:** deals grouped by stage, vertical. Probably better for one-handed use.

**Column / group header:** `Draft ready · 3 · ₹85,000`

**Card shows:** brand, amount, next due date, deliverable progress (`2/3 approved`), and badges: ⚠ *missing info* (a gate was skipped), 🔴 *overdue*.

**Top of screen:** three numbers: *In pipeline* · *Paisa aana baaki* · *Received this month*. Same as the landing mock-up.

**Moving a deal:**
- **"Move to next stage" button** on every card (required; drag is unreliable on cheap phones).
- Drag between columns as an extra.
- Moves are **instant** (optimistic) and sync in the background; they queue if offline.

**Done when:** 30 active deals load in under 2 s on a mid-range Android over 4G; a move feels instant.

### 3.4 Stages and soft gates

| # | Stage (EN / HI) | Level | Gate: asked when entering | Skip allowed |
|---|---|---|---|---|
| 1 | Initiation / Baat shuru | Deal | — | — |
| 2 | Finalised / Deal pakki | Deal | Amount + deliverables list | Yes |
| 3 | Awaiting product & script / Product & script ka wait | Deliverable | Contract sent (make one or mark as sent) | Yes |
| 4 | Shot / Shoot ho gaya | Deliverable | Script (text, file or link) | Yes |
| 5 | Draft compiled / Draft ready | Deliverable | Raw clips link | Yes |
| 6 | Approved by brand / Brand ne approve kiya | Deliverable | Draft link | Yes |
| 7 | Invoice raised / Invoice bheja | Deal | Post link(s) + invoice | Yes |
| 8 | Payment received / Paisa mila | Deal | Payment date + amount | No (that *is* the action) |

**How a gate works:** moving opens a bottom sheet with that one field, **Save** and **Skip for now**. Skipping is logged (`stage_events.skipped_gate = true`) and badges the card until filled.

**Deal vs deliverable stages:** each deliverable moves through 3–6 on its own. The deal card shows the **earliest** deliverable's stage until all are Approved, then deal-level stages 7–8 apply. (Computed in a database view, never stored, so it can't drift.)

**Revisions:** "Revision requested" on a deliverable in Draft adds 1 to its revision count and keeps it in Draft.

**Custom stages (settings):** rename, reorder, hide, add; restore defaults.

### 3.5 Deal detail (PRD §6.3)

Top to bottom:
1. **Header:** brand, amount, stage, and **one primary action that changes with the stage**: Send contract → Add script → Add raw clips → Add draft → Create invoice → Mark paid.
2. **Deliverables:** each with its mini-stage, shoot/due dates, links, revision count.
3. **Timeline:** every stage move and document event, from `stage_events`.
4. **Documents:** contract, invoice(s), links.
5. **Notes.**
6. **Message brand:** opens WhatsApp to the brand contact.

### 3.6 Contract (PRD §6.4)

**When:** any time after Finalised; suggested by the stage 3 gate.

**Flow:** prefilled from the deal → creator adjusts clause options (dropdowns and toggles, not free legal text) → preview → **Send on WhatsApp**.

**Clauses:** parties, deliverables, amount, timelines, payment terms, usage rights (duration, platforms), exclusivity, revisions included, cancellation. Advanced clauses are Studio-only.

**Asks for profile details only if missing:** legal name, address (PAN last 4 optional).

**Status:** draft → sent → viewed (brand opened the link). **Accepted is parked (§0):** how the brand accepts (name + timestamp, or OTP) is undecided, so the Accept step is built once that's settled. "Not legal advice" disclaimer. Template must be lawyer-reviewed before launch.

### 3.7 Invoice (PRD §6.5)

**When:** from an approved deal (primary action at stage 6→7).

**The 3-tap promise** (when profile details exist): **Create invoice** → review (prefilled) → **Send on WhatsApp**.

**Prefilled:** line items from deliverables, creator and brand details, number, date, due date (from payment terms), GST if a GSTIN is set, TDS shown as expected deduction, UPI link + QR, bank details. Logo on Pro and above.

**First invoice only, asks for missing details**, one short screen: UPI ID (required), GSTIN (optional, with "Don't have one? Skip"), billing address. **Verified phone required** before the first invoice is issued; reuses the link-phone flow that exists today.

**Numbering:** `KOL/2026-27/0007`, sequential per financial year, assigned **at send** (drafts don't use numbers), never reused.

**Free limit: counted, not enforced (§0).** Every issued invoice increments a counter (drafts don't count; voided ones do), so the limit can be switched on later without migrating data. Nothing is blocked in this build.

**Share options:** WhatsApp (attach the PDF through the phone's share sheet where supported, otherwise a link), copy link, download PDF.

**Status:** draft → sent → viewed → paid, or overdue (past due date, not fully paid).

### 3.8 What the brand sees (PRD §6.8)

No account, no login. A clean mobile page at an unguessable link (`/i/…` or `/c/…`), hidden from search engines:
- **Contract:** the document, creator name, status. (**Accept** button added once the acceptance method is decided, §0.)
- **Invoice:** the document, amount, **Pay via UPI** (opens their UPI app), QR on desktop.
- Footer: "Sent with Kolabo: manage your creator deals" → landing page.
- Opening the page marks it **viewed** and notifies the creator ("Glow Theory opened your invoice").

### 3.9 Getting paid

- **Mark paid:** amount (prefilled) + date (today). Partial payments allowed; each is a row.
- Fully paid → deal moves to **Paisa mila** with the celebration, then **archives automatically** (Undo for 7 days).
- Kolabo never touches the money. The brand pays straight to the creator's UPI or bank.
- Overdue nudges to the creator at 7, 15 and 30 days (push), each with a **"Remind brand"** button that opens the creator's own WhatsApp with a polite follow-up already written. Kolabo itself sends nothing on WhatsApp.

### 3.10 Reminders and calendar (PRD §6.6)

- Each deliverable can have a **shoot date** and a **due date**.
- **Calendar:** week view by default, month optional, coloured by brand.
- **Reminders (opt-in):** morning digest ("Today: shoot for X; draft due to Y"), deadline tomorrow, invoice overdue at 7/15/30 days.
- **Channel:** push notifications (installed web app) plus the in-app notification list. **No WhatsApp reminders in this build (§0).**
- Ask for push permission **at a useful moment** (right after adding the first due date), not on first launch.

### 3.11 Brand book (PRD §6.7)

Created automatically from deals; editable. Shows contact details, deal history, total billed, **average days to pay**, and a "usually pays late" flag.

### 3.12 Archive and verified portfolio (PRD §6.9)

- **Archive:** completed and cancelled deals; search by brand, date, amount.
- **Portfolio** (`kolabo.in/@slug`, **off by default**): completed collaborations with brand names (optional), deliverable types, post links, and a **"verified via Kolabo"** mark for deals that went contract → delivery → payment recorded. **Rates never shown** unless turned on.
- Shareable from day one; it's the long-term reason creators stay.

### 3.13 Income (PRD §6.10)

- Received this month, still to come (sent, unpaid), pipeline value.
- Monthly chart, per-brand breakdown, financial-year tax summary (GST collected, TDS deducted).
- (The PRD puts the last three on Pro; with no paid tiers for now, everyone gets them.)

### 3.14 Upgrade (PRD §6.11): deferred

Not in this build (§0). Kept ready for later: the invoice counter, and tier names in plain words (*Just started getting deals* · *Doing this seriously* · *Running it like a business*), one-time payment, never monthly.

---

## 4. App structure

**Bottom tabs:** Pipeline · Calendar · Income · Brands · More.
**More:** Archive, Portfolio, Profile & business details, Stages, Notifications, Language, Privacy (export, delete account), Sign out.
**Floating action:** + New deal (on Pipeline and Calendar).

| Route | Screen |
|---|---|
| `/app` | Pipeline (home) |
| `/app/onboarding` | Language + first question |
| `/app/deals/new` | Add deal |
| `/app/deals/[id]` | Deal detail |
| `/app/deals/[id]/contract` | Contract builder |
| `/app/deals/[id]/invoice` | Invoice builder |
| `/app/calendar` | Calendar |
| `/app/income` | Income |
| `/app/brands`, `/app/brands/[id]` | Brand book |
| `/app/archive` | Archive |
| `/app/settings/*` | Profile, business details, stages, portfolio, notifications |
| `/c/[token]`, `/i/[token]` | Brand-facing contract / invoice |
| `/@[slug]` (→ `/p/[slug]`) | Public portfolio |

**Every list screen needs four states designed:** empty (with a helpful next step), loading (skeleton, not spinner), error (retry), offline (cached data + "will sync").

---

## 5. Data (creator scope)

All tables RLS-on; access through workspace membership; money in integer paise.

| Table | Used for |
|---|---|
| `profiles` ✅ | Name, verified phone, language |
| `workspaces`, `workspace_members` | The creator's workspace (owner); team access later (Studio) |
| `brands` | Brand book |
| `deals` | One brand deal; stage derived from deliverables |
| `deliverables` | Reel/story/post…, stage, dates, links, revisions |
| `stages` | Per-workspace stage list (defaults seeded) |
| `stage_events` | Timeline, skipped gates, portfolio verification |
| `contracts` | Clauses, PDF, share token, status, acceptance |
| `invoices`, `invoice_counters` | Invoices; per-FY numbering |
| `payments` | Full / partial payments |
| `usage_counters` | Invoices issued (counted for a future free limit; not enforced) |
| `portfolio_settings` | Public page settings |
| `notifications`, `push_subscriptions` | In-app + push |
| `audit_log` | Changes to invoices and payments |

**Agency-ready without building agencies:** keep `deals.billed_by` (always `creator` for now) and create an empty `deal_access` table. That way agencies later need no changes to existing data.

---

## 6. Things that run on their own

| Job | When | Does |
|---|---|---|
| Overdue check | Every hour | Marks invoices overdue; queues 7/15/30-day nudges |
| Morning digest | 8:00 IST daily | Today's shoots and deadlines, per opted-in creator |
| Deadline tomorrow | 18:00 IST daily | Deliverables due tomorrow |
| Auto-archive undo window | Daily | Finalises archives older than 7 days |

---

## 7. Language, look and feel

- **Every string** goes through the EN / HI dictionaries; Hinglish written for creators ("Paisa mila", "Paisa aana baaki"), reviewed by a native speaker before launch.
- **Numbers** in Indian format (₹1,25,000); **dates** as "12 Jan".
- **No accounting words:** "Paisa aana baaki", not "accounts receivable".
- **Visual language** carries over from the landing page: cream/ink/marigold/coral/mint, Bricolage headings, Motion springs.
- **Motion budget:** only transform and opacity; respect reduced motion; nothing that slows a budget phone.
- **Accessibility:** 44px tap targets, 4.5:1 contrast, works with large system font sizes.

---

## 8. Measuring it (PRD §12, creator events)

**Funnel:** signup → first deal → first invoice sent → first payment recorded → 10th invoice (purchase step returns when paid tiers do).

| Event | Fired when |
|---|---|
| `signup_completed` | Account + workspace created |
| `deal_created` (first, nth) | Deal saved |
| `stage_moved` (+ `gate_skipped`) | Any stage move |
| `contract_generated` / `_viewed` / `_accepted` | Contract lifecycle |
| `invoice_sent` / `_viewed`, `payment_recorded` | Invoice lifecycle |
| `deal_archived`, `portfolio_published` | End of deal |
| `share_page_opened` | Brand opens a contract/invoice page |

**Targets by end of March 2027:** ≥60% add a real deal in session one · ≥30% send an invoice within 30 days · ≥100 weekly active creators · ≥40% of 60-day-old deals reach "Paisa mila" in-app. (The purchase-conversion target waits for paid tiers.)

---

## 9. Build order

Each phase is usable on its own, so real creators can start early.

| Phase | Dates | Ships | Creator can… |
|---|---|---|---|
| **A. Foundations** | 16–31 Dec | Housekeeping (deploy, domain, dev database), full creator schema + RLS + tests, app shell, installable PWA, onboarding | Sign up, pick a language, land in their workspace |
| **B. Pipeline** | 1–12 Jan | Add deal, pipeline (columns + list), stage moves, soft gates, offline queue | Log and move real deals |
| **C. Deal detail** | 13–25 Jan | Deliverables, deal detail, timeline, revisions, brand book, stage settings. **10 alpha creators onboarded by hand** | Run a whole deal up to approval |
| **D. Documents** | 26 Jan – 8 Feb | Business details, contract, invoice + numbering + limit, brand share pages, payments, archive | Get from approval to paid over WhatsApp |
| **E. Retention** | 9–22 Feb | Calendar, push reminders, notifications, income, portfolio. **30 beta creators** | Stop forgetting; show their work |
| **F. Beta hardening** | 23 Feb – 1 Mar | Fixes from beta, contract Accept (if decided), offline and performance pass on budget phones | Rely on it day to day |
| **G. Launch** | March | Hindi review, legal pages, data export / delete, rate-card lead magnet | — |

With paid tiers and agencies out of scope, Phase F becomes a buffer week for beta feedback.

---

## 10. Risks specific to the creator flow

| Risk | Mitigation |
|---|---|
| Creators stop moving cards, pipeline goes stale | One-tap "Move to next stage", soft gates, morning digest, value shown before any data entry |
| First invoice asks for too much (GSTIN, UPI, address…) | One short screen, only what that invoice needs; GSTIN optional |
| Cheap phones struggle | Test every phase on a real budget Android over throttled 4G; skeletons, optimistic updates, small bundles |
| Push permission refused | Ask at a useful moment; fall back to the in-app notification list and the pipeline's overdue badges |
| phone.email only works on one domain | Production domain only; ask for a second client ID for preview deploys |
| Hindi feels translated | Native review in Phase G; keep strings short |

## 11. Decisions

| # | Question | Status |
|---|---|---|
| 1 | Pipeline layout: list first or both | **Open.** Default: list first, columns in Phase C |
| 2 | Starter price | **Not needed now:** paid tiers skipped |
| 3 | WhatsApp reminders in v1 | **No:** push and in-app only |
| 4 | Contract acceptance: name + timestamp or OTP | **Parked:** Accept step waits |
| 5 | USD invoices | **No:** INR only |
