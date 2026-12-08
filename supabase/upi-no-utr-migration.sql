-- Trip Mate: allow UPI payment confirmation without asking members for a UTR.
-- Additive and data-preserving. Existing UTR values and submissions remain intact.
-- Run once AFTER the original upi-contribution-migration.sql.

alter table public.upi_contribution_submissions
  alter column utr_reference drop not null;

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
  v_description text;
begin
  select * into v_submission from public.upi_contribution_submissions
  where id = p_submission_id for update;
  if not found then raise exception 'UPI submission not found'; end if;
  if not public.is_group_admin(v_submission.group_id) then
    raise exception 'Only a trip admin can review UPI contributions';
  end if;
  if v_submission.status <> 'pending' then
    raise exception 'This UPI submission has already been reviewed';
  end if;
  if p_approve then
    v_description := case when nullif(trim(v_submission.utr_reference), '') is not null
      then 'UPI contribution · UTR ' || v_submission.utr_reference
      else 'UPI contribution · manually verified by admin' end;
    insert into public.transactions(group_id,type,amount,description,member_id,recorded_by)
    values(v_submission.group_id,'contribution',v_submission.amount,v_description,v_submission.member_id,auth.uid())
    returning id into v_transaction_id;
    update public.upi_contribution_submissions set status='approved',reviewed_by=auth.uid(),
      reviewed_at=now(),review_note=p_review_note,transaction_id=v_transaction_id where id=p_submission_id;
  else
    update public.upi_contribution_submissions set status='rejected',reviewed_by=auth.uid(),
      reviewed_at=now(),review_note=p_review_note where id=p_submission_id;
  end if;
  return v_transaction_id;
end;
$$;

grant execute on function public.review_upi_contribution(uuid,boolean,text) to authenticated;
