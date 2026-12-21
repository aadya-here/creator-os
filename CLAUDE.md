# Kolabo

Brand-deal manager for Indian creators. Mobile first, Hindi (Hinglish) + English.
Product: `PRD-v1-launch.md`. What to build now: `docs/creator-build-plan.md` (creator flow only).

## Commands
- `pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm test` (runs migrations + permission tests in an in-process Postgres)

## Working rules
- Run `pnpm build` before every commit. Never push unless asked.
- Next.js 16: `proxy.ts` replaces middleware; read `node_modules/next/dist/docs/` before using unfamiliar APIs.

## Conventions
- Money is integer paise (`bigint`). Format with `lib/app/money.ts`; show Indian grouping.
- Every table has RLS. A new table or policy gets a case in `supabase/tests/rls.test.mjs`.
- Schema changes are new files in `supabase/migrations/`; never edit one that has been applied.
- Writes go through server actions using the user's Supabase client (RLS applies). The secret-key client is only for auth, webhooks, cron and public share pages.
- Server actions and route handlers check the session and validate input themselves.
- Signed-in data comes from `getViewer()` in `lib/app/session.ts`.
- App strings live in `lib/app/copy.ts` (en + hi). No accounting jargon.
- Animate only transform and opacity; 44px minimum tap targets.

## Scope decisions (15 Dec 2026, updated 18 Dec)
INR only, no WhatsApp messages sent by Kolabo (share links are fine), contract acceptance method undecided.
Roles: creator, agency, business (`workspaces.kind`). Trials: creator 10 free invoices (forever-free otherwise),
agency and business 15 days, then read-only + pay-up popup. Payments (Razorpay → `entitlements`) come next;
until then `PAYWALL_ENFORCED` stays off. Business v1 = demo + "we'll call you". Rules: `docs/remaining-work.md`.
Agency roster features (PRD §7) are still to come; keep `billed_by` and `deal_access`.
Signed-out demo at `/demo` (sample data in `lib/demo/`): screens call server actions through `useActions()`
(`components/app/actions.tsx`) so the demo can swap in stubs; a new action goes in `realActions` too.
The creator demo's "Ask AI" is AI Connect (visitor's own AI account) over read-only MCP tools at `/api/mcp/demo`.
