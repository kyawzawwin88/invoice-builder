## Why

Issue #273 (https://github.com/kyawzawwin88/invoice-builder/issues/273): the Bearer scan reports 11 findings of medium severity or higher, so the Bearer job in the security workflow fails. Reproduced on `dev` at `4a0319a` with Bearer 2.1.3: 3 critical (hardcoded secrets in a test helper), 2 high (`dangerouslySetInnerHTML` for the theme script), and 6 medium (3 dynamic regular expressions, 3 observable timing).

## What Changes

- The customer sync test helper no longer contains literal client secrets.
- The app shell and the centered shell keep their theme script markup. The unsafe HTML sink finding is a false positive, because the script is a constant, so each of the two sites has a documented inline suppression. Removing the sink in code would change the payload of every page.
- The three copies of the impeccable skill's ignore matcher no longer trigger the dynamic regular expression rule, and stay identical.
- The three flagged comparisons in the client portal, customer sync, and payments packages no longer trigger the timing rule. None of them compares a stored secret with user input, so their behaviour does not change.

## Capabilities

### New Capabilities

- `security-scanning`: the Bearer scan passes on the source code without weakening the scan.

### Modified Capabilities

None.

## Impact

- `packages/nextjs/customer`, `packages/nextjs/app-shell`, `packages/nextjs/client-portal`, `packages/nextjs/payments`.
- `.agents`, `.claude`, and `.cursor` copies of `skills/impeccable/scripts/live-browser-ignores.js`.
- No user-visible behaviour, network payload, or stored data changes.
- The security workflow file is on `main` but not yet on `dev`. This change does not add or edit it.
