## ADDED Requirements

### Requirement: Navigation is a column of the page body
The app shell SHALL render the navigation as a left column of the page body, beside `main`, and not as a band under a top header.

#### Scenario: Nav beside main
- **WHEN** any page is rendered by the app shell
- **THEN** the nav column and `main` are siblings in the body layout, and `main` is not inside the nav

### Requirement: Header navigation lives in the nav top section
The app shell SHALL NOT render a top header bar. The brand and the app navigation (app switcher, app links, or none when hidden) SHALL render in a top section of the left nav, above the Workspace items when present. Every control that was in the header SHALL stay reachable.

#### Scenario: No header element
- **WHEN** any page is rendered by the app shell
- **THEN** no `<header>` or banner landmark exists

#### Scenario: Header controls in the nav
- **WHEN** a signed-in user opens a page with the app switcher
- **THEN** the brand and the app switcher render in the nav top section, followed by Customer, Invoice, and Logout

### Requirement: Fixed full-height navigation
The left nav SHALL stay in place while `main` scrolls: it SHALL be sticky at the top of the viewport and `100vh` (`100dvh` where supported) tall, and SHALL scroll on its own when its content is taller.

#### Scenario: Scrolling main
- **WHEN** `main` content is taller than the viewport and the user scrolls
- **THEN** the nav stays visible at full viewport height and `main` is never rendered under it

#### Scenario: Small screen
- **WHEN** the viewport is narrower than 768px
- **THEN** the nav is a static, full-width, auto-height block stacked above `main`, and every nav item remains reachable by keyboard

### Requirement: Main fills the remaining space
`main` SHALL fill the width beside the nav and at least the full viewport height. The shell SHALL NOT set a maximum width on `main`.

#### Scenario: Wide screen
- **WHEN** a page is opened at 768px or wider
- **THEN** `main` width equals the viewport minus the 240px nav and has a minimum height of the viewport

### Requirement: Visible nav boundary
A visible 1px edge using the `--ib-control-border` token SHALL separate the nav from `main`, with at least 3:1 contrast against the canvas per DESIGN.md.

#### Scenario: Edge between nav and main
- **WHEN** the shell is rendered at 768px or wider
- **THEN** the nav has a right border using `--ib-control-border`
- **AND** below 768px the nav has a bottom border using the same token
