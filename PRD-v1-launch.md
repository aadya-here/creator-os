# PRD — Kolabo v1 (launch build)

**Scope:** Module 1 (creator workflow + portfolio), Module 2 (agency workspace), and a business (brand-side) role that is demo + "we'll call you" in v1 (§7b)
**Status:** Ready for build · December 2026
**Target:** MVP in creators' hands by late January 2027; agency workspace by end of February 2027
**Owner:** Vivek (solo builder)
**Related:** `CLAUDE.md` (decisions and conventions), `docs/future-builds/CLAUDE.md` (modules 3–5), `Kolabo Unit Economics.xlsx`

---

## 1. Summary

Kolabo lets an Indian creator run every brand deal from one phone screen: log the deal when a brand reaches out, move it through production stages, send a contract and an invoice over WhatsApp, and see when the money arrives. Talent agencies get one workspace to run the same pipeline across their whole roster.

v1 wins on three things competitors don't do: it works in Hindi for creators with no laptop, it collects the right information at the moment each stage changes (instead of a long form up front), and it turns every finished deal into a verified portfolio entry.

## 2. Problem

- Creators manage deals in WhatsApp chats, memory and their camera roll. Deadlines get missed, follow-ups depend on memory, and payments are chased late or not at all.
- Most deal work happens *before* the invoice exists (script approval, product shipment, drafts, revisions). Invoicing tools ignore that part; Notion-style tools need setup creators won't do.
- Many regional creators work only from a phone, in Hindi, and are put off by English, accounting-style software.
- Talent agencies run 5–30 creators across WhatsApp groups and spreadsheets, with no single view of what's due, what's invoiced and what's unpaid, and no clean record of their commission.

## 3. Goals and non-goals

### Goals (by end of Q1 2027)
1. A creator can log a real deal in under a minute on first use.
2. A creator can send a contract and a GST-ready invoice over WhatsApp from an approved deal in three taps or fewer.
3. No deliverable deadline or overdue payment is forgotten: reminders and a calendar cover both.
4. An agency can see every deal across its roster in one pipeline and track its commission.
5. Every completed deal becomes a verified portfolio entry.

### Success metrics
| Metric | Target by end of March 2027 |
|---|---|
| Activation: adds a real deal in the first session | ≥ 60% of signups |
| Sends at least one invoice within 30 days | ≥ 30% of signups |
| Weekly active creators | ≥ 100 |
| Paying agencies | 3–5 |
| Lifetime-tier purchases among creators who reach 10 invoices | ≥ 25% (to validate pricing) |
| Deals reaching "Payment received" in-app | ≥ 40% of deals older than 60 days |

### Non-goals (v1)
Brand accounts beyond the v1 business demo and call-back (§7b), hiring posts, discovery, barter deals, retainers, milestone invoicing, holding or moving money, automatic payment detection, AI features, native apps, languages beyond Hindi and English. See `CLAUDE.md` section 10.

## 4. Users

| Persona | Description | Main need |
|---|---|---|
| **Riya, regional creator** | 22–28, Hindi-first, 20k–200k followers, food/lifestyle, Jaipur. Phone only. 1–3 paid deals a month at ₹2k–15k. | Not forget deadlines; get paid on time; look professional to brands |
| **Arjun, metro full-timer** | 25–32, English/Hinglish, 200k+ followers, 4–8 deals a month, has an editor. | One place for many parallel deals; GST/TDS handled; team access |
| **Neha, talent manager** | Runs a 3-person agency managing 12 creators. Lives on WhatsApp. | One view of the roster's deals; commission tracking; look organised to brands |
| **Kabir, D2C marketing lead** | Runs creator campaigns for a skincare brand, 10–30 creators a quarter. | See campaigns, approve drafts, pay creator invoices on time (v1: a demo and a call, §7b) |

## 5. Core concepts and data model

All tables use RLS. All access is through workspace membership. Money is integer paise.

### Entities

**workspaces** — `id, kind (creator | agency | business), name, slug, locale (hi | en), gstin?, pan_last4?, upi_id?, logo_url?, address?, trial_ends_at? (agency and business), created_at`

**workspace_members** — `workspace_id, user_id, role (owner | admin | member | viewer)`

**profiles** — `user_id, display_name, phone (verified), email, preferred_locale`

**brands** (brand book) — `id, workspace_id, name, contact_name?, phone?, email?, gstin?, billing_address?, brand_workspace_id (nullable, for later), notes`
- Derived stats: deals count, total billed, average days to pay.

**deals** — `id, owner_workspace_id (creator), brand_id, title, value_paise, currency (INR | USD later), payment_terms_days (default 30), billed_by (creator | agency), agency_commission_pct?, current_stage (derived), status (active | archived | cancelled), notes, created_by, created_at`

**deal_access** — `deal_id, workspace_id, permission (manage | view)` — how an agency (and later a brand) sees a deal.

**deliverables** — `id, deal_id, type (reel | story | post | video | short | other), title, stage_id, due_date?, shoot_date?, revision_count, script_text?, script_url?, raw_url?, draft_url?, post_url?, posted_at?`

**stages** — `id, workspace_id, name_key, position, level (deliverable | deal), gate_field?, is_default`
Default stages (see 6.2) are seeded per workspace; users can rename, reorder, add and hide.

**stage_events** — `id, deliverable_id | deal_id, from_stage, to_stage, actor_user_id, at, skipped_gate (bool)` — the history that feeds the timeline and the portfolio.

**contracts** — `id, deal_id, template_version, clauses (jsonb), pdf_url, share_token, status (draft | sent | viewed | accepted), sent_at`

**invoices** — `id, deal_id, issuer_workspace_id, number, date, line_items (jsonb), subtotal_paise, gst_paise, tds_paise, total_paise, pdf_url, share_token, status (draft | sent | viewed | paid | overdue | void), due_date, sent_at`
- Invoice numbers: per issuer workspace, sequential per financial year (e.g. `KOL/2026-27/0007`).

**payments** — `id, invoice_id, amount_paise, received_on, method (upi | bank | other), note`

**agency_creator_links** — `agency_workspace_id, creator_workspace_id, status (invited | active | ended), default_commission_pct, started_at, ended_at`

**entitlements** — `workspace_id, source (tier | agency_plan | promo), key, value, granted_at` plus **purchases** — `id, workspace_id, product (starter | pro | studio), amount_paise, gateway_ref, at`

**usage_counters** — `workspace_id, key (invoices_issued_free), count`

**portfolio_settings** — `workspace_id, is_public, slug, show_brand_names, show_rates (default false)`

**notifications** — `id, user_id, kind, payload, channel (push | whatsapp | in_app), sent_at, read_at`

### Ownership rules
- A deal is always owned by the **creator's** workspace, even when an agency created it. The agency gets `manage` access through `deal_access`.
- When an agency link ends: the creator keeps all deals; the agency keeps **view** access to deals it managed (for its records and commission history) and loses access to new ones.
- Invoices are issued by whichever workspace `billed_by` names.

## 6. Module 1 — Creator workflow + portfolio

### 6.1 Onboarding
**Goal:** a real deal logged within 90 seconds.

- Sign in with Google or phone OTP. Phone verification is required before the first invoice (limit enforcement).
- Choose language (Hindi default where the device locale suggests it).
- One question: "Do you have a brand deal right now?" → yes goes straight to *Add deal*; no shows the pipeline with a sample deal the user can open or dismiss.
- Defer everything else (GSTIN, UPI, logo, address) until the first contract or invoice, and ask only for what that document needs.

**Acceptance:** a new user can add a deal with only brand name and amount; all other fields are optional.

### 6.2 Pipeline (home screen)
Default stages:

| # | Stage (en) | Level | Gate prompt on entering |
|---|---|---|---|
| 1 | Initiation | Deal | — |
| 2 | Finalised | Deal | Amount + deliverables list |
| 3 | Awaiting product & script | Deliverable | Contract sent (generate in-app or mark as sent) |
| 4 | Shot (raw clips) | Deliverable | Script (text, file or link) |
| 5 | Draft compiled | Deliverable | Raw clips link |
| 6 | Approved by brand | Deliverable | Draft link |
| 7 | Invoice raised | Deal | Published post link(s) + invoice |
| 8 | Payment received | Deal | Payment date + amount |

Hindi labels are written for creators, not translated literally (e.g. "Paisa mila" for Payment received). Final copy in the i18n file.

Behaviour:
- Mobile view: stage columns scroll horizontally, or a stage-grouped list; build both behind a toggle and keep whichever tests better.
- Column header: count and total value ("Draft · 3 · ₹85,000").
- Card: brand, value, next due date, deliverable progress ("2/3 approved"), "missing info" badge when a gate was skipped, overdue badge.
- Move a card by drag or by a "Move to next stage" button (drag is unreliable on low-end phones; the button is required).
- **Soft gates:** moving opens a bottom sheet asking for the gate field, with "Skip for now". Skipping is logged and badges the card.
- A deal's stage is derived: deal-level stages apply once all deliverables reach "Approved"; until then the card shows the earliest deliverable stage.
- Revisions: a "Revision requested" action on a deliverable in Draft increments `revision_count` and stays in Draft.
- Users can rename, reorder, hide and add stages in settings; defaults can be restored.

**Acceptance:** with 30 active deals the pipeline loads in under 2 seconds on a mid-range Android over 4G; moving a card updates instantly and syncs in the background.

### 6.3 Deal detail
Sections top to bottom: header (brand, value, stage, primary action for the current stage), deliverables (each with mini-stage, dates, links), timeline (from `stage_events`), documents (contract, invoice, links), notes.

- Primary action changes with stage: "Send contract" → "Add script" → … → "Create invoice" → "Mark paid".
- "Message brand" opens WhatsApp to the brand contact.

### 6.4 Contract generator
- Template-based collaboration agreement filled from deal data: parties, deliverables, amount, timelines, payment terms, usage rights (duration, platforms), exclusivity, revision count, cancellation.
- Editable clause options (dropdowns and toggles, not free legal text) on the free tier; advanced clauses on Studio.
- Output: PDF + share link. The share link opens a public page (section 6.8).
- Status: draft → sent → viewed (when the link is opened). Brand acceptance is a simple "I accept" on the public page with name and timestamp; no e-signature in v1.
- Template reviewed by a lawyer before launch; shows a "not legal advice" disclaimer.

### 6.5 Invoicing
- Created from a deal; line items prefilled from deliverables.
- Fields: creator details, brand billing details, invoice number, date, due date (from payment terms), GST (if GSTIN set), TDS (optional, shown as expected deduction), UPI link/QR, bank details.
- Logo on invoice: Pro and above.
- Share: WhatsApp (primary), copy link, download PDF.
- Status: draft → sent → viewed → paid / overdue (overdue = past due date and not fully paid).
- Partial payments supported through multiple `payments` rows.
- **Free limit:** the 11th issued invoice (sent, not draft) triggers the upgrade screen. Drafts don't count; voided invoices still count.
- After payment is recorded in full, the deal moves to "Payment received" and archives automatically (undo available for 7 days).

**Acceptance:** from an approved deal, creating and sharing an invoice takes three taps or fewer when profile details already exist.

### 6.6 Reminders and calendar
- Each deliverable can carry a shoot date and a due date.
- Calendar: week view default, month view optional; colour by brand.
- Reminders (opt-in, per user): daily morning digest ("Today: shoot for X; draft due to Y"), deadline tomorrow, invoice overdue by 7 / 15 / 30 days.
- Channels: push (PWA) by default; WhatsApp reminders within a fair-use allowance (e.g. 30 messages/month free) because they cost money per message.

### 6.7 Brand book
- Brand records are created from deals automatically and can be edited.
- Shows contact details, deal history, total billed, average days to pay, and whether payments tend to be late.

### 6.8 Public share pages (brand-facing, no brand account)
- Contract and invoice links open a clean, mobile-friendly page: document, status, creator name, "Accept" (contract) or "Pay via UPI" (invoice).
- Footer: "Sent with Kolabo — manage your creator deals" linking to the landing page.
- Pages are unguessable token URLs, no login, `noindex`. Records `viewed_at`.

### 6.9 Archive and portfolio
- Archive: all completed and cancelled deals; search by brand, date, value.
- Portfolio page (opt-in, off by default): `kolabo.in/@slug` showing completed collaborations with brand names (optional), deliverable types, post links and a "verified via Kolabo" mark for deals that went through the full pipeline (contract → delivery → payment recorded). Rates are never shown unless the creator turns them on.
- Creators can share the portfolio link with brands from day one.

### 6.10 Income dashboard
- This month's received money, money still to come (sent and unpaid invoices), overdue, pipeline value (active deals), 6-month chart, per-brand breakdown.
- Tax summary per financial year, by quarter: invoiced before GST, GST charged, TDS deducted, money received. "For your CA" downloads it as CSV (opens in Excel) or PDF.
- Nothing here is gated by tier (decision D13, 18 Dec 2026): the only free-plan limit is 10 invoices.

### 6.11 Free limit, upgrade and purchase
- Free plan: 10 issued invoices per creator, ever (voided ones count; invoices on agency-billed deals don't). The count shows next to the logo ("3 of 10 free invoices left") and in the invoice builder ("Invoice 8 of 10 free").
- Issuing the 11th opens a pay-up popup (Starter ₹499 / Pro ₹999, one-time). Until Razorpay is live, `PAYWALL_ENFORCED` is off and the popup lets the creator continue.
- Upgrade screen shows tiers in plain words: "Just started getting deals" (Starter), "Doing this seriously" (Pro), "Running it like a business" (Studio).
- Payment via Razorpay (UPI first). On success, write `purchases` and `entitlements`; features unlock without reload.
- Upgrading between tiers charges the difference.
- Purchase GST invoice emailed and available in settings.

## 7. Module 2 — Agency workspace

### 7.1 Setup
- An agency signs up and creates a workspace of kind `agency`, with its own GSTIN, logo, UPI and bank details.
- Invite team members (roles: owner, admin, member, viewer).

### 7.2 Adding creators to the roster
- Agency invites a creator by phone number or WhatsApp link.
- If the creator already has Kolabo, they accept the link inside the app; otherwise they sign up through the invite and land in their own creator workspace, linked to the agency.
- The creator always owns their workspace and can end the link at any time (with a confirmation that explains what the agency keeps).
- A creator can be linked to only one agency at a time in v1.
- Default commission % is set per link and can be changed per deal.

### 7.3 Roster pipeline
- One pipeline across all linked creators, filterable by creator, brand, stage and owner (agency team member).
- Card shows the creator's name and photo as well as the usual details.
- Agency members can create deals on a creator's behalf, move stages, add links, and generate contracts and invoices, according to the deal's `billed_by`.
- Creators see agency-created deals in their own pipeline, labelled with the agency name.

### 7.4 Billing modes (per deal)
| Mode | Who invoices the brand | Commission handling |
|---|---|---|
| `billed_by = creator` | Creator | Agency commission recorded as owed by the creator; agency can raise a commission invoice to the creator |
| `billed_by = agency` | Agency, from its workspace | Creator payout recorded as owed by the agency; agency marks payouts as paid |

Both modes are needed: Indian agencies do both today.

### 7.5 Commission and payouts
- Per deal: gross amount, commission %, commission amount, creator payout, status.
- Agency dashboard: commission earned this month, commission outstanding, payouts owed to creators.
- Export to CSV for the agency's accountant.

### 7.6 Agency dashboard
- Roster list: each creator with active deals, overdue items, money still to come.
- Today/this week: everything due across the roster.
- Overdue invoices across the roster with one-tap WhatsApp follow-up.

### 7.7 Agency billing
- ₹2,000/month base + ₹299/month per active linked creator, ex-GST, charged monthly via Razorpay subscription.
- 15-day free trial from sign-up (shown next to the logo as "12 days left in trial"); no free plan. When it ends the workspace is read-only and a pay-up popup appears on any change.
- Creators linked to a paying agency get unlimited invoicing for deals the agency manages; their own tier is unaffected and still applies to their personal deals.
- If the agency stops paying: read-only for 30 days, then access to creators' deals is suspended (creators are unaffected).

## 7b. Business (brand-side) role, v1

"Business" means a D2C company or any company that runs creator campaigns. In v1:
- Sign-up asks for company, website, monthly creator budget band and a mobile number, stored in `business_leads`, and the home screen says "we'll call you" with what happens next. Pricing is "talk to us".
- `/demo/business` shows what's coming with sample data: campaigns with budget and posts live, creator drafts to approve, creator invoices to pay (net of TDS), and the creators the brand works with.
- Workspaces of kind `business` get the same 15-day trial clock as agencies, for when the product opens up.

## 7c. Public demo
`/demo` lets anyone look around as a creator, agency or business with sample data and no sign-up. Anything that would save (or download) asks them to sign up instead; nothing is written. The login and sign-up screens link to it.

## 8. Permissions

| Action | Creator owner | Creator team (Studio) | Agency member (`manage` access) | Agency viewer | Public link |
|---|---|---|---|---|---|
| View deal | ✓ | ✓ | ✓ | ✓ | Document only |
| Create / edit deal | ✓ | ✓ | ✓ | — | — |
| Move stages | ✓ | ✓ | ✓ | — | — |
| Send contract / invoice | ✓ | ✓ | ✓ (per billed_by) | — | — |
| Record payment | ✓ | ✓ | ✓ | — | — |
| See creator's other (non-agency) deals | ✓ | ✓ | — | — | — |
| End agency link | ✓ | — | ✓ (agency owner) | — | — |
| Change creator tier / payout details | ✓ | — | — | — | — |

Agencies never see a creator's deals that don't run through the agency.

## 9. Notifications

| Event | Who | Channel |
|---|---|---|
| Contract / invoice viewed by brand | Creator (and agency if relevant) | Push |
| Contract accepted | Creator, agency | Push |
| Deadline tomorrow | Assigned person | Push, WhatsApp (fair use) |
| Invoice overdue 7/15/30 days | Creator or billing agency | Push, WhatsApp |
| Daily digest (opt-in) | Creator, agency members | Push or WhatsApp |
| Agency invite / link ended | Creator, agency owner | WhatsApp, in-app |

## 10. Language and copy
- Hindi and English at launch, switchable anytime; all strings through i18n keys.
- Hindi copy is written natively for creators (Hinglish where natural), reviewed by a native speaker.
- Numbers always in Indian format; dates as "12 Jan".
- Avoid accounting words; use the words creators use.

## 11. Non-functional requirements
- **Performance:** first load under 3 s on a mid-range Android over 4G; interactions under 100 ms with optimistic updates.
- **Offline tolerance:** unsent form input survives app close; stage moves queue and sync.
- **Security:** RLS on every table; share tokens of at least 128 bits; PDFs served through signed URLs; audit log on payments and invoice changes.
- **Privacy:** DPDPA-compliant consent and privacy policy; data export and account deletion in settings.
- **Reliability:** daily database backups; invoice numbers never reused.
- **Accessibility:** 44px tap targets, 4.5:1 contrast, works at large system font sizes.

## 12. Analytics events
`signup_completed`, `deal_created` (first and nth), `stage_moved` (with `gate_skipped`), `contract_generated`, `contract_viewed`, `contract_accepted`, `invoice_sent`, `invoice_viewed`, `payment_recorded`, `deal_archived`, `free_limit_reached`, `upgrade_viewed`, `purchase_completed` (tier), `portfolio_published`, `agency_created`, `creator_invited`, `agency_link_accepted`, `agency_subscription_started`, `share_page_opened` (brand side, with document type).

The funnel to watch: signup → first deal → first invoice sent → first payment recorded → 10th invoice → purchase.

## 13. Release plan

| Milestone | Target date | Contents |
|---|---|---|
| M0 Foundations | 31 Dec 2026 | Schema, RLS, auth (Google + phone OTP), workspaces, i18n setup, PWA shell |
| M1 Private alpha | 25 Jan 2027 | Pipeline, deals, deliverables, soft gates, deal detail, brand book; 10 creators onboarded by hand |
| M2 Documents | 8 Feb 2027 | Contract generator, invoices, public share pages, payments, archive, free limit |
| M3 Closed beta | 22 Feb 2027 | Reminders, calendar, income dashboard, portfolio, Razorpay tier purchase; 30 creators |
| M4 Agencies | 28 Feb 2027 | Agency workspace, roster pipeline, billing modes, commission, agency subscription; 3 agencies onboarded |
| M5 Community launch | March 2027 | Polish from beta feedback, Hindi copy review, rate-card lead magnet; target 100+ creators |

Before launch: lawyer-reviewed contract template, privacy policy and terms, company GSTIN, Razorpay merchant account.

## 14. Risks
| Risk | Mitigation |
|---|---|
| Creators don't move cards, so the pipeline goes stale | Soft gates, a "Next stage" button, daily digest, value shown before data entry is asked for |
| Few creators pay at the 10-invoice limit | Track conversion from M3; test ₹499 vs ₹999 entry price |
| New accounts to reset the free limit | Phone OTP required before the first invoice; flag duplicate UPI/GSTIN |
| Agencies fear future brand features | Agency-first routing rule written into terms; agencies keep records of deals they managed |
| Scope creep from later modules | Anything outside this PRD goes to `docs/future-builds/` |
| Solo builder time | Milestones are small; cut stretch items (USD invoicing, Studio team access) first |

## 15. Open questions
1. Final entry price for Starter (₹499 vs ₹999), decided from beta conversion.
2. Should brand acceptance of contracts need OTP verification, or is name + timestamp enough for v1?
3. WhatsApp reminders: Meta's Business API directly or a provider (cost and setup time)?
4. Which tier gets USD invoicing if many regional creators never need it?
5. Agency billing: charge per linked creator or per creator with at least one active deal that month?
