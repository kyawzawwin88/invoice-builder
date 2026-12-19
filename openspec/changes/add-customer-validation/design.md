## Context

Customer code is shared in `packages/nextjs/customer` and consumed by all six apps. Required-field and email validation, and field-level error rendering, already exist there. The missing piece is the duplicate warning.

## Goals / Non-Goals

**Goals:** server-side validation as the source of truth; accessible field errors; a non-blocking duplicate warning scoped to the owner and app.

**Non-Goals:** workspace scoping (issue #12), tax ID validation (#23), contacts (#14), fuzzy matching, a unique index, import/export.

## Decisions

1. **A1. Scope is the owner.** Workspaces do not exist yet, so "same workspace and app" means the same `ownerId` in the same app's customer store. When #12 lands, the duplicate lookup switches to the workspace key in one place (`service.ts`).
2. **A2. Match rule.** Case-insensitive exact match of the trimmed name, or of the trimmed billing email. On edit the customer being edited is excluded. Archived customers are included and the warning says "(archived)". An active match is reported before an archived one.
3. **A3. Warning, not block.** The service returns `{ ok: false, warnings }` and saves nothing. The form shows each warning beside its field plus a "Save anyway" submit button (`confirmDuplicate=1`), which calls the service with `confirmed = true`. Validation errors always block and are checked first.
4. **A4. Shared code.** The lookup lives in `packages/nextjs/customer/src/duplicates.ts` and is used by the service. No per-app code changes.
5. **Reuse `listOwned`.** The duplicate check reads the owner's customers with the existing `store.listOwned` and filters in memory. The smallest design; per-owner customer counts are small. A dedicated indexed query can replace it if lists grow.
6. **Accessibility.** Errors keep `role="alert"`, `aria-invalid`, and `aria-describedby="<field>-error"`. Warnings use `role="status"` (polite) with id `<field>-warning`, listed in `aria-describedby`; they do not set `aria-invalid` because the value is acceptable. Warnings use the Warning colors from `DESIGN.md` with text labels.
7. **Race.** Two concurrent creates can both pass the check; acceptable because a duplicate is a warning, not an invariant.

## Risks / Trade-offs

- A caller of the service that omits `confirmed` gets a warning instead of a save. Existing callers are the shared actions only, which pass the flag.
- The check runs on every update, so a customer that already duplicates another is warned again on each save and must confirm.
