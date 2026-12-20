## ADDED Requirements

### Requirement: Liquid glass Drawer structure
The app shell SHALL provide a `GlassDrawer` component built on `GlassSurface`. While open it SHALL render a dialog with `role="dialog"`, `aria-modal="true"` and `aria-labelledby` pointing to a visible title, and a visible close button. The Drawer SHALL slide in from the inline-end edge over a scrim, and SHALL render nothing while closed.

#### Scenario: Open drawer is a named modal dialog
- **WHEN** the Drawer is open with a title
- **THEN** a modal dialog named by that visible title and a close button are present

### Requirement: Liquid glass Drawer focus and keyboard
When the Drawer opens, focus SHALL move into it and Tab and Shift+Tab SHALL stay inside it. Escape, the close button and a click on the scrim SHALL close it. When it closes, focus SHALL return to the element that had focus when it opened.

#### Scenario: Escape closes and restores focus
- **WHEN** the Drawer is open and the user presses Escape
- **THEN** the Drawer closes and the element that opened it has focus

### Requirement: Liquid glass Drawer style
Colours SHALL come from `--lq-*` and `--ib-*` tokens, so light and dark themes both apply. The slide animation SHALL run only when `prefers-reduced-motion` is not `reduce`.

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** the Drawer appears without a sliding animation
