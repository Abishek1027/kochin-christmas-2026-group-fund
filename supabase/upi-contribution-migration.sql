-- Trip Mate: UPI contribution requests with manual admin verification.
-- Additive migration: does not modify or delete existing financial records.
-- Run once, after multi-device-access-migration.sql has been applied.

create table if not exists public.upi_contribution_submissions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.trip_groups(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  utr_reference text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  review_note text,
  transaction_id uuid references public.transactions(id),
  created_at timestamptz not null default now(),
  unique (group_id, utr_reference)
);

create index if not exists upi_contribution_submissions_group_status_idx
  on public.upi_contribution_submissions(group_id, status, created_at desc);

alter table public.upi_contribution_submissions enable row level security;
revoke all on public.upi_contribution_submissions from anon;
grant select, insert on public.upi_contribution_submissions to authenticated;
grant update on public.upi_contribution_submissions to authenticated;

drop policy if exists "members read own or admins read UPI submissions" on public.upi_contribution_submissions;
create policy "members read own or admins read UPI submissions"
  on public.upi_contribution_submissions for select to authenticated
  using (
    public.is_group_admin(group_id)
    or exists (
      select 1 from public.member_sessions ms
      where ms.group_id = upi_contribution_submissions.group_id
        and ms.member_id = upi_contribution_submissions.member_id
        and ms.user_id = auth.uid()
    )
  );

drop policy if exists "members submit own UPI contributions" on public.upi_contribution_submissions;
create policy "members submit own UPI contributions"
  on public.upi_contribution_submissions for insert to authenticated
  with check (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and transaction_id is null
    and exists (
      select 1 from public.member_sessions ms
      where ms.group_id = upi_contribution_submissions.group_id
        and ms.member_id = upi_contribution_submissions.member_id
        and ms.user_id = auth.uid()
    )
  );

drop policy if exists "admins review UPI submissions" on public.upi_contribution_submissions;
create policy "admins review UPI submissions"
  on public.upi_contribution_submissions for update to authenticated
  using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

create or replace function public.review_upi_contribution(
  p_submission_id uuid,
  p_approve boolean,
  p_review_note text default null
) returns uuid
language plpgsql security invoker set search_path = public
as $$
declare
  v_submission public.upi_contribution_submissions%rowtype;
  v_transaction_id uuid;
begin
  select * into v_submission
  from public.upi_contribution_submissions
  where id = p_submission_id
  for update;

  if not found then raise exception 'UPI submission not found'; end if;
  if not public.is_group_admin(v_submission.group_id) then
    raise exception 'Only a trip admin can review UPI contributions';
  end if;
  if v_submission.status <> 'pending' then
    raise exception 'This UPI submission has already been reviewed';
  end if;

  if p_approve then
    insert into public.transactions(
      group_id, type, amount, description, member_id, recorded_by
    ) values (
      v_submission.group_id,
      'contribution',
      v_submission.amount,
      'UPI contribution · UTR ' || v_submission.utr_reference,
      v_submission.member_id,
      auth.uid()
    ) returning id into v_transaction_id;

    update public.upi_contribution_submissions
    set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
        review_note = p_review_note, transaction_id = v_transaction_id
    where id = p_submission_id;
  else
    update public.upi_contribution_submissions
    set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(),
        review_note = p_review_note
    where id = p_submission_id;
  end if;

  return v_transaction_id;
end;
$$;

grant execute on function public.review_upi_contribution(uuid, boolean, text) to authenticated;

-- Enable Realtime for payment status updates (safe if already included).
do $$ begin
  alter publication supabase_realtime add table public.upi_contribution_submissions;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
