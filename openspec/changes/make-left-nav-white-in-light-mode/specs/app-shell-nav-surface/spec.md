## ADDED Requirements

### Requirement: Left nav is solid white in light theme
In the light theme, whether chosen explicitly or resolved from System when the OS prefers light, the shared app shell SHALL render the whole left nav column with an opaque `#ffffff` background supplied by the `--ib-nav-surface` token. The surface SHALL cover the full column height and the stacked nav below 768 px, with no tint, blur or canvas showing through. The 1 px `--lq-rim-hi` edge between nav and main SHALL remain.

#### Scenario: Light theme nav surface
- **WHEN** the theme resolves to light
- **THEN** `--ib-nav-surface` is `#ffffff` and the nav, its glass wrapper and its inner content use it as their background

#### Scenario: Stacked nav
- **WHEN** the viewport is narrower than 768 px
- **THEN** the nav block above main is white with its bottom border visible

### Requirement: Dark theme nav surface is unchanged
In the dark theme, including System resolved to dark, `--ib-nav-surface` SHALL equal the existing `--ib-surface` glass fill.

#### Scenario: Dark theme nav surface
- **WHEN** the theme resolves to dark
- **THEN** the nav looks as it did before this change

### Requirement: Nav stays accessible on white
Nav text SHALL keep at least 4.5:1 contrast on the white surface, and control boundaries, focus rings and the nav edge at least 3:1.

#### Scenario: Contrast on white
- **WHEN** the light nav renders its text, selected item, Theme radio group and app switcher
- **THEN** each meets the WCAG 2.2 AA ratios above
