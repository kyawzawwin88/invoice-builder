## Why

Issue #13 asks that a signed-in user can bring an existing customer list into any Invoice Builder app from a CSV file, instead of typing each customer by hand. The import must follow the same rules as manual entry and must be safe to retry.

## What Changes

- Add an `/customers/import` route to each of the six apps, guarded by `auth.requireSession()` and scoped to the signed-in user's customers in that app.
- The user uploads a CSV, maps its columns to customer fields, and sees a preview that marks each row valid, invalid, or duplicate before anything is saved.
- Rows use the shared `validateCustomer` rules and the `duplicateWarnings` rules from `add-customer-validation`. Duplicates, including repeats inside the file, are skipped.
- Importing the same file again creates no new customers, because the first import's rows are now duplicates.
- After the import the page lists every skipped row with its reason, and offers the same report as a CSV download.
- Add a "Import CSV" link on the customers page.

## Capabilities

### Modified Capabilities

- `customer`: add CSV import.

## Impact

- New `csv.ts`, `import.ts`, `import-form.tsx` in `packages/nextjs/customer`; `previewImport` and `importCustomers` service methods, an `insertMany` store method, and an `importCustomers` action.
- `packages/nextjs/workspace`: new `CustomerImportPage` and re-exported action.
- Each of the six apps: `src/app/customers/import/page.tsx` and an `importCustomers` server action wrapper.
- No new dependencies.
- Out of scope: Xero/QuickBooks/HubSpot sync (#22), CSV export (#19), plan limits (#18), notes and tags (#17), multiple contacts (#14), custom fields (#25), updating existing customers from a file, a per-row "Save anyway".
