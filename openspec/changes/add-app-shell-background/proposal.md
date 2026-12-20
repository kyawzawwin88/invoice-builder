## Why

Issue #118 (https://github.com/kyawzawwin88/invoice-builder/issues/118) asks for the app shell to show the background images that ship in `packages/nextjs/app-shell/src/assets` (`bg-light.jpg`, `bg-dark.jpg`) and for the liquid glass components to be semi-transparent, like glassmorphism, so the image shows through.

## What Changes

- Make `body` transparent. Paint the theme image on `<html>`, fixed and covering the viewport, over the neutral canvas color as the loading fallback. Dark mode (`data-theme='dark'` or `.dark`) swaps to `bg-dark.jpg`.
- Drop the opaque white left nav in light mode. The nav, like every other glass surface, uses the translucent `--ib-surface` fill with a backdrop blur. This supersedes `make-left-nav-white-in-light-mode`.
- Raise the dark `--ib-surface` to `rgba(16, 16, 20, 0.78)` so text keeps AA contrast over bright parts of the dark image. Give the search field a translucent surface fill.
- Under `prefers-reduced-transparency: reduce`, remove the image and make surfaces opaque.
- Update `DESIGN.md`.

## Capabilities

### New Capabilities

- `app-shell-background`: the page backdrop image per theme and the translucent glass surfaces over it.

## Impact

- `packages/nextjs/app-shell/src/styles.css` partials and `styles.test.ts`; `DESIGN.md`. The image is referenced by a relative CSS `url()`, so Next bundles it for every consuming app. No app-specific overrides.
