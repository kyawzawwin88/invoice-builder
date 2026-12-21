## ADDED Requirements

### Requirement: Registration page shows only a centered registration panel
The `/register` page in every app SHALL render only the registration panel, as tall as its content and centered horizontally and vertically in the viewport. It SHALL NOT render the left navigation or its contents. When the viewport is shorter than the panel, the page SHALL scroll.

#### Scenario: Registration page content
- **WHEN** an unauthenticated user opens `/register` in any app
- **THEN** the page shows the registration panel centered in the viewport and no navigation landmark or left navigation content
