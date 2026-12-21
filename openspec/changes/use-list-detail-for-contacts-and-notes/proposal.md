## Why
The Contacts and Notes tabs stack every item, its edit form, its Remove button and an add form in one column. It is hard to scan, and a saved contact or note does not appear until the page is reloaded.

## What Changes
- Contacts and Notes show a list on the left and one form on the right. Below 768 px the form goes under the list.
- Choosing an item fills the form and highlights the item. **New contact** and **New note** return to a blank form. Remove sits under the form of the chosen item.
- The chosen item is kept in the URL, so refresh and Back keep it. Choosing another item asks before it discards unsaved changes.
- The list refreshes after a save, and an added contact leaves the recipient choice at its usual default.
- `ListDetail` is a new shared component in `@invoice-builder/nextjs-app-shell`.
- Data, validation, permissions and server actions do not change.

## Impact
- Affected specs: customer
- Affected code: `packages/nextjs/app-shell` (list and form layout, tabs), `packages/nextjs/customer` (contacts, notes), `packages/nextjs/workspace` (default tab). All six apps pick it up, and the edit customer page shares the Notes tab.
