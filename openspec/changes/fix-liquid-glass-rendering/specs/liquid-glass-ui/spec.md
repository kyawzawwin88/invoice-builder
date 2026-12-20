## ADDED Requirements

### Requirement: Consistent glass lighting
The app shell SHALL light every glass surface from the top left with a faint edge shade, so no control shows dark brackets at its sides.

#### Scenario: Glass button in the light theme
- **WHEN** a glass button renders in the light theme
- **THEN** it shows an even hairline and a white tint

### Requirement: Single navigation pane
The left navigation SHALL render as one glass pane that fills the column on wide screens, with Logout at its bottom.

#### Scenario: Tall window
- **WHEN** an authenticated page opens in a window taller than the navigation items
- **THEN** one pane fills the column and Logout sits at the bottom

### Requirement: Customer actions in one row
The customer page SHALL show Edit, Archive or Unarchive, and Delete when allowed, as unfilled glass buttons in one wrapping row.

#### Scenario: Active customer
- **WHEN** an owner opens an active customer
- **THEN** Edit and Archive appear side by side without a panel around them
