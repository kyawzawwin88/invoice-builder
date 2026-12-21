## Why

The Payment behaviour tab mixed a sentence, buttons, a raw token field and a consent box in one column. It offered every action whatever the state, so a user could not see at a glance whether a customer pays on time or is charged automatically.

## What Changes

- One card for payment behaviour: four figures, or the progress towards the three paid invoices they need.
- One card for autopay: On or Off, whether a payment method is saved, and only the actions that state allows.
- The setup form with its consent box opens in a drawer.
- Autopay can be turned on again with the saved payment method and its recorded consent. Turning it on or off asks first.

## Impact

- `packages/nextjs/invoice`, `packages/nextjs/payments`, `packages/nextjs/workspace`, `apps/freelancers`.
- No stored data changes. No payment provider is added.
