-- Multi-device shared-code access migration.
-- Run ONCE in Supabase SQL Editor. It preserves all trip members, roles,
-- contributions, expenses, refunds, categories, allocations and transfers.
-- It adds one auth-session-to-member link per browser/device. The same member
-- can therefore be linked to many anonymous Supabase auth users.

create table if not exists public.member_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.trip_groups(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index if not exists member_sessions_member_id_idx
  on public.member_sessions(member_id);

alter table public.member_sessions enable row level security;
revoke all on public.member_sessions from anon, authenticated;
grant select on public.member_sessions to authenticated;

drop policy if exists "users read own member session" on public.member_sessions;
create policy "users read own member session"
  on public.member_sessions for select
  to authenticated
  using (user_id = auth.uid());

-- Group membership and admin checks now use the per-device mapping table.
-- Existing policies that call these functions automatically use the new logic.
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.member_sessions ms
    where ms.group_id = p_group_id and ms.user_id = auth.uid()
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.member_sessions ms
    join public.members m on m.id = ms.member_id and m.group_id = ms.group_id
    where ms.group_id = p_group_id and ms.user_id = auth.uid() and m.role = 'admin'
  );
$$;

-- The old single-device column is intentionally left in place for compatibility,
-- but new logins no longer read or write members.user_id.
