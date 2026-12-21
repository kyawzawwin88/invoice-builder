## Why
Sign-in is one small centered card, but registration still shows the app list, the theme toggle and a full-width panel. The two pages link to each other and should look the same.

## What Changes
- `/register` in every app shows only the registration panel, as tall as its form and centered in the viewport, like `/login`.
- The registration form, its validation and its server action do not change.

## Impact
- Affected specs: identity-access. This replaces the part of `center-login-panel` that kept the navigation on `/register`.
- Affected code: `packages/nextjs/auth` (pages). The app links and the theme toggle leave the registration page; the saved theme, or the system theme, still applies.
