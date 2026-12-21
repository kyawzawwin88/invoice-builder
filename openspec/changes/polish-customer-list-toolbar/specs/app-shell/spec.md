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

### Requirement: Toast renders outside its owner
The `Toast` SHALL render in a portal on `document.body`, so it is never nested in an ancestor glass surface or `role="toolbar"`.

#### Scenario: Toast owned by a toolbar item
- **WHEN** a Toast is rendered by a component inside an `ActionToolbar`
- **THEN** its status or alert region and Dismiss button are outside the toolbar

### Requirement: Toolbar button loading state
`ToolbarButton` SHALL accept `loading`. While true it SHALL be disabled and `aria-busy`, and show a spinner that is hidden from assistive technology and does not spin under reduced motion.

#### Scenario: Loading button
- **WHEN** a `ToolbarButton` has `loading`
- **THEN** it is disabled, `aria-busy`, keeps its accessible name, and contains an `aria-hidden` spinner
