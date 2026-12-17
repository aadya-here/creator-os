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

## Scope decisions (15 Dec 2026)
No paid tiers or Razorpay, no WhatsApp messages sent by Kolabo (share links are fine), INR only,
contract acceptance method undecided. Agencies are out of scope; keep `billed_by` and `deal_access`.
