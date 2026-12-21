// Runs every migration in an in-process Postgres (PGlite) and checks the permission rules (PRD §8).
// Nothing here touches the real Supabase project.  Run with: pnpm test
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();

/** The parts of Supabase the migrations rely on, including its permissive default grants. */
const SUPABASE_STUB = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

async function as(userId, sql, params) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId ?? ""]);
  await db.exec(`set role ${userId ? "authenticated" : "anon"}`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const admin = async (sql, params) => (await db.query(sql, params)).rows;
const denied = (p) => assert.rejects(p, /permission denied|row-level security|violates|can only use/);

const newUser = async (name) =>
  (await admin(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${name}@x.test`, { full_name: name }]))[0].id;

let riya, arjun, agency, viewer, riyaWs, arjunWs, agencyWs, brand, deal;
const stage = async (ws, key) => (await admin(`select id from stages where workspace_id = $1 and key = $2`, [ws, key]))[0].id;
const board = async (user) => (await as(user, `select * from deal_board where id = $1`, [deal]))[0];

before(async () => {
  await db.exec(SUPABASE_STUB);
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));

  [riya, arjun, agency, viewer] = await Promise.all(["riya", "arjun", "agency", "viewer"].map(newUser));
  riyaWs = (await as(riya, `select ensure_creator_workspace() as id`))[0].id;
  arjunWs = (await as(arjun, `select ensure_creator_workspace() as id`))[0].id;
  agencyWs = (await admin(`insert into workspaces (kind, created_by, trial_ends_at) values ('agency', $1, now() + interval '15 days') returning id`, [agency]))[0].id;
  await admin(`insert into workspace_members (workspace_id, user_id, role) values ($1, $2, 'owner'), ($1, $3, 'viewer')`, [agencyWs, agency, viewer]);

  brand = (await as(riya, `insert into brands (workspace_id, name) values ($1, 'Glow Theory') returning id`, [riyaWs]))[0].id;
  deal = (await as(riya, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1500000) returning id`, [riyaWs, brand]))[0].id;
});

describe("sign-up", () => {
  it("creates a profile, and one workspace with 8 stages however often it is called", async () => {
    assert.equal((await as(riya, `select display_name from profiles`))[0].display_name, "riya");
    assert.equal((await as(riya, `select ensure_creator_workspace() as id`))[0].id, riyaWs);
    assert.equal((await as(riya, `select * from workspaces`)).length, 1);
    assert.equal((await as(riya, `select * from stages`)).length, 8);
  });
  it("signed-out visitors can read nothing and call nothing", async () => {
    for (const t of ["profiles", "workspaces", "deals", "deal_board", "invoices"]) {
      const rows = await as(null, `select * from ${t}`).catch(() => []);
      assert.equal(rows.length, 0, t);
    }
    await denied(as(null, `select ensure_creator_workspace()`));
  });
});

describe("one creator can't touch another's data", () => {
  it("reads nothing", async () => {
    for (const t of ["deals", "deal_board", "brands", "deliverables", "stage_events", "invoices", "payments"]) {
      assert.equal((await as(arjun, `select * from ${t}`)).length, 0, t);
    }
    assert.equal((await as(arjun, `select * from workspaces`)).length, 1);
  });
  it("can't write into it or point at it", async () => {
    const arjunBrand = (await as(arjun, `insert into brands (workspace_id, name) values ($1, 'Own') returning id`, [arjunWs]))[0].id;
    await denied(as(arjun, `insert into brands (workspace_id, name) values ($1, 'x')`, [riyaWs]));
    await denied(as(arjun, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1)`, [riyaWs, brand]));
    await denied(as(arjun, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1)`, [arjunWs, brand]));
    await denied(as(arjun, `insert into deals (owner_workspace_id, brand_id, stage_id, value_paise) values ($1, $2, $3, 1)`, [arjunWs, arjunBrand, await stage(riyaWs, "initiation")]));
    await denied(as(arjun, `insert into deliverables (deal_id, workspace_id) values ($1, $2)`, [deal, riyaWs]));
    await as(arjun, `update deals set value_paise = 0 where id = $1`, [deal]);
    await as(arjun, `delete from deals where id = $1`, [deal]);
    assert.equal(Number((await board(riya)).value_paise), 1500000);
  });
});

describe("protected fields", () => {
  it("can't move a deal to another workspace or change billing", async () => {
    await denied(as(riya, `update deals set owner_workspace_id = $1 where id = $2`, [arjunWs, deal]));
    await denied(as(riya, `update deals set billed_by = 'agency' where id = $1`, [deal]));
  });
  it("can't add members or workspaces directly", async () => {
    await denied(as(arjun, `insert into workspace_members values ($1, $2, 'owner')`, [riyaWs, arjun]));
    await denied(as(arjun, `insert into workspaces (kind) values ('creator')`));
    await denied(as(riya, `insert into deal_access values ($1, $2, 'manage')`, [deal, arjunWs]));
  });
  it("can't number, send or mark invoices paid, or record payments, from the client", async () => {
    const inv = (await as(riya, `insert into invoices (deal_id, issuer_workspace_id, total_paise) values ($1, $2, 100) returning id`, [deal, riyaWs]))[0].id;
    await denied(as(riya, `update invoices set number = 'KOL/1' where id = $1`, [inv]));
    await denied(as(riya, `update invoices set status = 'paid' where id = $1`, [inv]));
    await denied(as(riya, `insert into payments (invoice_id, amount_paise) values ($1, 100)`, [inv]));
    await denied(as(riya, `select * from invoice_counters`));
    await admin(`update invoices set status = 'sent', number = 'KOL/2026-27/0001' where id = $1`, [inv]);
    await as(riya, `update invoices set total_paise = 1 where id = $1`, [inv]);
    await as(riya, `delete from invoices where id = $1`, [inv]);
    assert.equal(Number((await as(riya, `select total_paise from invoices where id = $1`, [inv]))[0].total_paise), 100);
    assert.ok((await as(riya, `select * from audit_log`)).length >= 2);
  });
});

describe("agency-style grants (no agency UI yet)", () => {
  it("nothing without a grant; manage edits, view-only role can't; other deals stay hidden", async () => {
    assert.equal((await as(agency, `select * from deals`)).length, 0);
    const other = (await as(riya, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1) returning id`, [riyaWs, brand]))[0].id;
    await admin(`insert into deal_access values ($1, $2, 'manage')`, [deal, agencyWs]);
    assert.deepEqual((await as(agency, `select id from deals`)).map((r) => r.id), [deal]);
    await as(agency, `update deals set notes = 'from agency' where id = $1`, [deal]);
    await as(viewer, `update deals set notes = 'from viewer' where id = $1`, [deal]);
    assert.equal((await as(riya, `select notes from deals where id = $1`, [deal]))[0].notes, "from agency");
    assert.equal((await as(viewer, `select * from deals`)).length, 1);
    await as(agency, `delete from deals where id = $1`, [deal]);
    assert.equal((await as(riya, `select * from deals where id = any($1)`, [[deal, other]])).length, 2);
  });
});

describe("pipeline stage (deal_board)", () => {
  it("starts at Initiation and only accepts deal-level stages", async () => {
    assert.equal((await board(riya)).stage_key, "initiation");
    await denied(as(riya, `update deals set stage_id = $1 where id = $2`, [await stage(riyaWs, "shot"), deal]));
  });
  it("shows the earliest deliverable stage once all have started, then the invoice stage", async () => {
    await as(riya, `update deals set stage_id = $1 where id = $2`, [await stage(riyaWs, "finalised"), deal]);
    const add = async (due) => (await as(riya, `insert into deliverables (deal_id, workspace_id, due_date) values ($1, $2, $3) returning id`, [deal, riyaWs, due]))[0].id;
    const a = await add("2027-01-10");
    const b = await add("2027-01-05");
    assert.equal((await board(riya)).stage_key, "finalised");

    const set = async (id, key) => as(riya, `update deliverables set stage_id = $1 where id = $2`, [await stage(riyaWs, key), id]);
    await set(a, "approved");
    assert.equal((await board(riya)).stage_key, "finalised", "one not started yet");
    await set(b, "shot");
    let row = await board(riya);
    assert.equal(row.stage_key, "shot");
    assert.equal(`${row.deliverables_approved}/${row.deliverables_total}`, "1/2");
    assert.equal(row.next_due_date.toISOString().slice(0, 10), "2027-01-05");

    await set(b, "approved");
    assert.equal((await board(riya)).stage_key, "approved");
    await as(riya, `update deals set stage_id = $1 where id = $2`, [await stage(riyaWs, "invoice_raised"), deal]);
    assert.equal((await board(riya)).stage_key, "invoice_raised");
  });
  it("flags a skipped gate until it is filled in", async () => {
    await as(riya, `insert into stage_events (deal_id, skipped_gate) values ($1, true)`, [deal]);
    assert.equal((await board(riya)).missing_info, true);
    await denied(as(riya, `delete from stage_events where deal_id = $1`, [deal]));
    await as(riya, `update stage_events set gate_resolved_at = now() where deal_id = $1`, [deal]);
    assert.equal((await board(riya)).missing_info, false);
  });
});

describe("account clean-up", () => {
  it("a workspace with deals and deliverables can be removed by the server", async () => {
    const u = await newUser("temp");
    const ws = (await as(u, `select ensure_creator_workspace() as id`))[0].id;
    const br = (await as(u, `insert into brands (workspace_id, name) values ($1, 'B') returning id`, [ws]))[0].id;
    const d = (await as(u, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1) returning id`, [ws, br]))[0].id;
    await as(u, `insert into deliverables (deal_id, workspace_id, stage_id) values ($1, $2, $3)`, [d, ws, await stage(ws, "shot")]);
    await admin(`delete from workspaces where id = $1`, [ws]);
    assert.equal((await admin(`select * from deals where owner_workspace_id = $1`, [ws])).length, 0);
  });
});

/* ───────── roles, trials and invoice issuing (20261218000000_roles_trials.sql) ───────── */

const ws = async (user, kind) => (await as(user, `select create_workspace($1) as id`, [kind]))[0].id;
const expire = (id) => admin(`update workspaces set trial_ends_at = now() - interval '1 day' where id = $1`, [id]);

describe("roles", () => {
  it("creates a business workspace with a 15-day trial, once; creator goes through the old path", async () => {
    const u = await newUser("d2c");
    const b = await ws(u, "business");
    assert.equal(await ws(u, "business"), b);
    const row = (await as(u, `select kind, trial_ends_at from workspaces where id = $1`, [b]))[0];
    assert.equal(row.kind, "business");
    const days = (row.trial_ends_at - Date.now()) / 864e5;
    assert.ok(days > 14.9 && days <= 15, `trial is ${days} days`);
    assert.equal((await as(u, `select * from stages where workspace_id = $1`, [b])).length, 0, "business has no pipeline");
    assert.equal(await ws(riya, "creator"), riyaWs);
    await assert.rejects(as(u, `select create_workspace('brand')`), /unknown workspace kind/);
    await denied(as(null, `select create_workspace('agency')`));
  });
  it("other people can't see a business workspace or its leads", async () => {
    const u = await newUser("d2c2");
    const b = await ws(u, "business");
    await as(u, `insert into business_leads (workspace_id, company, budget_band) values ($1, 'Glow Co', '1l_5l')`, [b]);
    assert.equal((await as(arjun, `select * from workspaces where id = $1`, [b])).length, 0);
    assert.equal((await as(arjun, `select * from business_leads`)).length, 0);
    await denied(as(arjun, `insert into business_leads (workspace_id, company) values ($1, 'x')`, [b]));
    await denied(as(u, `insert into business_leads (workspace_id, company) values ($1, 'x')`, [arjunWs]));
  });
});

describe("agency trial", () => {
  it("writes during the trial; after it, reads only, and a managed creator deal is untouched; paying unlocks", async () => {
    const u = await newUser("spotlight");
    const a = await ws(u, "agency");
    assert.equal((await as(u, `select * from stages where workspace_id = $1`, [a])).length, 8, "agency gets a pipeline");
    await as(u, `insert into brands (workspace_id, name) values ($1, 'During trial')`, [a]);
    const d = (await as(riya, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 5) returning id`, [riyaWs, brand]))[0].id;
    await admin(`insert into deal_access values ($1, $2, 'manage')`, [d, a]);
    await as(u, `update deals set notes = 'agency, in trial' where id = $1`, [d]);

    await expire(a);
    await denied(as(u, `insert into brands (workspace_id, name) values ($1, 'After trial')`, [a]));
    assert.equal((await as(u, `select * from brands where workspace_id = $1`, [a])).length, 1, "still reads");
    await as(u, `update deals set notes = 'agency, expired' where id = $1`, [d]);
    assert.equal((await as(riya, `select notes from deals where id = $1`, [d]))[0].notes, "agency, in trial");
    assert.equal((await as(u, `select * from deals where id = $1`, [d])).length, 1, "still sees the managed deal");
    await as(riya, `update deals set notes = 'creator unaffected' where id = $1`, [d]);
    assert.equal((await as(riya, `select notes from deals where id = $1`, [d]))[0].notes, "creator unaffected");

    await denied(as(u, `insert into entitlements (workspace_id, plan) values ($1, 'agency')`, [a]));
    await admin(`insert into entitlements (workspace_id, plan, source, ends_at) values ($1, 'agency', 'razorpay', now() + interval '30 days')`, [a]);
    assert.equal((await as(u, `select plan from entitlements`))[0].plan, "agency");
    assert.equal((await as(arjun, `select * from entitlements`)).length, 0);
    await as(u, `insert into brands (workspace_id, name) values ($1, 'After paying')`, [a]);
  });
});

describe("issuing invoices", () => {
  let u, w, dl, fy;
  const draft = async (deal = dl) => (await as(u, `insert into invoices (deal_id, issuer_workspace_id, subtotal_paise, total_paise) values ($1, $2, 100, 100) returning id`, [deal, w]))[0].id;
  const issue = async (id, enforce = true) => (await admin(`select issue_invoice($1, $2) as r`, [id, enforce]))[0].r;
  const status = async () => (await as(u, `select workspace_status($1) as s`, [w]))[0].s;

  before(async () => {
    u = await newUser("ten");
    w = await ws(u, "creator");
    const br = (await as(u, `insert into brands (workspace_id, name) values ($1, 'B') returning id`, [w]))[0].id;
    dl = (await as(u, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1) returning id`, [w, br]))[0].id;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    const [y, m] = today.split("-").map(Number);
    const s = m >= 4 ? y : y - 1;
    fy = `${s}-${String((s + 1) % 100).padStart(2, "0")}`;
  });

  it("numbers in order and counts each one; the browser can't call it", async () => {
    await denied(as(u, `select issue_invoice($1, false)`, [await draft()]));
    for (let i = 1; i <= 10; i++) {
      const r = await issue(await draft());
      assert.equal(r.number, `KOL/${fy}/${String(i).padStart(4, "0")}`);
      assert.equal(r.used, i);
    }
    const s = await status();
    assert.equal(s.kind, "creator");
    assert.equal(s.invoices_used, 10);
    assert.equal(s.paid, false);
  });
  it("blocks the 11th when enforced and keeps the draft; not enforced, it goes through", async () => {
    const id = await draft();
    await assert.rejects(issue(id), /trial_exhausted/);
    assert.equal((await as(u, `select status, number from invoices where id = $1`, [id]))[0].status, "draft");
    assert.equal((await issue(id, false)).used, 11);
    await assert.rejects(issue(id, false), /already_sent/);
  });
  it("voided invoices still count; agency-billed deals don't count and aren't blocked", async () => {
    await admin(`update invoices set status = 'void' where issuer_workspace_id = $1 and number like '%0001'`, [w]);
    assert.equal((await status()).invoices_used, 11);
    const br = (await as(u, `select id from brands limit 1`))[0].id;
    const agencyDeal = (await as(u, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1) returning id`, [w, br]))[0].id;
    await admin(`update deals set billed_by = 'agency' where id = $1`, [agencyDeal]);
    await issue(await draft(agencyDeal));
    assert.equal((await status()).invoices_used, 11);
  });
  it("a paid plan lifts the limit", async () => {
    await admin(`insert into entitlements (workspace_id, plan) values ($1, 'starter')`, [w]);
    await issue(await draft());
    assert.equal((await status()).paid, true);
  });
  it("status is for members only", async () => {
    await assert.rejects(as(arjun, `select workspace_status($1)`, [w]), /not a member/);
  });
});

describe("revisions, calendar blocks, portfolio links", () => {
  it("revision log follows deal access and must match the deliverable's deal", async () => {
    const dv = (await as(riya, `insert into deliverables (deal_id, workspace_id) values ($1, $2) returning id`, [deal, riyaWs]))[0].id;
    await as(riya, `insert into deliverable_revisions (deliverable_id, deal_id, note) values ($1, $2, 'Hook is too long')`, [dv, deal]);
    assert.equal((await as(riya, `select note from deliverable_revisions where deliverable_id = $1`, [dv]))[0].note, "Hook is too long");
    assert.equal((await as(arjun, `select * from deliverable_revisions`)).length, 0);
    await denied(as(arjun, `insert into deliverable_revisions (deliverable_id, deal_id, note) values ($1, $2, 'x')`, [dv, deal]));
    const other = (await as(riya, `insert into deals (owner_workspace_id, brand_id, value_paise) values ($1, $2, 1) returning id`, [riyaWs, brand]))[0].id;
    await assert.rejects(as(riya, `insert into deliverable_revisions (deliverable_id, deal_id, note) values ($1, $2, 'x')`, [dv, other]), /must belong/);
    await denied(as(riya, `update deliverable_revisions set note = 'changed'`));
  });
  it("calendar blocks are private and one per day", async () => {
    await as(riya, `insert into calendar_blocks (workspace_id, date, note) values ($1, '2027-01-11', 'Shoot day')`, [riyaWs]);
    await denied(as(riya, `insert into calendar_blocks (workspace_id, date) values ($1, '2027-01-11')`, [riyaWs]));
    assert.equal((await as(arjun, `select * from calendar_blocks`)).length, 0);
    await denied(as(arjun, `insert into calendar_blocks (workspace_id, date) values ($1, '2027-01-12')`, [riyaWs]));
    await as(riya, `delete from calendar_blocks where date = '2027-01-11'`);
    assert.equal((await as(riya, `select * from calendar_blocks`)).length, 0);
  });
  it("owner can hide post links on the portfolio", async () => {
    await as(riya, `update portfolio_settings set show_post_links = false where workspace_id = $1`, [riyaWs]);
    assert.equal((await as(riya, `select show_post_links from portfolio_settings`))[0].show_post_links, false);
  });
});
