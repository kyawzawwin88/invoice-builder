## 1. Shared packages

- [x] 1.1 `isAppId` in the app-shell catalog; `AppSwitcher` and `AppSelection` components; `AppShell` renders the switcher when given `selectApp`
- [x] 1.2 Auth store, service, `selectApp`, `requireSelectedApp`, `SelectAppPage`
- [x] 1.3 Workspace pages gate the dashboard and pass `selectApp` to the shell

## 2. Apps

- [x] 2.1 `/select-app` route in the six apps

## 3. Checks

- [x] 3.1 lint, typecheck, test (100% coverage), arch, build pass
- [x] 3.2 `openspec validate add-app-selection --strict` passes
