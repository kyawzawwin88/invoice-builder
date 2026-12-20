## Why
Users uploading a customer CSV cannot see the format the importer expects, and the customer list links to external sync (Xero, QuickBooks, HubSpot) that is not usable yet.

## What Changes
- The import page offers a "Download sample CSV" link (`customers-sample.csv`) built from the importer's own field list and labels, with one example row the importer accepts.
- The customer list toolbar no longer links to `/customers/sync`. The route and sync code stay.

## Impact
- Affected specs: customer
- Affected code: `packages/nextjs/customer` (import form, sample CSV), `packages/nextjs/workspace` (customer list page). All six apps pick it up.
