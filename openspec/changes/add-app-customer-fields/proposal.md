## Why

Issue #25 asks that three apps extend the customer with fields only their audience needs. Recruitment agencies track placements, and B2B service agencies and subcontractors track contracts and projects. Freelancers, small-business and cross-border keep today's customer unchanged.

## What Changes

- Recruitment: a customer has placements (candidate name, role, start date, optional end date, rate). A user adds, views, edits and removes them on the customer page.
- B2B services and subcontractors: a customer has contracts (title, reference, start date, optional end date, value) and projects (name, optional contract, status), managed the same way.
- Records are stored in the owning app's own database, scoped to the signed-in user and the customer. No app reads another app's records.
- A new shared `nextjs-customer-records` package holds the generic record engine (field definitions, validation, MongoDB store, service, server-action handlers, section view) and the contract and project definitions that two apps use. It has no app names. The shared workspace package composes it; each app passes only its record kinds and its own server actions, through the `records` option of `createWorkspacePages`.

## Capabilities

### New Capabilities
- `customer-records`: app-specific records on a customer.

## Impact

- `packages/nextjs/customer-records`: new package.
- `apps/recruitment`, `apps/b2b-services`, `apps/subcontractors`: two server action wrappers in `src/app/actions.ts`, the record kinds in `workspace.ts`, the new package in `package.json` and `transpilePackages`.
- Out of scope: invoicing changes, CRM features, cross-app data transfer, record CSV import/export, rate or value in invoices.
