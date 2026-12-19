## Why

GitHub issue #59 (https://github.com/kyawzawwin88/invoice-builder/issues/59): on the `/select-app` page the header lists every app as links, and the app choices render as a plain list with the description outside each button. The page should look like a control center: no app links in the header, and six large tiles in a 3 column by 2 row grid, each tile holding the app name and its description.

## What Changes

- `AppShell` gains an option to render the header without the app navigation (brand only). The shared `SelectAppPage` uses it, so `/select-app` in all six apps shows no apps in the header. Other pages keep their current header.
- `AppSelection` renders the catalogue apps as a CSS grid of large tile buttons: 3 equal columns, 2 rows for the six apps. Each tile is one submit button containing the app name and its use-case description.
- Tile styling follows `DESIGN.md` tokens (colors, spacing, focus ring). On narrow screens the grid collapses to fewer columns so tiles stay readable.
- Choosing a tile still submits `appId` to `selectApp` with no behaviour change.
- No change to the authenticated header dropdown, the catalogue data, or the dashboard.

## Impact

- Capability: `app-shell` (ADDED requirement). Affected code: `packages/nextjs/app-shell` (`app-shell.tsx`, `app-picker.tsx`, `styles.css`, tests) and `packages/nextjs/auth/src/pages.tsx`.
- Reuses `add-app-selection` and `add-app-navigation`.
