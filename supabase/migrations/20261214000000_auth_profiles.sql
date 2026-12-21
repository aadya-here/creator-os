-- Auth foundations (PRD §5 profiles, §6.1 sign-in, §11 security).
-- Run in the Supabase SQL editor or with `supabase db push`.

-- ───────── profiles ─────────
create table public.profiles (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  display_name      text,
  email             text,
  phone             text unique check (phone ~ '^[6-9][0-9]{9}$'),   -- 10-digit Indian mobile, verified by OTP
  phone_verified_at timestamptz,
  preferred_locale  text not null default 'en' check (preferred_locale in ('hi', 'en')),
  created_at        timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

create policy "profiles: update own" on public.profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Users may edit only these columns themselves. phone / phone_verified_at are written by the
-- server after an OTP check, with the service role.
revoke update on public.profiles from authenticated;
grant update (display_name, preferred_locale) on public.profiles to authenticated;

-- Create a profile for every new auth user (Google or phone).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    -- phone-only accounts carry an internal placeholder address; don't treat it as a real email
    case when new.email like '%@phone.kolabo.invalid' then null else new.email end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────── phone_verifications (server only) ─────────
-- One row per phone.email verification we accepted. The primary key on the URL hash
-- makes each verification single-use, so a leaked user_json_url can't be replayed.
create table if not exists public.phone_verifications (
  url_hash    text primary key,
  phone       text not null,
  purpose     text not null check (purpose in ('signin', 'link')),
  created_at  timestamptz not null default now()
);

-- RLS on with no policies: only the service role (server) can read or write.
alter table public.phone_verifications enable row level security;
