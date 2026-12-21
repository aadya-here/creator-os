# Kolabo: remaining work (theme, flows, demo, trials)

**Written:** 18 Dec 2026 · **Status:** steps 1–9 built and committed 18 Dec (see §10). Next: Razorpay (19 Dec).
**Inputs:** `uiux/Kolabo — App UI v1.pdf` (28 screens: flows only, not visuals; `_oth.pdf` is byte-identical), the colour spec in chat, `Kolabo-web-screens.zip` (desktop layout reference), `PRD-v1-launch.md`, `docs/creator-build-plan.md`.

---

## 0. Decisions so far

| # | Decision | Source |
|---|---|---|
| D1 | Colours from the pasted spec (navy `#0C1736`, mustard `#F2B705`, light + dark). The zip's `#13214A` is ignored. | User, 18 Dec |
| D2 | Headings Montserrat, body Karla; Mukta stays as the Devanagari fallback. | User |
| D3 | Dark mode: follows the system, with a manual toggle. | User |
| D4 | Everything gets the theme. The landing page gets **colour only**: no copy, layout or animation changes. | User |
| D5 | Take flows from the PDF, visuals from D1/D2. | User |
| D6 | Signed-out demo for each role (creator, agency, business). Any edit asks the visitor to sign in. | User |
| D7 | Trials: creator = 10 free invoices; agency and business = 15 days. Remaining amount shown next to the logo. | User |
| D8 | "Business" = D2C brands or any company running creator collaborations. | User |
| D9 | Trial over: show a pay-up popup. The payment flow (Razorpay) is built next, on 19 Dec. | User |
| D10 | Keep the current "kolabo." wordmark. | User |
| D11 | Business in v1 = demo + "book a call". Sign-up creates a business workspace with the 15-day trial, then shows a "we onboard businesses by hand" screen. | User, 18 Dec |
| D12 | Business price: not set. Their popup says "Talk to us" instead of a price. | User |
| D13 | No Pro gating until payments ship; the only limit is 10 free invoices. | User |
| D14 | No new language now: keep `en` + `hi`, and the picker shows two options. | User |
| D15 | Build "Block a shoot day" on the calendar. | User |
| D17 | Agency sign-up in v1 gets the creator app (pipeline, deals, contracts, invoices) for its own deals, with the 15-day trial and no invoice limit. Roster features (PRD §7) come later. *(Engineering call, 18 Dec: there was no other agency app to land on.)* | Claude |
| D16 | A creator linked to an agency still uses their own 10 free invoices for personal deals. Agency-billed deals don't count, because creator and agency use and flows differ. | User, 18 Dec |

**These change earlier decisions and the docs must say so** (done in the same change as the code):
- CLAUDE.md "Scope decisions (15 Dec)": "No paid tiers or Razorpay" and "Agencies are out of scope" no longer hold.
- PRD §3 non-goals list "Brand accounts". D6–D8 add a business role, so PRD needs a §7b, even if it is only the demo plus trial for now (see §5.4).
- PRD §7.7 gives agencies a 14-day free setup period; D7 says 15. **15 wins; update the PRD.**

---

## 1. Step 1: Theme ✅ done 18 Dec

- `app/globals.css`: role variables for light (`:root, [data-theme="light"]`) and dark. `@theme inline` makes utilities read the variable on the element, so `data-theme="light"` on any element creates a **light island** inside dark mode. Old names (`cream`, `ink`, `coral`…) map to roles. New: `bg`, `surface`, `surface-2`, `primary`/`on-primary`, `accent`/`accent-soft`/`on-accent`, `paid|due|late(-soft)`, `on-status`, `navy-2`.
- Fonts: Karla (body), Montserrat (display), Mukta (Devanagari fallback).
- Dark mode: a pre-paint script in `app/layout.tsx`; `components/theme-toggle.tsx` (Auto / Light / Dark) in More and in the desktop sidebar; strings in `copy.ts` (en + hi).
- Light islands: the navy hero panels, phone and WhatsApp mockups on the landing page, the income/pipeline/invoice summary panels, and the brand-facing share pages `c/i/p`.
- Call sites: errors and destructive actions use `late`; "today" and unread markers use `accent`; text on status fills uses `on-status`; off-palette Tailwind colours were removed; hex literals were replaced (only WhatsApp green and the Google logo remain).
- PDFs: `lib/app/palette.ts` (hex, light) is used by `lib/app/pdf.tsx`.
- Checked: lint + build pass; landing page screenshots in light and dark at 1280px; the landing diff is colour/`data-theme` only.
- Signed-in screens were checked through the `/demo` copies, which render the same components (§10). AA pass done in Step 2.
- Later (not blocking): rename the legacy class names to role names file by file.

## 2. Step 2: Responsive (desktop + mobile)

The current shell (`components/app/shell.tsx`) already has a mobile tab bar and a `lg` sidebar. Targets: 360, 768 and 1280+ px.

| Screen | Mobile | Desktop (≥ lg, layout taken from the zip screens) |
|---|---|---|
| Pipeline | Stage-grouped list ("Needs you today", "Shooting", "Waiting for payment") | Board columns per stage + list toggle |
| Deal detail | Single column | Two columns: deal + deliverables on the left; next step, documents, activity on the right |
| Money / Income | Stat cards, stacked | 4 stat cards in a row, chart, and a payments **table** |
| Calendar | Week strip + agenda | Month grid + agenda side panel |
| Contract / invoice builder | Form, then preview | Form and live preview side by side |
| Brands | List | List + detail side by side |

Tap targets stay ≥ 44px; on desktop a `hover:` state is added, never instead of one. The trial pill (§5.3) sits in the mobile top bar and the sidebar header.

---

## 3. Step 3: Flows from the PDF, checked against the code

Status: ✅ exists · 🟡 partial · ❌ missing.

| # | PDF screen | Status | Gap to build |
|---|---|---|---|
| 1 | Welcome: Google / phone | ✅ | Restyle only |
| 2 | Language: हिंदी / Hinglish / English | 🟡 | D14: remove the Hinglish option from onboarding; keep `en` + `hi` |
| 3 | Verify phone (OTP "on WhatsApp") | 🟡 | We use phone.email; the copy must not say "WhatsApp" unless that is the channel |
| 4 | "Kya abhi koi brand deal hai?" Yes / Not now / Skip | ✅ | Check that "Skip for now" exists |
| 5 | First deal: brand + amount + optional deliverable chips | ✅ | Chips: check they match (Reel, Story, YouTube, Post, Other) |
| 6 | Pipeline with sample deal + explainer card | ✅ | Restyle |
| 7 | Pipeline **Board / List / Calendar** toggle, stage filter chips with counts | 🟡 | Board view is Phase C in the build plan. Desktop board in Step 2; on mobile, board = horizontal scroll |
| 8 | Pipeline "Needs you today" grouping + overdue banner with **Remind** | 🟡 | Check the grouping; Remind = WhatsApp share link (allowed) |
| 9 | New deal (full): terms, deliverables with due dates, **usage rights**, brand contact | 🟡 | `usage rights` isn't on deals; today it's only in the contract. Recommend: keep it in the contract only; prefill from the deal later. No schema change now |
| 10 | Deal detail: Next step card, deliverables, documents | ✅ | Restyle + two columns on desktop |
| 11 | Deliverable detail: dates, links per stage, revisions log, "Mark approved" | 🟡 | Columns exist (`script_url`, `draft_url`, `revision_count`). The revision **log with notes** needs a table; see §6 migration |
| 12 | Soft gate when moving stage ("Add the script") | ✅ | `gate-sheet.tsx` |
| 13 | Pipeline stages editor (rename / reorder / hide / custom) | ✅ | In Settings; check reorder on touch |
| 14–15 | Contract builder + preview, send on WhatsApp / copy link | ✅ | Acceptance stays parked (CLAUDE.md). PDF screen 23 shows "Neha accepted your contract": **don't build until decided** |
| 16–17 | Invoice builder + preview, "Invoice 7 of 10 free" | 🟡 | Counter shown in the builder → §5 |
| 18 | Mark paid: amount, date, method, TDS, part payment | ✅ | Check part-payment copy |
| 19 | "Paisa mila!" celebration + portfolio entry | 🟡 | Copy exists; check the screen. "3 days faster than their usual" needs the brand's average days-to-pay: compute from `payments` vs `invoices.sent_at` |
| 20 | Paywall after 10 invoices (Starter ₹499 / Pro ₹999, one-time) | ❌ | §5.2 |
| 21 | Calendar week/month, "Block a shoot day" | 🟡 | D15: build. `calendar_blocks` table (§6); blocks show on calendar + deal due-date pickers warn on blocked days |
| 22 | Updates: morning digest + feed | ✅ | "Agency invited you" item comes with agencies |
| 23 | Money: received / still to come / in pipeline / overdue, 6-month chart (Pro tag) | ✅ | Restyle; no Pro tag (D13) |
| 24–25 | Brands list (pays fast / pays late filters), brand detail | ✅ | Add the filters (from days-to-pay) |
| 26 | Archive: search, FY / brand / status filters, "% on time" | 🟡 | Check search and filters |
| 27 | Portfolio settings (public page, privacy toggles) | ✅ | `show_post_links` is missing; the schema has brand names and rates only → §6 |
| 28 | Tax summary per FY, by quarter, "Send to my CA (Excel + PDF)" | ❌ | New: query + CSV (an Excel-openable `.csv`, no xlsx dependency) + PDF via the existing react-pdf |

Every new string goes in `lib/app/copy.ts` (en + hi), with no accounting jargon ("money still to come", not "receivables").

---

## 4. Step 4: Public demo (signed-out)

### Product
- `/demo` → pick a role: **Creator**, **Agency**, **Business**. Linked from the landing nav and hero; the hero CTA itself does not change (D4).
- Each role demo is the real app UI with realistic sample data (Riya, Spotlight Talent, Mamaearth), fully browsable: open deals, switch tabs, preview a contract or invoice.
- **Any write** (save, move stage, send, mark paid, toggles) opens a sheet: "Sign up to use Kolabo with your own deals", with Google / phone buttons. After sign-up the visitor lands in **their own empty account**. Demo data is never copied.
- A sticky banner: "You're viewing a demo · Sign up free".
- Analytics: `demo_viewed {role}`, `demo_gate_hit {action}`, `demo_signup {role}`.

### Engineering
- Routes: `app/demo/page.tsx`, `app/demo/[role]/...`, mirroring the `/app` tabs. `proxy.ts` only guards `/app`, so `/demo` is public with no change. Add `robots: noindex` (thin and duplicate content).
- **No Supabase calls in demo.** Fixtures in `lib/demo/fixtures.ts`, typed with `components/app/types.ts` so they break the build if the types drift.
- **Actions are the hard part.** 12 components import server actions directly (`components/app/*`). Add an `ActionsProvider` (React context) holding the action functions: the `/app` layout supplies the real ones, `/demo` supplies stubs that open the sign-up sheet and return `{ ok: false, error: "demo" }`. Components call `useActions().moveStage(...)` instead of importing. This is mechanical and also makes the components testable.
- The server actions still check the session (CLAUDE.md), so a bypassed stub still can't write.
- **Agency and business demos come first; their real apps come later** (§5.4). Their demo screens are built from fixtures and are the spec for the real build.

---

## 5. Step 5: Roles, trials and the paywall

### 5.1 Rules (product)
| Role | Free | Trial ends when | What stays free forever |
|---|---|---|---|
| Creator | 10 **issued** invoices (numbered + sent) | The 11th issue is attempted | Deals, pipeline, contracts, reminders, calendar, brand book, archive, portfolio (PDF screen 20) |
| Agency | 15 days from workspace creation | Day 16 | Read-only access to their data |
| Business | 15 days from workspace creation | Day 16 | Read-only access to their data |

Rules a PM would ask about, decided here:
- **Drafts are free and never count.** Only issuing (getting a number) counts. **Voided invoices still count**: otherwise you could issue → void → re-issue for free.
- **Agency-managed deals** (`billed_by = agency`) never count against the creator (PRD §7.7).
- **Expired agency or business = read-only, not locked out.** They can see and export their data; writes open the pay-up popup. Creators they manage are not affected (PRD §7.7).
- **Never block mid-task.** The creator sees the counter from invoice 7 ("3 free invoices left"). The popup appears when they tap *Send* on the 11th; the draft is kept.
- **Paywall flag:** `PAYWALL_ENFORCED` env var. Until the 19 Dec payment flow ships, the popup shows but has **"Continue free for now"**, so nobody is stuck with no way to pay. When Razorpay is live, flip the flag and the popup becomes a hard stop.
- **Abuse:** the phone OTP is already required before the first invoice. Add: one creator workspace per verified phone (unique index on `profiles.phone`, if not already present) and flag a reused UPI ID across workspaces (log only).

### 5.2 Pay-up popup
- Creator: "You've sent 10 invoices with Kolabo · ₹X invoiced", Starter ₹499 / Pro ₹999 one-time (PRD §6.11; price still open, PRD §15 Q1), plus "Still free forever: …".
- Agency: ₹2,000/month + ₹299 per active creator (PRD §7.7).
- Business: no price (D12). The popup says "Talk to us" and links to the book-a-call screen.
- Primary button "Pay ₹499" → *disabled with "Payments open tomorrow"* until the payment flow ships; secondary "Continue for now" while the flag is off.
- Prices live in one config module (`lib/app/plans.ts`), never hard-coded in components.

### 5.3 Trial pill next to the logo
- Creator: "7 of 10 free invoices left" (hidden once paid). Agency or business: "12 days left in trial"; amber at ≤ 3, late-red at 0 ("Trial ended · Upgrade").
- Desktop: sidebar header next to the logo. Mobile: top bar. Tapping it opens the popup.
- Data comes from `getViewer()` (one query, already cached per request); no extra client fetch.

### 5.4 Business role: what it is in this release
A business account (brand-side: campaigns with many creators, receiving invoices, approving drafts) is a **new product** that the PRD lists as a non-goal. Building it properly is weeks of work. Recommended for this release:
- **Demo** (§4) showing the business view: campaigns, creators, deliverables to approve, invoices to pay.
- **Real sign-up as business** (D11) creates a `business` workspace with the 15-day trial and lands on "We're onboarding businesses by hand: book a call". It records company name, website, monthly creator budget and phone in `business_leads`. No other business features in this release; a separate spec comes first.

### 5.5 Engineering
**Role choice.** `getViewer()` (`lib/app/session.ts`) calls `ensure_creator_workspace` for **every** signed-in user, so today an agency sign-up silently becomes a creator. Change:
- Onboarding step 0: "I'm a… Creator / Agency / Business" (skipped when arriving from `/demo/[role]`, which passes `?role=`).
- `getViewer()` stops auto-creating. It reads the user's workspaces; with none, it redirects to `/app/onboarding`. A new RPC `create_workspace(kind)` replaces auto-creation (it keeps one creator workspace per user; agency and business are also one per user in v1).
- `getViewer()` returns `{ workspace: { id, kind, trial } }`, where `trial = { kind: "invoices", used, limit } | { kind: "days", endsAt } | { kind: "paid" }`.

**Atomic invoice limit.** Today `issueInvoice` (`app/app/_actions/docs.ts:113`) does read-then-upsert on `usage_counters` through the admin client: two parallel sends can both see 9, and it's never enforced. Replace numbering + counting + the limit check with **one SQL function** `issue_invoice(invoice_id)` (security definer, checks membership itself) that, in one transaction:
1. locks the `invoice_counters` row (`select … for update`),
2. counts issued invoices for the workspace where the deal's `billed_by = 'creator'`. Count from `invoices` itself, the source of truth; `usage_counters.invoices_issued` is then just a cached copy or dropped,
3. if the count is ≥ 10, there's no paid entitlement and the paywall is enforced, raises `trial_exhausted`,
4. assigns the number and sets status `sent`.
This also removes the optimistic-retry loop in `nextNumber`.

**Day trials.** `workspaces.trial_ends_at` (set on create = `now() + 15 days` for agency and business). Enforce writes **in the database**, not only in actions: add `private.workspace_writable(ws)` = paid entitlement OR `trial_ends_at > now()` OR kind = creator, and add it to the insert/update/delete policies on workspace-owned tables. Read policies are unchanged (read-only after expiry). Server actions map the RLS failure to a `trial_ended` error → popup.

**Entitlements (prep for 19 Dec payments).** Table `entitlements(workspace_id, plan, source, starts_at, ends_at, created_at)`, written only by the Razorpay webhook (secret-key client, per CLAUDE.md). The trial check reads it, so payments plug in without touching the trial code.

---

## 6. Database changes (one new migration)

`supabase/migrations/20261218000000_roles_trials.sql`. Applied migrations are never edited.
- `workspaces.kind` check: add `'business'`; `workspaces.trial_ends_at timestamptz`.
- `entitlements` table + RLS (members read; no client writes).
- `create_workspace(kind)` RPC; `issue_invoice(invoice_id)` RPC; `private.workspace_writable(ws)` + updated write policies.
- `deliverable_revisions(id, deliverable_id, note, created_at)` for the revision log (PDF screen 11) + RLS via the deal's workspace.
- `portfolio_settings.show_post_links boolean default true`.
- `calendar_blocks(id, workspace_id, date, note, created_at)` + RLS (D15).
- `business_leads(workspace_id pk, company, website, budget_band, phone, created_at)` + RLS (members of that workspace only).
- **Tests** (`supabase/tests/rls.test.mjs`), one case per item: business workspace isolation; entitlements unreadable to non-members and unwritable by members; an expired agency can read but not write; the 11th `issue_invoice` raises `trial_exhausted` when enforced; agency-billed invoices don't count; two parallel `issue_invoice` calls at count 9 → exactly one succeeds; revisions, calendar_blocks and business_leads RLS.

---

## 6a. Deploying (order matters)
1. Apply `supabase/migrations/20261218000000_roles_trials.sql` to the Supabase project **before** deploying the code. `/app` calls `workspace_status` and `create_workspace`, which don't exist until the migration runs.
2. Deploy. Existing accounts already have a creator workspace and keep working; new sign-ups pick a role.
3. Leave `PAYWALL_ENFORCED` unset until Razorpay is live.

Tested in PGlite (`pnpm test`): roles, trials, read-only after expiry, invoice numbering + limit, voids and agency-billed deals, new-table RLS. Not testable there: two `issue_invoice` calls at the same instant (PGlite has one connection); the `for update` lock on the workspace row is what serialises them.

## 7. Build order

| # | Ships | Size | Depends on |
|---|---|---|---|
| 1 | ✅ Theme finish: toggle, call-site audit, documents forced light, palette for PDF | S | — |
| 2 | ✅ Responsive pass on existing screens | M | 1 |
| 3 | ✅ `ActionsProvider` refactor (no behaviour change) | S | — |
| 4 | ✅ Migration + RLS tests + `getViewer` / role onboarding + atomic `issue_invoice` | M | — |
| 5 | ✅ Trial pill + pay-up popup (flag off) | S | 4 |
| 6 | ✅ PDF flow gaps: deliverable revisions, board view, brand filters, archive filters, tax summary + CSV | M | 1, 4 |
| 7 | ✅ `/demo` creator | M | 3 |
| 8 | ✅ `/demo` agency + business (fixture-only screens) | M | 3 |
| 9 | ✅ Docs: CLAUDE.md scope, PRD (business role, 15-day agency trial), build plan | S | decisions |
| — | 19 Dec: Razorpay → `entitlements`, flip `PAYWALL_ENFORCED` | — | 4, 5 |

Each step ends with `pnpm lint && pnpm test && pnpm build`, then a commit. Nothing is pushed unless asked.

---

## 8. Verification
- Light and dark at 360 / 768 / 1280 on: landing (en + hi), login, onboarding (each role), pipeline, deal, deliverable, contract, invoice, money, brands, archive, settings, share pages (always light), PDF output.
- Landing diff = colour classes only.
- Demo: every button that writes opens the sign-up sheet; the network tab shows no Supabase requests.
- Trials: create invoice drafts past 10 and issue them; the counter matches; the 11th shows the popup (flag off: can continue; flag on: blocked, draft kept). Set an agency's `trial_ends_at` in the past: reads work, writes show the popup.
- `pnpm test` covers §6.

---

## 9. Open questions
None. All answered 18 Dec (D11–D16).

---

## 10. What was built (18 Dec) and how it was checked

| Commit | What |
|---|---|
| `7853643` | Theme, fonts, dark mode |
| `46e1aab` | Roles, trials, atomic invoice issuing (migration `20261218000000_roles_trials.sql`) |
| `dbef36e` | Screens get server actions from a context (`useActions`) |
| `2767a22` | `/demo` picker + creator, agency, business demos |
| `5c76d77` | Revision log with the brand's notes; "Block a shoot day" (calendar + warning on the deal) |
| `51f0cd9` | Brand "pays fast / pays late" filters, "N days faster than usual" on Paisa mila, portfolio post-links toggle |
| `578db9f` | Archive year / brand / status filters and paid-on-time rate |
| `5a1aaae` | Tax summary per FY by quarter, CSV + PDF at `/api/tax/<fy>` |
| `4a45ccb` | Pipeline "Needs you today" strip; list/columns switch on phones |
| `35becf5` | Responsive + contrast pass |

**Checks.** `pnpm test`: 50 passing (RLS for the new tables, trial rules, pay speed, tax maths, CSV escaping). Browser checks (headless Chrome, scripts kept out of the repo) ran against `/demo` at 360, 768 and 1280 px, light and dark: every save, download and move opens the sign-up sheet; no Supabase request or server action is sent; no console errors; no page scrolls sideways; app controls are ≥ 44px; app text meets AA. The tax PDF and CSV were rendered from sample data and looked at.

**Not checked in a browser:** anything that needs a signed-in account against the real database (no local Supabase). The `/app` pages use the same components as `/demo`, but their server queries (calendar blocks, revisions, tax data, archive on-time) run for the first time after the migration is applied.

**Deviations from the plan, for review:**
- Light-mode Paid green is `#1b774e`, not the spec's `#1c7a50`: the spec pair is 4.43:1 on its soft background, just under AA (4.5). The new value passes at 4.61:1 and looks the same.
- Landing page (asked for on 18 Dec, overriding D4 for these items): nav has a light/dark switch, "Demo" and "Sign up"; the hero has "Sign up free" and "Try the demo"; the gradient glows are gone from the landing and login screens.
- The landing nav's language switch stays 36px tall (D4); every app screen uses the 44px version.
- The landing's WhatsApp mock buttons keep WhatsApp's own green with white text (under AA). They imitate WhatsApp's UI, so the colour was left alone.
- Pay-speed rules: "pays fast" = 20 days or less on average; "pays late" = an overdue invoice now, or over 45 days on average (`lib/app/pay-speed.ts`). Tune if needed.

## 11. "Ask AI" in the creator demo (AI Connect, 21 Dec)
- `/demo/creator` has an "Ask AI" button (bottom left on phones, bottom right on desktop) that opens the AI Connect chat (`@tensorpass/aiconnect-react`). It answers on the visitor's own AI account (AI Wallet extension, or OpenRouter sign-in); Kolabo pays nothing per answer and holds no model key.
- The chat reads sample data only, through read-only MCP tools at `/api/mcp/demo` (`lib/demo/assistant.ts`): deals, money, unpaid invoices, brand pay speed, tax per FY, schedule. No session, no database.
- To do before launch: get the public site key (`npx @tensorpass/aiconnect site-key <domain>`, needs a TensorPass sign-in) and set `NEXT_PUBLIC_TENSORPASS_SITE_KEY` in Vercel. Without it the chat still works for AI Wallet and OpenRouter users, but visitors get no free answers and the console shows a warning.
- Not done: the signed-in app has no assistant (it would need tools scoped to the viewer through RLS), and the chat UI is English only (AI Connect has no Hindi locale; our title, prompts and suggestions are translated).
