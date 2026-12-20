## ADDED Requirements

### Requirement: Theme modes
The shared app shell SHALL support the theme preferences System, Light, and Dark. The default preference SHALL be System, which follows `prefers-color-scheme`. The resolved theme SHALL be exposed as `data-theme='light'|'dark'` on the document root, with the `dark` class added for the dark theme.

#### Scenario: System preference without a stored choice
- **WHEN** no theme choice is stored and the system prefers dark (or light)
- **THEN** the document root has `data-theme='dark'` and the `dark` class (or `data-theme='light'` and no `dark` class)

#### Scenario: Explicit choice overrides the system
- **WHEN** the user chooses Light or Dark
- **THEN** that theme applies regardless of the system preference

#### Scenario: Choosing System again
- **WHEN** the user chooses System
- **THEN** the theme follows the system preference, including later changes to it

### Requirement: Theme choice persists without a flash
The shared app shell SHALL persist the theme choice in the `ib-theme` cookie and apply the resolved theme with a script that runs before the first paint, in every app.

#### Scenario: Reload
- **WHEN** the user chooses Dark and reloads or switches to another app on the same host
- **THEN** the page renders in the dark theme with no flash of the light theme

#### Scenario: Invalid stored value
- **WHEN** the stored value is not `system`, `light`, or `dark`
- **THEN** it is ignored and the preference is System

### Requirement: Accessible theme control
The shared left nav SHALL offer a System / Light / Dark control below the app switcher, as a labelled radio group that is keyboard operable and shows the selected option and a visible focus ring.

#### Scenario: Choose a theme
- **WHEN** the user selects Dark in the group
- **THEN** the choice is stored and the dark theme applies at once

### Requirement: Light and dark glass palettes
The shared stylesheet SHALL define the `--lq-*` tokens with a light palette on `:root` and a dark palette on `[data-theme='dark'], .dark`. Text, control boundaries, links, and focus rings SHALL keep WCAG AA contrast in both themes.

#### Scenario: Light tokens
- **WHEN** the document root has no dark marker
- **THEN** `--lq-text` is dark over a light glass `--lq-tint`

#### Scenario: Dark tokens
- **WHEN** the document root has `data-theme='dark'` or the `dark` class
- **THEN** `--lq-text` is light over a dark glass `--lq-tint`

### Requirement: Neutral main background
The page and main content background SHALL be one neutral, non-colorful color per theme, with no gradient backdrop, and glass surfaces SHALL stay readable over it.

#### Scenario: Neutral canvas
- **WHEN** any page renders in either theme
- **THEN** the body background is a single neutral gray with equal-ish red, green, and blue channels and no gradient
