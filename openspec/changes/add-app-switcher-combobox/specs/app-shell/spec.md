## ADDED Requirements

### Requirement: Left-nav app switcher is a glass Combobox
The left navigation SHALL offer app selection through one shared liquid glass Combobox built in the app-shell package, used unchanged by all six apps.

#### Scenario: Current app is the value
- **WHEN** an authenticated page renders in an app
- **THEN** the Combobox input shows that app's name as the selected value

#### Scenario: Every app is listed
- **WHEN** the user opens the Combobox
- **THEN** a glass listbox shows every app in the catalogue

#### Scenario: Typing filters by name
- **WHEN** the user types part of an app name
- **THEN** only apps whose name matches remain listed
- **AND** if none match, the list shows "No matching apps"

#### Scenario: Choosing an app submits it
- **WHEN** the user chooses a different app
- **THEN** its `appId` is submitted to the existing select-app server action and that app's authorization checks apply

### Requirement: Combobox is accessible
The Combobox SHALL expose combobox and listbox semantics, work from the keyboard, and keep a visible accent focus ring in both themes.

#### Scenario: Keyboard use
- **WHEN** the user focuses the input, presses ArrowDown, moves with the arrow keys, and presses Enter
- **THEN** the list opens, the highlighted app is chosen, and Escape closes the list without choosing

#### Scenario: Focus and contrast
- **WHEN** the input or an option has focus in the light or dark theme
- **THEN** the accent focus ring is visible and text meets AA contrast per `DESIGN.md`

### Requirement: App selection page unchanged
The full-page `AppSelection` tile grid SHALL keep its current behaviour.

#### Scenario: Tiles still submit
- **WHEN** a user activates a tile on `/select-app`
- **THEN** its `appId` is submitted as before
