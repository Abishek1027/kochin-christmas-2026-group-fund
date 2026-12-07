-- Kochin – Christmas 2026 🍻🍾
-- Run in Supabase SQL Editor. Configure Supabase Auth email magic links first.
create extension if not exists pgcrypto;

create table if not exists public.trip_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trip_start date not null default '2026-12-25',
  trip_end date not null default '2026-12-27',
  currency text not null default 'INR',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (trip_end >= trip_start)
);
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.trip_groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  email text,
  display_name text not null,
  role text not null default 'member' check(role in ('admin','member')),
  created_at timestamptz not null default now(),
  unique(group_id,email),
  unique(group_id,user_id)
);
create table if not exists public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.trip_groups(id) on delete cascade,
  name text not null,
  icon text not null default 'other',
  allocation numeric(12,2) not null default 0 check(allocation >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique(group_id,name)
);
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.trip_groups(id) on delete cascade,
  type text not null check(type in ('contribution','expense','refund')),
  amount numeric(12,2) not null check(amount > 0),
  description text not null,
  category_id uuid references public.budget_categories(id),
  member_id uuid references public.members(id),
  recorded_by uuid not null default auth.uid() references auth.users(id),
  receipt_url text,
  created_at timestamptz not null default now(),
  check ((type='expense' and category_id is not null) or type<>'expense')
);
create table if not exists public.budget_transfers (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.trip_groups(id) on delete cascade,
  from_category uuid not null references public.budget_categories(id),
  to_category uuid not null references public.budget_categories(id),
  amount numeric(12,2) not null check(amount>0),
  note text,
  recorded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check(from_category<>to_category)
);

create or replace function public.is_group_member(p_group_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.members where group_id=p_group_id and user_id=auth.uid()) $$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.members where group_id=p_group_id and user_id=auth.uid() and role='admin') $$;

alter table public.trip_groups enable row level security;
alter table public.members enable row level security;
alter table public.budget_categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budget_transfers enable row level security;

create policy "group members read group" on public.trip_groups for select using(public.is_group_member(id));
create policy "authenticated users create group" on public.trip_groups for insert with check(created_by=auth.uid());
create policy "group members read members" on public.members for select using(public.is_group_member(group_id));
create policy "admins manage members" on public.members for all using(public.is_group_admin(group_id)) with check(public.is_group_admin(group_id));
create policy "members read categories" on public.budget_categories for select using(public.is_group_member(group_id));
create policy "members update budgets" on public.budget_categories for update using(public.is_group_member(group_id)) with check(public.is_group_member(group_id));
create policy "admins insert categories" on public.budget_categories for insert with check(public.is_group_admin(group_id));
create policy "members read transactions" on public.transactions for select using(public.is_group_member(group_id));
create policy "members record transactions" on public.transactions for insert with check(public.is_group_member(group_id) and recorded_by=auth.uid());
create policy "members read transfers" on public.budget_transfers for select using(public.is_group_member(group_id));
create policy "members make transfers" on public.budget_transfers for insert with check(public.is_group_member(group_id) and recorded_by=auth.uid());

create or replace function public.transfer_budget(
 p_group_id uuid,p_from_category uuid,p_to_category uuid,p_amount numeric
) returns void language plpgsql security invoker set search_path=public
as $$
declare v_spent numeric;v_allocation numeric;
begin
 if not public.is_group_member(p_group_id) then raise exception 'Not a group member'; end if;
 if p_amount<=0 or p_from_category=p_to_category then raise exception 'Invalid transfer'; end if;
 select allocation into v_allocation from public.budget_categories where id=p_from_category and group_id=p_group_id for update;
 if not found then raise exception 'Source category not found'; end if;
 select coalesce(sum(amount),0) into v_spent from public.transactions where category_id=p_from_category and type='expense';
 if v_allocation-v_spent<p_amount then raise exception 'Transfer exceeds unspent allocation'; end if;
 update public.budget_categories set allocation=allocation-p_amount where id=p_from_category;
 update public.budget_categories set allocation=allocation+p_amount where id=p_to_category and group_id=p_group_id;
 if not found then raise exception 'Destination category not found'; end if;
 insert into public.budget_transfers(group_id,from_category,to_category,amount) values(p_group_id,p_from_category,p_to_category,p_amount);
end $$;

-- Bootstrap the trip group and the 14 named roster entries.
-- Run this AFTER creating/signing in the organizer account. Replace the email below.
do $$
declare v_group uuid; v_admin uuid;
begin
 select id into v_admin from auth.users where email='abiabishek251@gmail.com';
 if v_admin is null then raise notice 'Set organizer email and run this seed block after creating the auth user.'; return; end if;
 insert into public.trip_groups(name,trip_start,trip_end,created_by)
 values('Kochin – Christmas 2026 🍻🍾','2026-12-25','2026-12-27',v_admin)
 returning id into v_group;
 insert into public.members(group_id,user_id,email,display_name,role)
 values(v_group,v_admin,'REPLACE_WITH_ORGANIZER_EMAIL','Abishek','admin');
 insert into public.members(group_id,display_name,role) values
 (v_group,'Kishor','member'),(v_group,'Varun','member'),(v_group,'Bhai','member'),
 (v_group,'Abilash','member'),(v_group,'Deepak','member'),(v_group,'Pradeep','member'),
 (v_group,'Vicky','member'),(v_group,'Godwin','member'),(v_group,'Vijay','member'),
 (v_group,'Ashwin','member'),(v_group,'Yogesh','member'),(v_group,'Sudharsan','member'),
 (v_group,'Kishoth','member');
 insert into public.budget_categories(group_id,name,icon,allocation,sort_order) values
 (v_group,'Petrol','car',0,1),(v_group,'Stay','house',0,2),(v_group,'Alcohol','beer',0,3),
 (v_group,'Food','food',0,4),(v_group,'Side dishes & snacks','snacks',0,5),
 (v_group,'Cigarettes','other',0,6),(v_group,'Tea stops','coffee',0,7),
 (v_group,'Contingency','other',0,8);
end $$;

-- Enable Realtime for shared live updates (ignore duplicate publication membership errors if already enabled).
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.budget_categories;
alter publication supabase_realtime add table public.members;
