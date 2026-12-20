## ADDED Requirements

### Requirement: No dense backdrop blur
The application SHALL NOT declare `backdrop-filter: blur(var(--ib-blur-dense)) saturate(1.4)` on any surface, and SHALL NOT define `--ib-blur-dense`. Glass optics that `GlassSurface` provides SHALL stay.

#### Scenario: Shared stylesheet
- **WHEN** the shared stylesheet is read
- **THEN** it contains no `blur(var(--ib-blur-dense))` declaration

### Requirement: Input focus without outline
An input, select or textarea SHALL NOT draw a custom `outline` when it has focus. A glass field SHALL show focus as an `--lq-accent` rim on the field surface, so focus stays visible. Buttons and links SHALL keep their focus rings.

#### Scenario: Focusing a glass input
- **WHEN** the control inside a glass field receives focus
- **THEN** the field shows an `--lq-accent` border and ring, and the control draws no outline

### Requirement: Breadcrumb in a glass toolbar
The breadcrumb trail SHALL render inside the shared liquid glass toolbar (`GlassToolbar`). It SHALL stay a `nav` named "Breadcrumb" with an ordered list, and the current page SHALL carry `aria-current="page"`.

#### Scenario: Breadcrumb markup
- **WHEN** an authenticated page renders the breadcrumb
- **THEN** the labelled `nav` sits inside a `.ib-glass-toolbar` glass surface

### Requirement: Liquid glass buttons
Every button in the apps and shared packages SHALL render through the shared `GlassButton`, keeping its native type, disabled state and accessible name. Shared glass primitives that wrap a native button by design (`GlassTabs`, the app selection tile) are exempt.

#### Scenario: Form submit button
- **WHEN** a form renders its submit action
- **THEN** it is a `GlassButton` whose inner control is a native `button` of the same type
