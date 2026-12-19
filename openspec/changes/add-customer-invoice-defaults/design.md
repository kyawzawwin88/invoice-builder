## Context
The invoice editor already copies `currency`, `paymentTerms` and `billingAddress` from the picked customer into editable state, and the invoice stores its own copy. The customer domain exposes these through `CustomerOption`, which the workspace page passes to the editor.

## Decisions
- Reuse the existing pattern instead of adding a defaults service: extend `CustomerOption`, `FIELD_NAMES`, validators and forms in place.
- Store structured values: tax rate as `number | null`, language and reminder schedule as validated codes or `null`.
- Form text uses `""` for "not set"; documents use `null`. Documents saved before this change lack the keys, so reads use `?? ""`.
- Snapshot at pick time in the client editor (existing behaviour); the server validates whatever the form submits, so an override is an ordinary field edit.
- Domains stay independent: the lists are duplicated in `customer` and `invoice` validation, matching how `CURRENCIES` is handled today.

## Risks
- Duplicated lists can drift. Accepted to keep the domain boundary; both are covered by tests.
