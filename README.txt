TRIP MATE — FRESH START UPDATE

Files to replace:
  app/page.tsx
  app/styles.css

Database reset (separate, destructive step):
  supabase/reset-trip-ledger.sql

The UI update:
- Adds a two-column Contributions view: Available Balance and Your Contribution.
- Keeps Available Balance prominent and live from confirmed transactions.
- Adds a Pay now action that smoothly scrolls to the focused UPI payment form.
- Keeps the existing UPI apps, pending confirmation, and admin approval flow.
- Keeps the existing hotel, budget, member, and transaction features.

IMPORTANT DATABASE NOTE:
The SQL reset is NOT run automatically by replacing the app files. Review it and run it
manually in Supabase SQL Editor only if you want to permanently clear the selected trip's
financial ledger. It deletes all transactions (contributions, expenses, refunds) and all
UPI payment submissions. It preserves the trip, members, roles, budget categories,
category allocations, and budget transfer records.

After replacing the two app files:
  npm.cmd run dev

No schema.sql rerun is required. Do not rerun the original schema or seed script.
