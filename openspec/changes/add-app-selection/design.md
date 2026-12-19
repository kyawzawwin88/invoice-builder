## Decisions

- Selection is stored per user in the shared `users` collection, so every app sees it (all apps share one store and session cookie).
- Only the dashboard enforces the "selection first" gate; other routes keep requiring only a valid session.
- After sign-in the user lands on the current app's `/dashboard` as before. A selection that names another app does not redirect; the header dropdown marks the current app.
- The dropdown is a native `<details>` with a form of submit buttons: keyboard accessible and works without client JS. Login and register pages keep the link navigation because no session exists there.
- The destination app applies its own authorization: `requireSession` on `/dashboard`. If it fails the user goes to `/login`; an unusable stored value shows the selection page.
