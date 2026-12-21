## Why
Tags open a menu when clicked, but contacts and notes go straight to the form and keep Remove at the bottom of it. The three lists sit side by side on the customer page and should work the same way.

## What Changes
- Clicking a contact or note opens the default liqui Menu with **Edit** and **Remove**. Edit does what a click did before.
- Removing shows a message with **Undo**, as for tags. The red Remove button under the form goes away.
- Removing an item while one is selected keeps the tab open. Before, the page went back to Details.
- Undo adds the item again through the existing save action. A contact returns with the same details at the end of the list; a note returns with a new date.
- The data, validation, permissions and server actions do not change. The customer still needs one To contact while it has contacts.

## Impact
- Affected specs: customer
- Affected code: `packages/nextjs/app-shell` (`RemovableItemMenu`, `RemovedToast`, `ListDetail`), `packages/nextjs/customer` (contacts, notes, tags). All six apps pick it up.
