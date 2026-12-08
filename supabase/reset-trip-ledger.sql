-- Trip Mate fresh start: clears the selected trip's financial ledger.
-- DESTRUCTIVE: run once in Supabase SQL Editor only after reviewing the target group.
-- Deletes all transactions (contributions, expenses, refunds) and all UPI submissions
-- (pending, approved, rejected). Keeps the trip, members, roles, categories and allocations.
-- Budget transfer records and current category allocations are intentionally preserved.

begin;
do $$
declare
  v_group_id uuid;
  v_matches integer;
  v_deleted_submissions integer;
  v_deleted_transactions integer;
begin
  select count(*) into v_matches
  from public.trip_groups
  where name ilike 'Kochin%Christmas 2026%';

  if v_matches <> 1 then
    raise exception 'Expected exactly one Kochin Christmas 2026 group, found %. No records were deleted.', v_matches;
  end if;

  select id into v_group_id
  from public.trip_groups
  where name ilike 'Kochin%Christmas 2026%';

  -- Remove submissions first because approved submissions reference transactions.
  delete from public.upi_contribution_submissions
  where group_id = v_group_id;
  get diagnostics v_deleted_submissions = row_count;

  delete from public.transactions
  where group_id = v_group_id;
  get diagnostics v_deleted_transactions = row_count;

  raise notice 'Trip Mate ledger reset complete. UPI submissions deleted: %, transactions deleted: %.',
    v_deleted_submissions, v_deleted_transactions;
end $$;
commit;
