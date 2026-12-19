## Why

Issue #17: users need to keep private context on a customer (agreed terms, who to chase) and to group customers, then find a group again. The customer record has neither notes nor tags.

## What Changes

- A customer holds free-text notes. A user adds, edits and removes them on the customer page. A note is 1 to 2000 characters after trimming, and carries `createdAt` and `updatedAt`.
- A customer holds tags. A user adds and removes them on the customer page. A tag is 1 to 40 characters after trimming. Tags are unique per customer ignoring case, and the first spelling is kept. Tags already used in the workspace are offered as suggestions.
- The customer list filters by one tag, ignoring case. The filter combines with search, sort and the archived toggle and is kept in the list URL.
- Notes and tags are internal. No invoice, invoice email, PDF input or other client-facing payload contains them; tests assert this for the customer payloads that invoices and emails read.

## Capabilities

### Modified Capabilities

- `customer`: notes, tags, and filtering the list by tag.

## Impact

- `packages/nextjs/customer`: `notes-tags.ts`, `note-form.tsx`, `tag-form.tsx`, `notes-view.tsx`, `tags-view.tsx`; service `getNotesAndTags`, `saveNote`, `removeNote`, `addTag`, `removeTag`; guarded store writes `setNotesOwned` and `setTagsOwned`; four actions; `tag` in the list query; tags on `CustomerSummary`.
- `packages/nextjs/workspace`: notes and tags sections on the customer page, tag suggestions and filter on the list page.
- Each of the six apps: four server action wrappers.
- Data: optional `notes` and `tags` arrays on the customer document in the owning app's database, read as empty when absent. No migration, same as contacts. Rollback is to deploy the previous version; the extra fields are ignored and nothing is lost.
- Out of scope: CRM features, CSV export (#19), plan limits (#18), custom fields (#25), tag renaming or colours, tag filters with more than one tag.
