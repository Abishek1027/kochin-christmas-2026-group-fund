-- Trip Mate: allow only group admins to correct or remove ledger entries.
-- Run this additive migration in Supabase SQL Editor after the existing
-- multi-device access migration has been applied. It does not modify data.

drop policy if exists "admins update transactions" on public.transactions;
create policy "admins update transactions"
  on public.transactions
  for update
  using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

drop policy if exists "admins delete transactions" on public.transactions;
create policy "admins delete transactions"
  on public.transactions
  for delete
  using (public.is_group_admin(group_id));
