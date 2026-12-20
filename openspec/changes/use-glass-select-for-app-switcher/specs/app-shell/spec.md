## ADDED Requirements

### Requirement: Left-nav app switcher is a glass Select
The left navigation SHALL offer app selection through one shared liquid glass Select built in the app-shell package, used unchanged by all six apps. Its trigger and its popup SHALL both be liquid glass surfaces using `--lq-*` tokens only.

#### Scenario: Current app is the value
- **WHEN** an authenticated page renders in an app
- **THEN** the Select trigger shows that app's name as the selected value

#### Scenario: Every app is listed
- **WHEN** the user opens the Select
- **THEN** a glass listbox shows every app in the catalogue, with the current app marked selected

#### Scenario: Trigger is liquid glass
- **WHEN** the left nav renders in the light or dark theme
- **THEN** the Select trigger is rendered on a `LiquiGlass` surface, not a plain input or native select

#### Scenario: Choosing an app submits it
- **WHEN** the user chooses a different app
- **THEN** its `appId` is submitted to the existing select-app server action and that app's authorization checks apply

#### Scenario: Choosing the current app does nothing
- **WHEN** the user chooses the app that is already current
- **THEN** no server action is called

### Requirement: Glass Select is accessible
The Select SHALL expose button and listbox semantics with the accessible name "Switch app", work from the keyboard, stay at least 44 px tall, and keep a visible accent focus ring in both themes.

#### Scenario: Keyboard use
- **WHEN** the user focuses the trigger, presses Enter or ArrowDown, moves with the arrow keys, and presses Enter
- **THEN** the list opens, the highlighted app is chosen, and Escape closes the list without choosing

#### Scenario: Focus and contrast
- **WHEN** the trigger or an option has focus in the light or dark theme
- **THEN** the accent focus ring is visible and text meets AA contrast per `DESIGN.md`
