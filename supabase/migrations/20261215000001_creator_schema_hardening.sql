-- Fixes from Supabase's advisors after applying 20261215000000_creator_schema.sql.

-- Trigger functions never need to be callable by API roles (triggers don't check the caller's EXECUTE right).
revoke execute on function private.audit(), private.check_deal_stage(), private.check_deliverable_stage()
  from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
-- Supabase's own event-trigger helper, flagged for the same reason
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- Indexes that exactly cover each foreign key (speeds up deletes and joins)
drop index public.deals_brand_idx, public.deals_stage_idx, public.deliverables_deal_idx,
  public.deliverables_stage_idx, public.stage_events_deliverable_idx;

create index deals_brand_idx on public.deals (brand_id, owner_workspace_id);
create index deals_stage_idx on public.deals (stage_id, owner_workspace_id);
create index deals_created_by_idx on public.deals (created_by);
create index deliverables_deal_idx on public.deliverables (deal_id, workspace_id);
create index deliverables_stage_idx on public.deliverables (stage_id, workspace_id);
create index stage_events_deliverable_idx on public.stage_events (deliverable_id, deal_id);
create index stage_events_from_stage_idx on public.stage_events (from_stage_id);
create index stage_events_to_stage_idx on public.stage_events (to_stage_id);
create index stage_events_actor_idx on public.stage_events (actor_user_id);
