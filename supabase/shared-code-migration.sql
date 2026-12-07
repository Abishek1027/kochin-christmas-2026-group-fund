-- Shared group-code access migration for the existing trip database.
-- This preserves trip_groups, categories, transactions, transfers, amounts and roles.
-- Run once in Supabase SQL Editor BEFORE enabling shared-code access.
-- Existing email-auth identities are detached from roster entries so members can
-- claim their own roster entry with the new anonymous-auth browser session.

update public.members set user_id = null;

-- Keep the existing RLS model. Supabase anonymous users are authenticated users,
-- so is_group_member(group_id) continues to protect all client-side table access.
-- The Next.js server route uses the service-role key only on the server to bind
-- a verified session to one unclaimed roster row.
