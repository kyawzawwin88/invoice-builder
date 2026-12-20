## ADDED Requirements

### Requirement: Liquid glass design tokens
The shared stylesheet SHALL define the `--lq-text`, `--lq-text-dim`, `--lq-tint`, `--lq-tint-deep`, `--lq-rim-hi`, `--lq-rim-lo`, `--lq-shadow`, `--lq-highlight`, and `--lq-accent` custom properties with the exact values from issue #71, for `:root` and for `[data-theme='dark'], .dark`. DESIGN.md SHALL list these tokens as the colour system.

#### Scenario: Default theme tokens
- **WHEN** any of the six apps renders without a dark theme marker
- **THEN** the computed `--lq-accent` is `#b07d18` and `--lq-tint` is `rgba(38, 38, 44, 0.55)`

#### Scenario: Dark theme tokens
- **WHEN** the document root has `data-theme='dark'` or the `dark` class
- **THEN** the computed `--lq-accent` is `#e5c07b` and `--lq-tint` is `rgba(16, 16, 20, 0.7)`

### Requirement: Liquid glass shared UI
The shared app shell and shared UI components SHALL render with liqui-design glass surfaces that use the `--lq-*` tokens, supplied from shared packages only.

#### Scenario: App shell uses glass
- **WHEN** an authenticated page opens in any of the six apps
- **THEN** the header, side nav, and main content surface use the glass treatment and the `--lq-*` tokens

#### Scenario: Shared dependency boundary
- **WHEN** the architecture checks run
- **THEN** `@liqui-design/glass` is imported only from shared packages and no app imports another app

### Requirement: Liquid glass stays accessible
Glass surfaces SHALL keep WCAG AA text contrast, a visible keyboard focus indicator, and visible labels on statuses.

#### Scenario: Keyboard focus
- **WHEN** a user tabs through a page in any app
- **THEN** every focused control shows a visible focus ring that uses `--lq-accent`
