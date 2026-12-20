## Why

Issue #148 (https://github.com/kyawzawwin88/invoice-builder/issues/148) asks for four UI refinements: drop the dense backdrop blur from the application, remove the custom outline when an input has focus, show the breadcrumb in a liquid glass toolbar, and use the liquid glass button for every button in the apps.

## What Changes

- Remove every `backdrop-filter` and `-webkit-backdrop-filter` declaration of `blur(var(--ib-blur-dense)) saturate(1.4)` from the shared stylesheet, and remove the unused `--ib-blur-dense` token. The glass optics of `GlassSurface` stay.
- Remove the custom `outline` on input, select and textarea focus. A glass field shows focus as an accent rim (`border-color` and `box-shadow` in `--lq-accent`) through `:focus-within`, so focus stays visible (WCAG 2.4.7). Buttons and links keep their focus rings.
- Add the shared `GlassToolbar` (a clear `GlassSurface`) and render `Breadcrumbs` inside it. The `nav` landmark, ordered list and `aria-current="page"` stay.
- Replace every raw `<button>` in the apps and shared packages with `GlassButton`. Packages that render a button now depend on `@invoice-builder/nextjs-app-shell`. `GlassTabs` (tab role) and the app selection tile keep their native button by design.
- Update `DESIGN.md`.

## Capabilities

### New Capabilities

- `glass-ui-polish`: no dense backdrop blur, glass input focus, breadcrumb toolbar and glass buttons.

## Impact

- `packages/nextjs/app-shell/src` (styles, `GlassToolbar`, `Breadcrumbs`, style tests), the form and view components of `auth`, `payments`, `workspace`, `statement`, `customer-records`, `customer`, `client-portal` and the freelancers app, their `package.json` and vitest setup, and `DESIGN.md`.
