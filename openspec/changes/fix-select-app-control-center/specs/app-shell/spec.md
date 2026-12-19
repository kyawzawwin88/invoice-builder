## ADDED Requirements

### Requirement: App selection page is a control center
The shared `/select-app` page SHALL render the header without any app links or app dropdown, and SHALL present the catalogue apps as large tiles in a grid of 3 equal columns, giving 2 rows for the six apps. Each tile SHALL be a single submit control containing the app name and the app description. Choosing a tile SHALL submit its `appId` to the select-app action.

#### Scenario: Header has no apps
- **WHEN** a signed-in user opens `/select-app` in any of the six apps
- **THEN** the header shows the Invoice Builder brand and no app links or app dropdown

#### Scenario: Tiles in a 3 by 2 grid
- **WHEN** `/select-app` is opened at 1024px or wider
- **THEN** six app tiles are laid out in 3 columns and 2 rows, and each tile contains the app name and its description inside the tile

#### Scenario: Choosing a tile
- **WHEN** the user activates a tile
- **THEN** that tile's `appId` is submitted to the select-app action and the user lands on that app's dashboard

#### Scenario: Other pages unchanged
- **WHEN** any other page that uses the app shell is opened
- **THEN** its header renders as before (app links when unauthenticated, app dropdown when authenticated)
