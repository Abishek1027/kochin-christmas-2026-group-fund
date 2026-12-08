# Trip Mate — Christmas 2026 – Kochi

This is a **replacement-file patch**, not a full project archive. Copy the files into your existing Next.js project, preserving your current `.env.local` and all existing Supabase data.

## Files to replace/add

- `app/page.tsx` — Trip Mate branding, Canoly Heritage map link, UPI contribution flow and admin review.
- `app/layout.tsx` — browser title and metadata.
- `app/api/group-access/route.ts` — shared-code, multi-device membership route.
- `package.json` and `package-lock.json` — package name changed to `trip-mate` (dependencies unchanged).
- `supabase/multi-device-access-migration.sql` — run only if the multi-device login migration has NOT already been applied.
- `supabase/upi-contribution-migration.sql` — new additive UPI workflow migration; run once, after multi-device migration.

## Important database sequence

1. Check whether `member_sessions` already exists in Supabase. If it does, the multi-device migration has likely already been applied; do **not** run it again unless you have confirmed it is safe and needed.
2. If multi-device access is not yet installed, run `supabase/multi-device-access-migration.sql` once in Supabase SQL Editor.
3. Run `supabase/upi-contribution-migration.sql` once.

Both migrations are additive. They do not drop or truncate existing members, contributions, expenses, categories, budget allocations, transfers or transaction history. Do not rerun the original `schema.sql` or any seed script.

## UPI workflow

- UPI ID: `abiabishek251-2@okicici`
- A member opens their UPI app using the prefilled payment intent, completes the payment, then submits the UTR/reference in Trip Mate.
- The submission remains **pending** and is not included in the collected total or available balance.
- An admin checks the actual UPI/bank transaction and approves or rejects the submission.
- Only approval creates a contribution transaction in the shared ledger. App redirects and screenshots are not automatic payment verification.
- Existing recorded contributions remain untouched. Do not submit a second UPI entry for a contribution that is already in the ledger.

## Hotel map

The Overview links **Canoly Heritage** to the exact Google Maps short link supplied for the trip.

## Environment variables

Keep your existing `.env.local` unchanged. The app expects the existing Supabase URL and anon key in the browser, and `SUPABASE_SERVICE_ROLE_KEY` plus `GROUP_ACCESS_CODE` on the server for `/api/group-access`. Never expose the service-role key in a `NEXT_PUBLIC_` variable or commit `.env.local`.

## Apply locally

1. Back up the current project folder.
2. Copy the replacement files into the matching paths above.
3. Merge the `package.json` name change into your existing package file if you have made other dependency changes. Then run `npm install` to refresh the lockfile.
4. Run `npm run dev` and test login, wallet totals, existing transactions, hotel map, UPI submission and admin review.
5. Commit and push to the connected GitHub branch to trigger Vercel deployment.

## Rename GitHub and Vercel project (optional external step)

The app code cannot rename hosted resources by itself. To brand the repository and deployment URL too:

- GitHub: repository **Settings → General → Repository name**, change it to `trip-mate` (if available). Then update the local remote URL if Git does not automatically keep working:
  `git remote set-url origin https://github.com/Abishek1027/trip-mate.git`
- Vercel: project **Settings → General → Project Name**, change it to `trip-mate` if available. Check the resulting deployment domain and update any bookmarks/integrations if it changes.

Keep the existing Supabase project and environment variables. Do not create a new Supabase project for this branding update.
