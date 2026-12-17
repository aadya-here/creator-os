-- M0: creator data model (docs/creator-build-plan.md §5).
-- Money is integer paise. Every table has RLS. Run after 20261214000000_auth_profiles.sql.

drop table if exists public.otp_requests; -- left over from the Eko experiment

alter table public.profiles add column onboarded_at timestamptz;
grant update (onboarded_at) on public.profiles to authenticated;

-- ═════════ tables ═════════

create table public.workspaces (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null default 'creator' check (kind in ('creator', 'agency')),
  name         text,
  created_by   uuid references auth.users (id) on delete set null,
  legal_name   text,
  address      text,
  gstin        text check (gstin ~ '^[0-9]{2}[A-Z0-9]{13}$'),
  pan_last4    text check (pan_last4 ~ '^[0-9A-Z]{4}$'),
  upi_id       text,
  bank_name    text,
  bank_account text,
  bank_ifsc    text,
  logo_url     text,
  created_at   timestamptz not null default now()
);
-- one creator workspace per person
create unique index workspaces_one_creator_per_user on public.workspaces (created_by) where kind = 'creator';

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

create table public.stages (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  key          text,          -- set for the 8 default stages (labels come from the app dictionaries)
  custom_name  text,          -- set for added or renamed stages
  position     int  not null,
  level        text not null check (level in ('deal', 'deliverable')),
  gate_field   text,
  is_hidden    boolean not null default false,
  check (key is not null or custom_name is not null),
  unique (id, workspace_id),
  unique (workspace_id, key)
);
create index stages_workspace_idx on public.stages (workspace_id, position);

create table public.brands (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  name            text not null check (length(btrim(name)) between 1 and 120),
  contact_name    text,
  phone           text,
  email           text,
  gstin           text,
  billing_address text,
  notes           text,
  created_at      timestamptz not null default now(),
  unique (id, workspace_id)
);
create unique index brands_name_per_workspace on public.brands (workspace_id, lower(btrim(name)));

create table public.deals (
  id                    uuid primary key default gen_random_uuid(),
  owner_workspace_id    uuid not null references public.workspaces (id) on delete cascade, -- always the creator's
  brand_id              uuid not null,
  stage_id              uuid not null,  -- deal-level stage; the shown stage also looks at deliverables (deal_board)
  title                 text,
  value_paise           bigint not null check (value_paise >= 0),
  currency              text not null default 'INR' check (currency = 'INR'),
  payment_terms_days    int not null default 30 check (payment_terms_days between 0 and 365),
  billed_by             text not null default 'creator' check (billed_by in ('creator', 'agency')),
  agency_commission_pct numeric(5, 2) check (agency_commission_pct between 0 and 100),
  status                text not null default 'active' check (status in ('active', 'archived', 'cancelled')),
  notes                 text,
  created_by            uuid default auth.uid() references auth.users (id) on delete set null,
  created_at            timestamptz not null default now(),
  archived_at           timestamptz,
  unique (id, owner_workspace_id),
  -- composite keys make it impossible to point at another workspace's brand or stage
  -- (checked at commit, so deleting a whole workspace can cascade in any order)
  foreign key (brand_id, owner_workspace_id) references public.brands (id, workspace_id) deferrable initially deferred,
  foreign key (stage_id, owner_workspace_id) references public.stages (id, workspace_id) deferrable initially deferred
);
create index deals_workspace_status_idx on public.deals (owner_workspace_id, status);
create index deals_brand_idx on public.deals (brand_id);
create index deals_stage_idx on public.deals (stage_id);

create table public.deal_access ( -- empty until agencies ship
  deal_id      uuid not null references public.deals (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  permission   text not null check (permission in ('manage', 'view')),
  primary key (deal_id, workspace_id)
);
create index deal_access_workspace_idx on public.deal_access (workspace_id);

create table public.deliverables (
  id             uuid primary key default gen_random_uuid(),
  deal_id        uuid not null,
  workspace_id   uuid not null,
  type           text not null default 'reel' check (type in ('reel', 'story', 'post', 'video', 'short', 'other')),
  title          text,
  stage_id       uuid,          -- null = not started yet
  due_date       date,
  shoot_date     date,
  revision_count int not null default 0 check (revision_count >= 0),
  script_text    text,
  script_url     text,
  raw_url        text,
  draft_url      text,
  post_url       text,
  posted_at      timestamptz,
  created_at     timestamptz not null default now(),
  unique (id, deal_id),
  foreign key (deal_id, workspace_id) references public.deals (id, owner_workspace_id) on delete cascade,
  foreign key (stage_id, workspace_id) references public.stages (id, workspace_id) deferrable initially deferred
);
create index deliverables_deal_idx on public.deliverables (deal_id);
create index deliverables_stage_idx on public.deliverables (stage_id);
create index deliverables_due_idx on public.deliverables (workspace_id, due_date);

create table public.stage_events (
  id               bigint generated always as identity primary key,
  deal_id          uuid not null references public.deals (id) on delete cascade,
  deliverable_id   uuid,
  from_stage_id    uuid references public.stages (id) on delete set null,
  to_stage_id      uuid references public.stages (id) on delete set null,
  actor_user_id    uuid default auth.uid() references auth.users (id) on delete set null,
  skipped_gate     boolean not null default false,
  gate_resolved_at timestamptz,
  at               timestamptz not null default now(),
  foreign key (deliverable_id, deal_id) references public.deliverables (id, deal_id) on delete cascade
);
create index stage_events_deal_idx on public.stage_events (deal_id, at);
create index stage_events_deliverable_idx on public.stage_events (deliverable_id);

create table public.contracts (
  id               uuid primary key default gen_random_uuid(),
  deal_id          uuid not null references public.deals (id) on delete cascade,
  template_version text not null default 'v1',
  clauses          jsonb not null default '{}',
  pdf_path         text,
  -- 244 random bits; the only way a brand (no account) reaches the document
  share_token      text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  status           text not null default 'draft' check (status in ('draft', 'sent', 'viewed', 'accepted')),
  sent_at          timestamptz,
  viewed_at        timestamptz,
  created_at       timestamptz not null default now()
);
create index contracts_deal_idx on public.contracts (deal_id);

create table public.invoices (
  id                  uuid primary key default gen_random_uuid(),
  deal_id             uuid not null references public.deals (id) deferrable initially deferred,
  issuer_workspace_id uuid not null references public.workspaces (id) on delete cascade,
  number              text,     -- assigned when issued, never reused
  date                date not null default current_date,
  due_date            date,
  line_items          jsonb not null default '[]',
  subtotal_paise      bigint not null default 0 check (subtotal_paise >= 0),
  gst_paise           bigint not null default 0 check (gst_paise >= 0),
  tds_paise           bigint not null default 0 check (tds_paise >= 0),
  total_paise         bigint not null default 0 check (total_paise >= 0),
  pdf_path            text,
  share_token         text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  status              text not null default 'draft' check (status in ('draft', 'sent', 'viewed', 'paid', 'overdue', 'void')),
  sent_at             timestamptz,
  viewed_at           timestamptz,
  created_at          timestamptz not null default now(),
  unique (issuer_workspace_id, number)
);
create index invoices_deal_idx on public.invoices (deal_id);
create index invoices_status_due_idx on public.invoices (status, due_date);

create table public.invoice_counters (
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  financial_year text not null, -- e.g. '2026-27'
  last_number    int not null default 0,
  primary key (workspace_id, financial_year)
);

create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  invoice_id   uuid not null references public.invoices (id) on delete cascade,
  amount_paise bigint not null check (amount_paise > 0),
  received_on  date not null default current_date,
  method       text not null default 'upi' check (method in ('upi', 'bank', 'other')),
  note         text,
  created_at   timestamptz not null default now()
);
create index payments_invoice_idx on public.payments (invoice_id);

create table public.usage_counters (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  key          text not null,
  count        int not null default 0,
  primary key (workspace_id, key)
);

create table public.portfolio_settings (
  workspace_id     uuid primary key references public.workspaces (id) on delete cascade,
  is_public        boolean not null default false,
  slug             text unique check (slug ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  show_brand_names boolean not null default true,
  show_rates       boolean not null default false
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  payload    jsonb not null default '{}',
  channel    text not null default 'in_app' check (channel in ('push', 'in_app')),
  sent_at    timestamptz,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  keys       jsonb not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.audit_log (
  id           bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  table_name   text not null,
  row_id       uuid not null,
  action       text not null,
  actor        uuid,
  old_data     jsonb,
  new_data     jsonb,
  at           timestamptz not null default now()
);
create index audit_log_workspace_idx on public.audit_log (workspace_id, at desc);

-- ═════════ access helpers (schema not exposed by the API) ═════════

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create function private.role_rank(role text) returns int
language sql immutable set search_path = ''
as $$ select case role when 'owner' then 4 when 'admin' then 3 when 'member' then 2 when 'viewer' then 1 else 0 end $$;

create function private.is_member(ws uuid, min_role text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
      and private.role_rank(m.role) >= private.role_rank(min_role)
  )
$$;

-- access given to another workspace (agencies) through deal_access
create function private.has_deal_grant(deal uuid, need text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.deal_access a
    where a.deal_id = deal
      and (need = 'view' or a.permission = 'manage')
      and private.is_member(a.workspace_id, case need when 'view' then 'viewer' else 'member' end)
  )
$$;

create function private.can_access_deal(deal uuid, need text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.deals d
    where d.id = deal
      and private.is_member(d.owner_workspace_id, case need when 'view' then 'viewer' else 'member' end)
  ) or private.has_deal_grant(deal, need)
$$;

revoke execute on all functions in schema private from public;
grant execute on function private.role_rank(text), private.is_member(uuid, text),
  private.has_deal_grant(uuid, text), private.can_access_deal(uuid, text) to authenticated, service_role;

-- ═════════ triggers ═════════

-- A new deal starts at "Initiation"; deals and deliverables may only use stages of their own level.
create function private.check_deal_stage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.stage_id is null then
    select id into new.stage_id from public.stages where workspace_id = new.owner_workspace_id and key = 'initiation';
  elsif not exists (select 1 from public.stages where id = new.stage_id and level = 'deal') then
    raise exception 'deals can only use deal-level stages' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger deals_stage before insert or update of stage_id on public.deals
  for each row execute function private.check_deal_stage();

create function private.check_deliverable_stage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.stage_id is not null and not exists (select 1 from public.stages where id = new.stage_id and level = 'deliverable') then
    raise exception 'deliverables can only use deliverable-level stages' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger deliverables_stage before insert or update of stage_id on public.deliverables
  for each row execute function private.check_deliverable_stage();

-- audit trail for money records
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  ws uuid;
begin
  if tg_table_name = 'invoices' then
    ws := (r ->> 'issuer_workspace_id')::uuid;
  else
    select issuer_workspace_id into ws from public.invoices where id = (r ->> 'invoice_id')::uuid;
  end if;
  -- skip when the whole workspace (or invoice) is being deleted
  if ws is not null and exists (select 1 from public.workspaces where id = ws) then
    insert into public.audit_log (workspace_id, table_name, row_id, action, actor, old_data, new_data)
    values (ws, tg_table_name, (r ->> 'id')::uuid, tg_op, auth.uid(),
            case when tg_op <> 'INSERT' then to_jsonb(old) end,
            case when tg_op <> 'DELETE' then to_jsonb(new) end);
  end if;
  return null;
end $$;
create trigger invoices_audit after insert or update or delete on public.invoices for each row execute function private.audit();
create trigger payments_audit after insert or update or delete on public.payments for each row execute function private.audit();

-- ═════════ workspace bootstrap ═════════

-- Creates the signed-in person's creator workspace with the default stages. Safe to call every time.
create function public.ensure_creator_workspace() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws  uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0)); -- two tabs can't both create one
  select id into ws from public.workspaces where created_by = uid and kind = 'creator';
  if ws is not null then
    return ws;
  end if;

  insert into public.workspaces (kind, created_by) values ('creator', uid) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, uid, 'owner');
  insert into public.portfolio_settings (workspace_id) values (ws);
  insert into public.stages (workspace_id, key, position, level, gate_field) values
    (ws, 'initiation',       10, 'deal',        null),
    (ws, 'finalised',        20, 'deal',        'amount_deliverables'),
    (ws, 'awaiting_script',  30, 'deliverable', 'contract'),
    (ws, 'shot',             40, 'deliverable', 'script'),
    (ws, 'draft',            50, 'deliverable', 'raw_url'),
    (ws, 'approved',         60, 'deliverable', 'draft_url'),
    (ws, 'invoice_raised',   70, 'deal',        'post_url'),
    (ws, 'payment_received', 80, 'deal',        'payment');
  return ws;
end $$;
revoke execute on function public.ensure_creator_workspace() from public, anon;
grant execute on function public.ensure_creator_workspace() to authenticated;

-- ═════════ pipeline view ═════════

-- A deal shows the earliest stage among its deliverables once all have started, until it is invoiced.
create view public.deal_board with (security_invoker = true) as
select
  d.id, d.owner_workspace_id, d.brand_id, b.name as brand_name, d.title, d.value_paise, d.status, d.created_at,
  s.id as stage_id, s.key as stage_key, s.custom_name as stage_name, s.position as stage_position,
  a.total as deliverables_total, a.approved as deliverables_approved, a.next_due_date,
  exists (
    select 1 from public.stage_events e where e.deal_id = d.id and e.skipped_gate and e.gate_resolved_at is null
  ) as missing_info
from public.deals d
left join public.brands b on b.id = d.brand_id
join public.stages ds on ds.id = d.stage_id
cross join lateral (
  select
    count(*)::int as total,
    count(*) filter (where ls.position >= ap.position)::int as approved,
    count(*) filter (where dl.stage_id is null)::int as not_started,
    min(dl.due_date) filter (where ls.position is null or ls.position < ap.position) as next_due_date,
    (array_agg(dl.stage_id order by ls.position))[1] as earliest_stage_id
  from public.deliverables dl
  left join public.stages ls on ls.id = dl.stage_id
  left join public.stages ap on ap.workspace_id = d.owner_workspace_id and ap.key = 'approved'
  where dl.deal_id = d.id
) a
join public.stages s on s.id = case
  when a.total > 0 and a.not_started = 0 and ds.position <
    (select i.position from public.stages i where i.workspace_id = d.owner_workspace_id and i.key = 'invoice_raised')
  then a.earliest_stage_id
  else d.stage_id
end;

-- ═════════ row level security ═════════

do $$
declare t text;
begin
  foreach t in array array['workspaces', 'workspace_members', 'stages', 'brands', 'deals', 'deal_access', 'deliverables',
    'stage_events', 'contracts', 'invoices', 'invoice_counters', 'payments', 'usage_counters', 'portfolio_settings',
    'notifications', 'push_subscriptions', 'audit_log']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
revoke all on public.deal_board from anon, authenticated;
grant select on public.deal_board to authenticated, service_role;

-- workspaces: members read; only the owner changes business and payout details
grant select on public.workspaces to authenticated;
grant update (name, legal_name, address, gstin, pan_last4, upi_id, bank_name, bank_account, bank_ifsc, logo_url)
  on public.workspaces to authenticated;
create policy "workspaces: members read" on public.workspaces for select to authenticated
  using (private.is_member(id, 'viewer'));
create policy "workspaces: owner updates" on public.workspaces for update to authenticated
  using (private.is_member(id, 'owner')) with check (private.is_member(id, 'owner'));

grant select on public.workspace_members to authenticated;
create policy "members: read own workspaces" on public.workspace_members for select to authenticated
  using (private.is_member(workspace_id, 'viewer'));

grant select, insert, update, delete on public.stages to authenticated;
create policy "stages: read" on public.stages for select to authenticated using (private.is_member(workspace_id, 'viewer'));
create policy "stages: add" on public.stages for insert to authenticated
  with check (private.is_member(workspace_id, 'member') and key is null);
create policy "stages: edit" on public.stages for update to authenticated
  using (private.is_member(workspace_id, 'member')) with check (private.is_member(workspace_id, 'member'));
create policy "stages: remove custom" on public.stages for delete to authenticated
  using (private.is_member(workspace_id, 'member') and key is null);

grant select, delete on public.brands to authenticated;
grant insert (workspace_id, name, contact_name, phone, email, gstin, billing_address, notes) on public.brands to authenticated;
grant update (name, contact_name, phone, email, gstin, billing_address, notes) on public.brands to authenticated;
create policy "brands: read" on public.brands for select to authenticated using (private.is_member(workspace_id, 'viewer'));
create policy "brands: add" on public.brands for insert to authenticated with check (private.is_member(workspace_id, 'member'));
create policy "brands: edit" on public.brands for update to authenticated
  using (private.is_member(workspace_id, 'member')) with check (private.is_member(workspace_id, 'member'));
create policy "brands: remove" on public.brands for delete to authenticated using (private.is_member(workspace_id, 'member'));

-- deals: owner_workspace_id, created_by and billing fields are not client-writable
grant select, delete on public.deals to authenticated;
grant insert (owner_workspace_id, brand_id, stage_id, title, value_paise, payment_terms_days, notes) on public.deals to authenticated;
grant update (brand_id, stage_id, title, value_paise, payment_terms_days, status, notes, archived_at) on public.deals to authenticated;
create policy "deals: read" on public.deals for select to authenticated
  using (private.is_member(owner_workspace_id, 'viewer') or private.has_deal_grant(id, 'view'));
create policy "deals: add" on public.deals for insert to authenticated
  with check (private.is_member(owner_workspace_id, 'member'));
create policy "deals: edit" on public.deals for update to authenticated
  using (private.is_member(owner_workspace_id, 'member') or private.has_deal_grant(id, 'manage'))
  with check (private.is_member(owner_workspace_id, 'member') or private.has_deal_grant(id, 'manage'));
create policy "deals: remove" on public.deals for delete to authenticated
  using (private.is_member(owner_workspace_id, 'member'));

grant select on public.deal_access to authenticated;
create policy "deal_access: read" on public.deal_access for select to authenticated
  using (private.is_member(workspace_id, 'viewer') or private.can_access_deal(deal_id, 'view'));

grant select, insert, update, delete on public.deliverables to authenticated;
create policy "deliverables: read" on public.deliverables for select to authenticated using (private.can_access_deal(deal_id, 'view'));
create policy "deliverables: add" on public.deliverables for insert to authenticated with check (private.can_access_deal(deal_id, 'manage'));
create policy "deliverables: edit" on public.deliverables for update to authenticated
  using (private.can_access_deal(deal_id, 'manage')) with check (private.can_access_deal(deal_id, 'manage'));
create policy "deliverables: remove" on public.deliverables for delete to authenticated using (private.can_access_deal(deal_id, 'manage'));

-- history is append-only, apart from marking a skipped gate as filled in
grant select on public.stage_events to authenticated;
grant insert (deal_id, deliverable_id, from_stage_id, to_stage_id, skipped_gate) on public.stage_events to authenticated;
grant update (gate_resolved_at) on public.stage_events to authenticated;
create policy "events: read" on public.stage_events for select to authenticated using (private.can_access_deal(deal_id, 'view'));
create policy "events: add" on public.stage_events for insert to authenticated with check (private.can_access_deal(deal_id, 'manage'));
create policy "events: resolve gate" on public.stage_events for update to authenticated
  using (private.can_access_deal(deal_id, 'manage')) with check (private.can_access_deal(deal_id, 'manage'));

-- contracts and invoices: people edit drafts; sending, numbering and payments go through server functions (M2)
grant select on public.contracts to authenticated;
grant insert (deal_id, template_version, clauses), update (clauses) on public.contracts to authenticated;
create policy "contracts: read" on public.contracts for select to authenticated using (private.can_access_deal(deal_id, 'view'));
create policy "contracts: draft" on public.contracts for insert to authenticated with check (private.can_access_deal(deal_id, 'manage'));
create policy "contracts: edit draft" on public.contracts for update to authenticated
  using (status = 'draft' and private.can_access_deal(deal_id, 'manage'))
  with check (status = 'draft' and private.can_access_deal(deal_id, 'manage'));

grant select, delete on public.invoices to authenticated;
grant insert (deal_id, issuer_workspace_id, date, due_date, line_items, subtotal_paise, gst_paise, tds_paise, total_paise)
  on public.invoices to authenticated;
grant update (date, due_date, line_items, subtotal_paise, gst_paise, tds_paise, total_paise) on public.invoices to authenticated;
create policy "invoices: read" on public.invoices for select to authenticated using (private.can_access_deal(deal_id, 'view'));
create policy "invoices: draft" on public.invoices for insert to authenticated
  with check (private.can_access_deal(deal_id, 'manage') and private.is_member(issuer_workspace_id, 'member'));
create policy "invoices: edit draft" on public.invoices for update to authenticated
  using (status = 'draft' and private.is_member(issuer_workspace_id, 'member'))
  with check (status = 'draft' and private.is_member(issuer_workspace_id, 'member'));
create policy "invoices: delete draft" on public.invoices for delete to authenticated
  using (status = 'draft' and private.is_member(issuer_workspace_id, 'member'));

grant select on public.payments to authenticated;
create policy "payments: read" on public.payments for select to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id)); -- invoice RLS applies

grant select on public.usage_counters to authenticated;
create policy "usage: read" on public.usage_counters for select to authenticated using (private.is_member(workspace_id, 'viewer'));

grant select on public.portfolio_settings to authenticated;
grant update (is_public, slug, show_brand_names, show_rates) on public.portfolio_settings to authenticated;
create policy "portfolio: read" on public.portfolio_settings for select to authenticated using (private.is_member(workspace_id, 'viewer'));
create policy "portfolio: owner updates" on public.portfolio_settings for update to authenticated
  using (private.is_member(workspace_id, 'owner')) with check (private.is_member(workspace_id, 'owner'));

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "notifications: read own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, delete on public.push_subscriptions to authenticated;
grant insert (endpoint, keys), update (keys) on public.push_subscriptions to authenticated;
create policy "push: own" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.audit_log to authenticated;
create policy "audit: owner reads" on public.audit_log for select to authenticated using (private.is_member(workspace_id, 'owner'));
-- invoice_counters: no grants, no policies (server only)
