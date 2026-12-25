## ADDED Requirements

### Requirement: App selection page shows progress
The shared `/select-app` page SHALL show that a choice was received from the moment a tile is activated until the submission ends. It SHALL use the shared liquid glass components and `--lq-*` tokens only.

#### Scenario: Chosen tile is busy
- **WHEN** a signed-in user activates a tile
- **THEN** that tile shows a spinner and has `aria-busy="true"`, its app name and description stay visible, and no other tile is marked busy

#### Scenario: Progress is announced
- **WHEN** a tile's submission is pending
- **THEN** a visible status message with `role="status"` says which app is opening, such as "Opening Freelancers…"

#### Scenario: Second choice is prevented
- **WHEN** a submission is pending
- **THEN** every tile is disabled and activating any tile submits nothing

#### Scenario: The choice is still submitted
- **WHEN** the user activates a tile by pointer or keyboard
- **THEN** the select-app action is called once with that tile's `appId`

#### Scenario: Submission ends without leaving the page
- **WHEN** the submission ends and the user is still on `/select-app`
- **THEN** the status message and spinner are removed and every tile is enabled again

#### Scenario: Nothing is pending
- **WHEN** `/select-app` is opened
- **THEN** every tile is enabled, including the tile of the app that hosts the page, and no progress is shown

### Requirement: Current app cannot be chosen in the app switcher
The left-nav app switcher SHALL disable the option of the current app and SHALL keep every other option enabled.

#### Scenario: Current app option is disabled
- **WHEN** the user opens the app switcher in an app
- **THEN** the current app's option is listed, marked as selected, and exposed as disabled, and every other app's option is enabled

#### Scenario: Activating the current app
- **WHEN** the user activates the current app's option by pointer or keyboard
- **THEN** no server action is called

#### Scenario: No current app
- **WHEN** the switcher renders without a current app
- **THEN** every option is enabled
