## ADDED Requirements

### Requirement: Shared Toast
`@invoice-builder/nextjs-app-shell` SHALL export a `Toast` built on `GlassSurface` and styled with `--lq-*` tokens only. It SHALL support a success tone with `role="status"` and an error tone with `role="alert"`, SHALL dismiss itself after a duration (6 seconds by default) and when its Dismiss button is used, and SHALL not animate when the user prefers reduced motion.

#### Scenario: Success tone
- **WHEN** a Toast renders with the success tone
- **THEN** its message is in a `status` region

#### Scenario: Error tone
- **WHEN** a Toast renders with the error tone
- **THEN** its message is in an `alert` region

#### Scenario: Dismiss
- **WHEN** the user selects Dismiss or the duration passes
- **THEN** the Toast calls `onDismiss` once
