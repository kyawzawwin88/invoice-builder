## ADDED Requirements

### Requirement: Clear and dense glass materials
The shared app shell SHALL offer two glass materials through `GlassSurface`. Clear glass SHALL use `material="auto"` with about 3 px blur and refract the backdrop; it SHALL be used for the left nav, the selected nav item, the theme toggle, menus and the separator. Dense glass SHALL be a nearly solid frosted panel with a 22 px radius and 30 px blur and no refraction; it SHALL be used for tables, forms, list tables and metric cards.

#### Scenario: Nav uses clear glass
- **WHEN** the app shell renders the left nav
- **THEN** it renders a clear glass surface with a 32 px radius

#### Scenario: Content uses dense glass
- **WHEN** a table, form or metric card renders
- **THEN** it has the `--ib-panel` fill, a 22 px radius and a 30 px backdrop blur

### Requirement: Floating nav
On wide screens the left nav SHALL float 16 px from the top, bottom and left window edges. Below 768 px it SHALL stack above main with the same 16 px inset and SHALL NOT cause sideways scrolling.

#### Scenario: Narrow screen
- **WHEN** the viewport is 390 px wide
- **THEN** the nav is a static block inset 16 px and the page does not scroll sideways

### Requirement: Primary buttons
Primary buttons SHALL be accent-coloured pills with a light top edge, with one primary action per step.

#### Scenario: Primary button shape
- **WHEN** a primary button renders
- **THEN** it has a fully rounded shape, the `--ib-primary` fill and the `--ib-primary-edge` shadow

### Requirement: Shared theme tokens and contrast
The theme tokens SHALL be defined once in the shared app-shell stylesheet and apps SHALL NOT redefine them. Text SHALL keep at least 4.5:1 contrast, and control borders and focus rings at least 3:1, on glass in both themes.

#### Scenario: Contrast pairs
- **WHEN** the token pairs are evaluated over the fallback canvas
- **THEN** text, muted text and the accent button meet 4.5:1 and the control border and accent meet 3:1

### Requirement: Fallbacks
Where `backdrop-filter` is unsupported the glass tints SHALL be denser. With `prefers-reduced-transparency: reduce` surfaces SHALL be solid. With `prefers-reduced-motion: reduce` animations and transitions SHALL stop.

#### Scenario: Reduced transparency
- **WHEN** the user prefers reduced transparency
- **THEN** clear and dense surfaces use solid colours and the background image is dropped
