## Why
The blue focus glow on form fields and the blue button on sign-in and registration stand out from the black text and links. White text on that blue is also only 3.52:1, below the 4.5:1 that WCAG AA asks for.

## What Changes
- Inputs, selects and textareas, including the search box, get a grey focus ring.
- The Sign in and Register buttons are Graphite grey.
- Every other button, the current menu item and the tabs stay on the library's default blue.

## Impact
- Affected specs: identity-access
- Affected code: `packages/nextjs/app-shell` (two tokens, field focus ring, `neutral` button variant), `packages/nextjs/auth` (form button). All six apps pick it up.
- These are exceptions to the default liqui theme, listed in DESIGN.md. The colours come from the library's own Graphite preset.
