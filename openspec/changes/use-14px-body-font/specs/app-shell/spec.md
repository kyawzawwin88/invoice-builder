## ADDED Requirements

### Requirement: 14px body text
Every screen of all six apps SHALL render body text at 14px in the light and dark themes, set once by the shared app-shell stylesheet.

#### Scenario: Body text is 14px
- **WHEN** any page of any of the six apps is rendered
- **THEN** the computed `font-size` of `body` is 14px
- **AND** controls that inherit the body font render at 14px

#### Scenario: Other type sizes are unchanged
- **WHEN** a page title, amount, or label is rendered
- **THEN** its size is unchanged and touch targets stay at least 44px high
