## 1. Shared customer package

- [x] 1.1 `sync-crypto.ts`: AES-256-GCM token encryption
- [x] 1.2 `sync-mapping.ts`: syncable fields, default mappings, record to field values
- [x] 1.3 `sync-providers.ts`: adapter interface, Zod-validated Xero, QuickBooks, HubSpot adapters, fake adapter
- [x] 1.4 `sync-store.ts`: connections, links, runs, OAuth states, lease lock, unique indexes
- [x] 1.5 `sync-service.ts`: connect, callback, disconnect, mapping, sync with conflict rule, retry
- [x] 1.6 `sync-actions.ts` and `sync-view.tsx`: server actions and the sync page body
- [x] 1.7 Runtime exposes `getSyncService`; package exports

## 2. Workspace and apps

- [x] 2.1 `CustomerSyncPage` and callback route in the workspace package; link on the customers page
- [x] 2.2 Per app: `/customers/sync` page, callback route, action wrappers (six apps)

## 3. Checks

- [x] 3.1 Lint, typecheck, 100% unit coverage, ArchUnitTS
