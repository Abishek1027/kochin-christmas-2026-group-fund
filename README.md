# Kochin – Christmas 2026 🍻🍾

A mobile-first shared group trip fund application for 14 members, December 25–27, 2026. This is a common wallet and budget tracker, not an expense-splitting app.

## Current implementation
- Named trip header and 14-person roster.
- Shared group access code checked by a server-side Next.js route.
- Member selects their name once; Supabase anonymous authentication keeps the browser session signed in.
- Server-side member-to-session binding; the service-role key is never sent to the browser.
- Shared dashboard with collected, spent, available and unallocated figures.
- Budget categories: Petrol, Stay, Alcohol, Food, Side dishes & snacks, Cigarettes, Tea stops, Contingency.
- Expense and contribution recording.
- Budget editing and flexible category-to-category reallocation.
- Supabase Realtime subscriptions for transactions, categories and members.
- Transaction attribution to authenticated user and timestamp.

## Important status
This is an implementation starter, **not a fully production-ready deployed service**. The shared-code flow requires the SQL migration, Supabase Anonymous Sign-Ins, and the two server-only environment variables below. Test with a second browser/device before sharing. The existing Invite control is not implemented for shared-code access and should not be used.

## Local setup
1. Install Node.js 18+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Fill in your Supabase project URL and anon key, plus the server-only `SUPABASE_SERVICE_ROLE_KEY` and a long random `GROUP_ACCESS_CODE`.
5. Run `npm run dev`; open http://localhost:3000.

Without Supabase config, the app shows a configuration notice rather than pretending to save shared transactions.

## Supabase setup
1. Use the existing Supabase project and existing database. Do **not** rerun the bootstrap/seed block in `schema.sql` on a database that already contains your trip data.
2. In Supabase SQL Editor, run `supabase/shared-code-migration.sql` once. It clears only `members.user_id` so each member can claim their roster row; it does not delete transactions, categories, allocations, contributions, transfers or roles.
3. Enable Authentication → Sign In / Providers → Anonymous Sign-Ins.
4. Set `SUPABASE_SERVICE_ROLE_KEY` and `GROUP_ACCESS_CODE` in `.env.local` and in your deployment environment. Use a long random code (at least 20 characters).
5. Restart the local server. Enter the shared code, select your name, and join. Each member name can be linked to one browser session at a time.
6. Deploy on Vercel and add all four environment variables there. The service-role key and group code must remain server-side.

## Financial model
- Total collected = sum of contribution transactions.
- Total spent = sum of expense transactions.
- Available wallet = contributions + refunds - expenses.
- Category spent = sum of expenses in that category.
- Category remaining = current allocation - category spent.
- Unallocated = total collected - total category allocations.
- Budget transfers only change category allocations and are recorded separately.
- Expected/unpaid contributions are not counted as money available.

## Security and production checklist
- Never expose the Supabase service-role key or shared group code in browser code.
- The shared code is a bearer secret: anyone who has it can enter and can choose an unclaimed member name. It does not verify a person's real-world identity.
- A member name is linked to one browser session. If that browser session is lost, the admin must reset that member row's `user_id` to `NULL` in Supabase before the member can claim it again.
- Protect the group code from public posting and rotate it if it leaks.
- Add database constraints/triggers to ensure category_id and member_id belong to the same group as the transaction.
- Add immutable audit / correction workflows instead of silently editing or deleting financial transactions.
- Restrict budget edits and transfers to admins if required; current UI exposes the budget tools to group members and the sample RLS policy permits group-member updates. Tighten this before production if only selected admins should change allocations.
- Add admin-only group setup and category creation screens.
- Test RLS using two normal accounts and one non-member account before sharing.
- Configure backups and email delivery.
