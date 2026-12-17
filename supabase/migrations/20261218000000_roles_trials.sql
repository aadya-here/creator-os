-- Roles (creator / agency / business), trials, atomic invoice issuing, and the tables
-- the PDF flows need (revision log, calendar blocks, portfolio post links, business leads).
-- See docs/remaining-work.md §5–§6.

-- ═════════ workspaces: business role + trial ═════════

alter table public.workspaces drop constraint workspaces_kind_check;
alter table public.workspaces add constraint workspaces_kind_check check (kind in ('creator', 'agency', 'business'));
alter table public.workspaces add column trial_ends_at timestamptz;
-- one workspace of each kind per person (the creator one already has its own index)
create unique index workspaces_one_team_per_user on public.workspaces (created_by, kind) where kind in ('agency', 'business');

-- ═════════ entitlements (written by the payment webhook only) ═════════

create table public.entitlements (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  plan         text not null check (plan in ('starter', 'pro', 'studio', 'agency', 'business')),
  source       text not null default 'manual', -- 'razorpay', 'manual'
  starts_at    timestamptz not null default now(),
  ends_at      timestamptz,                    -- null = forever (one-time creator plans)
  created_at   timestamptz not null default now()
);
create index entitlements_workspace_idx on public.entitlements (workspace_id);

-- ═════════ helpers ═════════

create function private.has_entitlement(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.entitlements e
    where e.workspace_id = ws and e.starts_at <= now() and (e.ends_at is null or e.ends_at > now())
  )
$$;

-- Creators can always write (their limit is on issuing invoices). Agencies and businesses can write
-- while their trial runs or once they have paid; after that they can still read everything.
create function private.workspace_writable(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws and (w.kind = 'creator' or w.trial_ends_at > now() or private.has_entitlement(w.id))
  )
$$;

create function private.can_write(ws uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select private.is_member(ws, 'member') and private.workspace_writable(ws) $$;

-- Manage access needs a writable workspace; view access never changes.
create or replace function private.has_deal_grant(deal uuid, need text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.deal_access a
    where a.deal_id = deal
      and (need = 'view' or (a.permission = 'manage' and private.workspace_writable(a.workspace_id)))
      and private.is_member(a.workspace_id, case need when 'view' then 'viewer' else 'member' end)
  )
$$;

create or replace function private.can_access_deal(deal uuid, need text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.deals d
    where d.id = deal
      and private.is_member(d.owner_workspace_id, case need when 'view' then 'viewer' else 'member' end)
      and (need = 'view' or private.workspace_writable(d.owner_workspace_id))
  ) or private.has_deal_grant(deal, need)
$$;

revoke execute on function private.has_entitlement(uuid), private.workspace_writable(uuid), private.can_write(uuid) from public;
grant execute on function private.has_entitlement(uuid), private.workspace_writable(uuid), private.can_write(uuid)
  to authenticated, service_role;

-- ═════════ write policies: same rules as before, plus "workspace is writable" ═════════

drop policy "stages: add" on public.stages;
drop policy "stages: edit" on public.stages;
drop policy "stages: remove custom" on public.stages;
create policy "stages: add" on public.stages for insert to authenticated
  with check (private.can_write(workspace_id) and key is null);
create policy "stages: edit" on public.stages for update to authenticated
  using (private.can_write(workspace_id)) with check (private.can_write(workspace_id));
create policy "stages: remove custom" on public.stages for delete to authenticated
  using (private.can_write(workspace_id) and key is null);

drop policy "brands: add" on public.brands;
drop policy "brands: edit" on public.brands;
drop policy "brands: remove" on public.brands;
create policy "brands: add" on public.brands for insert to authenticated with check (private.can_write(workspace_id));
create policy "brands: edit" on public.brands for update to authenticated
  using (private.can_write(workspace_id)) with check (private.can_write(workspace_id));
create policy "brands: remove" on public.brands for delete to authenticated using (private.can_write(workspace_id));

drop policy "deals: add" on public.deals;
drop policy "deals: edit" on public.deals;
drop policy "deals: remove" on public.deals;
create policy "deals: add" on public.deals for insert to authenticated with check (private.can_write(owner_workspace_id));
create policy "deals: edit" on public.deals for update to authenticated
  using (private.can_write(owner_workspace_id) or private.has_deal_grant(id, 'manage'))
  with check (private.can_write(owner_workspace_id) or private.has_deal_grant(id, 'manage'));
create policy "deals: remove" on public.deals for delete to authenticated using (private.can_write(owner_workspace_id));

drop policy "invoices: draft" on public.invoices;
drop policy "invoices: edit draft" on public.invoices;
drop policy "invoices: delete draft" on public.invoices;
create policy "invoices: draft" on public.invoices for insert to authenticated
  with check (private.can_access_deal(deal_id, 'manage') and private.can_write(issuer_workspace_id));
create policy "invoices: edit draft" on public.invoices for update to authenticated
  using (status = 'draft' and private.can_write(issuer_workspace_id))
  with check (status = 'draft' and private.can_write(issuer_workspace_id));
create policy "invoices: delete draft" on public.invoices for delete to authenticated
  using (status = 'draft' and private.can_write(issuer_workspace_id));
-- deliverables, stage_events and contracts already go through can_access_deal(…, 'manage')

-- ═════════ creating a workspace (replaces auto-creation on first visit) ═════════

create function private.seed_stages(ws uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.stages (workspace_id, key, position, level, gate_field) values
    (ws, 'initiation',       10, 'deal',        null),
    (ws, 'finalised',        20, 'deal',        'amount_deliverables'),
    (ws, 'awaiting_script',  30, 'deliverable', 'contract'),
    (ws, 'shot',             40, 'deliverable', 'script'),
    (ws, 'draft',            50, 'deliverable', 'raw_url'),
    (ws, 'approved',         60, 'deliverable', 'draft_url'),
    (ws, 'invoice_raised',   70, 'deal',        'post_url'),
    (ws, 'payment_received', 80, 'deal',        'payment');
$$;
revoke execute on function private.seed_stages(uuid) from public, anon, authenticated;

-- Creates the signed-in person's workspace of this kind, or returns the one they have. Safe to call twice.
create function public.create_workspace(p_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws  uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if p_kind not in ('creator', 'agency', 'business') then
    raise exception 'unknown workspace kind' using errcode = 'check_violation';
  end if;
  if p_kind = 'creator' then
    return public.ensure_creator_workspace();
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select id into ws from public.workspaces where created_by = uid and kind = p_kind;
  if ws is not null then
    return ws;
  end if;
  insert into public.workspaces (kind, created_by, trial_ends_at) values (p_kind, uid, now() + interval '15 days') returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, uid, 'owner');
  if p_kind = 'agency' then
    insert into public.portfolio_settings (workspace_id) values (ws);
    perform private.seed_stages(ws);
  end if;
  return ws;
end $$;
revoke execute on function public.create_workspace(text) from public, anon;
grant execute on function public.create_workspace(text) to authenticated;

-- ═════════ plan status and invoice issuing ═════════

-- Invoices that count towards the creator's free 10: issued (numbered) ones, voided included,
-- on deals the creator bills. Agency-billed deals never count.
create function private.invoices_used(ws uuid) returns int
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from public.invoices i join public.deals d on d.id = i.deal_id
  where i.issuer_workspace_id = ws and i.number is not null and d.billed_by = 'creator'
$$;
revoke execute on function private.invoices_used(uuid) from public, anon, authenticated;

create function public.workspace_status(p_ws uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  w public.workspaces;
begin
  if not private.is_member(p_ws, 'viewer') then
    raise exception 'not a member' using errcode = 'insufficient_privilege';
  end if;
  select * into w from public.workspaces where id = p_ws;
  return jsonb_build_object(
    'kind', w.kind,
    'paid', private.has_entitlement(p_ws),
    'trial_ends_at', w.trial_ends_at,
    'invoices_used', case when w.kind = 'creator' then private.invoices_used(p_ws) end,
    'invoice_limit', 10
  );
end $$;
revoke execute on function public.workspace_status(uuid) from public, anon;
grant execute on function public.workspace_status(uuid) to authenticated;

-- Numbers and sends a draft invoice in one transaction. The server calls it after checking the session
-- and the invoice's details; it is not callable from the browser, so p_enforce can't be switched off there.
create function public.issue_invoice(p_invoice uuid, p_enforce boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  inv   public.invoices;
  w     public.workspaces;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  fy    text;
  used  int;
  seq   int;
  num   text;
begin
  select * into inv from public.invoices where id = p_invoice;
  if inv.id is null then
    raise exception 'not_found';
  end if;
  -- lock the issuer: two sends at once queue up here instead of both seeing 9
  select * into w from public.workspaces where id = inv.issuer_workspace_id for update;
  select * into inv from public.invoices where id = p_invoice;
  if inv.status <> 'draft' then
    raise exception 'already_sent';
  end if;
  if not private.workspace_writable(w.id) then
    raise exception 'trial_ended';
  end if;

  used := private.invoices_used(w.id);
  if p_enforce and w.kind = 'creator' and used >= 10 and not private.has_entitlement(w.id)
     and (select d.billed_by from public.deals d where d.id = inv.deal_id) = 'creator' then
    raise exception 'trial_exhausted';
  end if;

  fy := case when extract(month from today) >= 4 then extract(year from today)::int else extract(year from today)::int - 1 end
        || '-' || lpad(((case when extract(month from today) >= 4 then extract(year from today)::int else extract(year from today)::int - 1 end + 1) % 100)::text, 2, '0');
  insert into public.invoice_counters (workspace_id, financial_year, last_number) values (w.id, fy, 1)
    on conflict (workspace_id, financial_year) do update set last_number = public.invoice_counters.last_number + 1
    returning last_number into seq;
  num := 'KOL/' || fy || '/' || lpad(seq::text, 4, '0');

  update public.invoices set number = num, status = 'sent', sent_at = now() where id = p_invoice;
  return jsonb_build_object('number', num, 'used', used + 1);
end $$;
revoke execute on function public.issue_invoice(uuid, boolean) from public, anon, authenticated;
grant execute on function public.issue_invoice(uuid, boolean) to service_role;

-- ═════════ revision log (PDF: deliverable detail) ═════════

create table public.deliverable_revisions (
  id             uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references public.deliverables (id) on delete cascade,
  deal_id        uuid not null references public.deals (id) on delete cascade,
  note           text not null check (length(note) between 1 and 1000),
  created_by     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index deliverable_revisions_deliverable_idx on public.deliverable_revisions (deliverable_id, deal_id);
create index deliverable_revisions_deal_idx on public.deliverable_revisions (deal_id);
create index deliverable_revisions_created_by_idx on public.deliverable_revisions (created_by);

-- the revision's deal must be the deliverable's deal (RLS checks access through deal_id)
create function private.check_revision_deal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.deliverables where id = new.deliverable_id and deal_id = new.deal_id) then
    raise exception 'revision must belong to the deliverable''s deal' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger deliverable_revisions_deal before insert or update on public.deliverable_revisions
  for each row execute function private.check_revision_deal();
revoke execute on function private.check_revision_deal() from public, anon, authenticated;

-- ═════════ calendar blocks (PDF: "Block a shoot day") ═════════

create table public.calendar_blocks (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  date         date not null,
  note         text check (length(note) <= 200),
  created_at   timestamptz not null default now(),
  unique (workspace_id, date)
);

-- ═════════ portfolio: show post links ═════════

alter table public.portfolio_settings add column show_post_links boolean not null default true;

-- ═════════ business leads (business sign-up lands on "book a call") ═════════

create table public.business_leads (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  company      text not null check (length(company) between 1 and 120),
  website      text check (length(website) <= 200),
  budget_band  text check (budget_band in ('under_1l', '1l_5l', '5l_20l', 'over_20l')),
  phone        text check (length(phone) <= 20),
  created_at   timestamptz not null default now()
);

-- ═════════ row level security for the new tables ═════════

do $$
declare t text;
begin
  foreach t in array array['entitlements', 'deliverable_revisions', 'calendar_blocks', 'business_leads']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.entitlements to authenticated;
create policy "entitlements: members read" on public.entitlements for select to authenticated
  using (private.is_member(workspace_id, 'viewer'));

grant select, delete on public.deliverable_revisions to authenticated;
grant insert (deliverable_id, deal_id, note) on public.deliverable_revisions to authenticated;
create policy "revisions: read" on public.deliverable_revisions for select to authenticated
  using (private.can_access_deal(deal_id, 'view'));
create policy "revisions: add" on public.deliverable_revisions for insert to authenticated
  with check (private.can_access_deal(deal_id, 'manage'));
create policy "revisions: remove" on public.deliverable_revisions for delete to authenticated
  using (private.can_access_deal(deal_id, 'manage'));

grant select, delete on public.calendar_blocks to authenticated;
grant insert (workspace_id, date, note) on public.calendar_blocks to authenticated;
create policy "blocks: read" on public.calendar_blocks for select to authenticated using (private.is_member(workspace_id, 'viewer'));
create policy "blocks: add" on public.calendar_blocks for insert to authenticated with check (private.can_write(workspace_id));
create policy "blocks: remove" on public.calendar_blocks for delete to authenticated using (private.can_write(workspace_id));

grant update (show_post_links) on public.portfolio_settings to authenticated;

grant select on public.business_leads to authenticated;
grant insert (workspace_id, company, website, budget_band, phone), update (company, website, budget_band, phone)
  on public.business_leads to authenticated;
create policy "leads: read" on public.business_leads for select to authenticated using (private.is_member(workspace_id, 'viewer'));
create policy "leads: owner adds" on public.business_leads for insert to authenticated
  with check (private.is_member(workspace_id, 'owner'));
create policy "leads: owner edits" on public.business_leads for update to authenticated
  using (private.is_member(workspace_id, 'owner')) with check (private.is_member(workspace_id, 'owner'));
