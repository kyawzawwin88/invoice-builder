## Why
On the customer page each tag is a link with a separate red Remove button under it. The buttons take more room than the tags, and a wrong click removes a tag with no way back.

## What Changes
- Each tag is a button that opens the default liqui Menu with **Filter customers** and **Remove**.
- Removing a tag shows a message with **Undo**. An added tag appears without reloading the page.
- `GlassMenu` is a new shared component in `@invoice-builder/nextjs-app-shell`, and `Toast` takes one optional action.
- The tag data, validation, permissions, server actions and the customer list's tag filter do not change.

## Impact
- Affected specs: customer
- Affected code: `packages/nextjs/app-shell` (menu, toast), `packages/nextjs/customer` (tags). All six apps pick it up. The edit customer page shares the Tags section; removing a tag there still returns to the customer page, without the Undo message.
