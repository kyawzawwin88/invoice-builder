## Why

Issue #143 (https://github.com/kyawzawwin88/invoice-builder/issues/143) asks for a content wrapper inside the main content area of every page, including forms. The wrapper uses the same background color as the `.ib-list-table` container but no backdrop filter, and fills the full width and height of the content area. The app shell is the place to add it, so every app gets it without app changes.

## What Changes

- The shared app shell wraps the rendered page content (breadcrumbs and children inside `<main id="main">`) in one content wrapper element.
- The wrapper fills the full width and full available height of the main content area.
- The wrapper's background matches the `.ib-list-table` background color in both themes, and it applies no `backdrop-filter`.
- Existing page layouts, list tables, and forms keep working inside the wrapper.
- Update `DESIGN.md` to describe the wrapper.

## Capabilities

### New Capabilities

- `app-shell-content-wrapper`: one full-size content wrapper around the page content in the shared app shell.

## Impact

- `packages/nextjs/app-shell` (`app-shell.tsx`, shell stylesheet partials, and their tests); `DESIGN.md`. No app-specific overrides.
