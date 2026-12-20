## Why

Issue #150: the customer detail page stacks the details, contacts, notes, tags, payment behaviour, invoices, statements and portal links in one long column. Grouping them in the liquid glass Tabs component (#134) makes the page easier to scan, matching the edit page.

## What Changes

- The customer detail page keeps the header above the tabs: name, status, limit and delete alerts, Edit link, Archive, Unarchive and Delete controls.
- The sections move into a `GlassTabs` set labelled "Customer sections", in this order: Details, Contacts, Records, Invoices, Recurring Invoice, Notes, Tags, Payment behaviour, Portal. Records shows only for apps that supply record kinds.
- Details holds the billing email, address, tax ID and its validation, the invoice defaults and the default reminder schedule. Invoices holds the customer invoices and the statement panel. Recurring Invoice holds the app's recurring invoice section, or a short empty state. Payment behaviour holds payment insights and autopay.
- Details is selected first. A section alert in the query opens its tab instead: `contacts=refused` opens Contacts, `notes=conflict` opens Notes, `tags=conflict` opens Tags. Limit and delete alerts are header alerts and leave Details selected.
- Every panel stays mounted, so the forms in hidden tabs keep working.
- Data loading, server actions, authorization and workspace scoping are unchanged.

## Capabilities

### Modified Capabilities

- `customer`: the detail page is organised in tabs.

## Impact

- `packages/nextjs/customer`: `CustomerDetail` renders the header and the Details tab, and takes `tabs` and `defaultTab` in place of `children`.
- `packages/nextjs/workspace`: new `customer-detail-tabs.tsx` builds the other tabs from the existing sections; `pages-customer-detail.tsx` passes them.
- No data, API or app changes; the six apps need no code change. Rollback is to deploy the previous version.
- Out of scope: new sections, changes to the edit page tabs.
