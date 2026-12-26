## 1. Shared packages

- [x] 1.1 A wide centered panel in `@invoice-builder/nextjs-app-shell`, with the narrow sign-in panel unchanged
- [x] 1.2 `PortalPage` renders in the wide panel with a header row, statement figures and a bounded invoice table
- [x] 1.3 `PortalLinkInvalid` renders in the narrow centered panel
- [x] 1.4 No reference to the undefined `ib-portal` class remains

## 2. Checks

- [x] 2.1 lint, typecheck, test (100% coverage), arch pass
- [x] 2.2 `openspec validate fix-client-portal-ui --strict` passes
- [x] 2.3 The portal and invalid-link pages are viewed at desktop and phone widths, in light and dark mode
