## Why

GitHub issue #115 (https://github.com/kyawzawwin88/invoice-builder/issues/115): the app selection in the left navigation should use a liquid glass select component. Today the switcher is a Base UI Combobox with a plain text input; only its popup is glass, so the control does not match the liquid glass nav buttons and theme toggle.

## What Changes

- `AppSwitcher` in `packages/nextjs/app-shell/src/app-switcher.tsx` becomes a liquid glass Select: a Base UI `Select` (`@base-ui/react`, already a dependency of the app-shell package) whose trigger is rendered on a `LiquiGlass` surface (reusing `GlassButton`/`GlassSurface` styling where it fits) and whose popup stays inside the shared `GlassSurface`. `@liqui-design/glass` exports no Select, so Base UI remains the base. One implementation serves all six apps.
- The trigger shows the current app name (placeholder "Choose app" when no app is selected) and is named "Switch app". The popup lists every `APP_LIST` entry and marks the current app as selected.
- The free-text filter is removed: a select chooses from the six fixed apps, and Base UI Select keeps keyboard typeahead.
- Choosing a different app calls the existing server action with `appId` in a `FormData`, the same contract as before, so the destination app's authorization still applies. Choosing the current app does nothing.
- The full-page `AppSelection` tile grid is unchanged.
- `DESIGN.md` rule for nav app selection changes from "glass Combobox" to "glass Select".

## Impact

- Capability: `app-shell` (ADDED requirements). This change supersedes the "Left-nav app switcher is a glass Combobox" and "Combobox is accessible" requirements of `add-app-switcher-combobox`, which were removed from that change so archiving yields one canonical requirement. Affected code: `packages/nextjs/app-shell` (`app-switcher.tsx`, `styles.css`, tests), `DESIGN.md`.
- No new dependency. No app code changes.
