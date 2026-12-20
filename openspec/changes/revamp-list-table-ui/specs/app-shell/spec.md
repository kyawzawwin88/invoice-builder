## ADDED Requirements

### Requirement: Lists render as one bounded table container
The app shell package SHALL provide a shared list-table container that renders a list's title, actions, search or filter controls and data table together inside one bordered container with compact rows. Apps and feature packages SHALL use it instead of keeping their own copy.

#### Scenario: Customer list in one container
- **WHEN** the customer list is rendered
- **THEN** its title, action links, search form and table are all descendants of one container element with a visible border

#### Scenario: Empty list keeps the container
- **WHEN** the user has no customers
- **THEN** the title, actions and empty state still render inside the same container

#### Scenario: Container is accessible
- **WHEN** the container is rendered
- **THEN** it is a region named by its title, the search field keeps a visible label, and the table keeps its column headers and sort state

#### Scenario: Small screen
- **WHEN** the viewport is narrower than 640px
- **THEN** rows stack as labelled cards inside the same container and the header and toolbar rows wrap
