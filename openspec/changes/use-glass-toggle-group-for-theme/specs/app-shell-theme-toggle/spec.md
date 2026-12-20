## ADDED Requirements

### Requirement: Theme choice is a liquid glass Toggle Group
The shared left nav SHALL render the System, Light and Dark theme choice as a liquid glass Toggle Group with exactly one item selected, reflecting the stored preference (System by default). It SHALL show no visible "Theme" label and SHALL expose the accessible name "Theme". Selecting an item SHALL write the same `ib-theme` cookie and apply the theme as before, and System SHALL keep following `prefers-color-scheme`.

#### Scenario: Items and selection
- **WHEN** the left nav renders
- **THEN** a radio group named "Theme" holds System, Light and Dark, System is selected by default, and no "Theme" text is visible

#### Scenario: Choosing a theme
- **WHEN** the user selects Dark
- **THEN** the `ib-theme` cookie is `dark`, the theme is applied, and Dark is selected

### Requirement: Glass separator above the toggle
The shared left nav SHALL render a decorative liquid glass separator between the heading and app selection block and the theme toggle, in all six apps.

#### Scenario: Separator placement
- **WHEN** the left nav renders, with or without app navigation
- **THEN** a glass separator hidden from assistive tech sits immediately before the toggle group

### Requirement: Toggle Group stays accessible
The toggle SHALL be keyboard operable, show a 3 px `--lq-accent` focus ring, and use `--lq-*` tokens only, in light and dark themes.

#### Scenario: Keyboard focus
- **WHEN** a toggle item receives keyboard focus
- **THEN** a 3 px `--lq-accent` ring is visible
