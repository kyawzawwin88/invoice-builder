## Why

GitHub issue #94 (https://github.com/kyawzawwin88/invoice-builder/issues/94): the app switcher in the left navigation is a plain disclosure list. It should be a liquid glass Combobox, so a user can type to find an app among the six.

## What Changes

- `AppSwitcher` becomes a client component in `packages/nextjs/app-shell` (`app-switcher.tsx`): a Base UI `Combobox` (`@base-ui/react`) whose popup is composed inside the shared `GlassSurface`. liqui-design `@liqui-design/glass` 0.8.0 exports no Combobox, so Base UI, the library liqui-design builds on, is the base. One implementation serves all six apps.
- The input shows the current app. The listbox lists every `APP_LIST` entry and filters by app name. No match shows "No matching apps".
- Choosing a different app calls the existing server action with `appId` in a `FormData`, the same contract as before, so the destination app's authorization still applies.
- The full-page `AppSelection` tile grid is unchanged.
- `DESIGN.md` gains one rule: app selection in the nav uses the shared glass Combobox.

## Impact

- Capability: `app-shell` (ADDED requirement). The Combobox requirements originally added here are superseded by `use-glass-select-for-app-switcher` and removed from this change; only the unchanged tile grid requirement remains. Affected code: `packages/nextjs/app-shell` (`app-switcher.tsx`, `app-picker.tsx`, `app-shell.tsx`, `index.ts`, `styles.css`, `package.json`, tests), `DESIGN.md`.
- New dependency: `@base-ui/react` in the app-shell package only (shared Next.js foundation).
- Reuses `add-app-selection`, `add-app-navigation`, `revamp-liquid-glass-ui`. Nav background colors are not changed (issue #92).
