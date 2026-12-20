## Why

The customer list flags late payers but gives no way to see only them, so an owner chasing payment has to scan every row. A tag filter can be active with nothing on screen saying so. Links use the browser's default blue, badges touch the customer name, and amounts are left-aligned with ambiguous currency symbols, against DESIGN.md.

## What Changes

- Add a **Late payers** filter with a count (`late=1` in the URL). The CSV export follows it.
- Show what is filtered and a **Clear filters** link. A search keeps the active tag and late payer filter.
- Link each billing email with `mailto:`.
- Fill **New customer** as the one primary action (`ToolbarLink primary`); Search becomes an unfilled glass button, and the search field becomes `GlassInput`.
- Right-align amounts with currency codes, space out badges and tags, and colour links with `--lq-accent`.

## Impact

- `packages/nextjs/app-shell`, `packages/nextjs/customer`, `packages/nextjs/workspace`, `DESIGN.md`. All six apps share this list.
- Outstanding still reads 0 for every customer, because invoices carry no amounts yet.
