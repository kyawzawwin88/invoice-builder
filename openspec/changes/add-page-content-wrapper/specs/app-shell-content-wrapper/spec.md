## ADDED Requirements

### Requirement: Content wrapper on every page
The shared app shell SHALL render one content wrapper element inside the main content area that contains all page content, including the breadcrumbs when shown, on every page that uses the shell, including form pages.

#### Scenario: List page
- **WHEN** a list page renders in the app shell
- **THEN** its content sits inside the content wrapper

#### Scenario: Form page
- **WHEN** a create or edit form page renders in the app shell
- **THEN** the form sits inside the content wrapper

### Requirement: Wrapper size
The content wrapper SHALL fill the full width and the full available height of the main content area, including when the page content is shorter than the viewport.

#### Scenario: Short page
- **WHEN** a page's content is shorter than the main content area
- **THEN** the wrapper still extends to the full height of the main content area

### Requirement: Wrapper surface
The content wrapper SHALL use the same background color as the `.ib-list-table` container in both light and dark themes, and SHALL NOT apply a `backdrop-filter`.

#### Scenario: Light and dark themes
- **WHEN** the theme resolves to light or dark
- **THEN** the wrapper background equals the `.ib-list-table` background color for that theme

#### Scenario: No backdrop
- **WHEN** the wrapper renders
- **THEN** its computed `backdrop-filter` is `none`
