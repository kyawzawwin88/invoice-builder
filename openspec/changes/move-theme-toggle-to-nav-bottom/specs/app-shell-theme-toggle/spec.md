## ADDED Requirements

### Requirement: Theme toggle sits at the bottom of the left nav
The shared left nav SHALL show the System / Light / Dark theme toggle at the bottom of the nav column, directly above Logout when a workspace nav is present, and as the last item of the nav column when it is not. The toggle SHALL NOT appear in the top block under the app switcher. Below 768 px the toggle SHALL stay immediately before Logout, and Logout SHALL stay last. The toggle's behaviour (`radiogroup` named `Theme`, keyboard operation, `ib-theme` cookie) SHALL be unchanged.

#### Scenario: Authenticated page
- **WHEN** the left nav renders with the workspace nav
- **THEN** the Theme toggle follows Customer and Invoice and immediately precedes Logout, and is not in the top block

#### Scenario: No workspace nav
- **WHEN** the left nav renders on sign-in or app selection
- **THEN** the Theme toggle renders once as the last item of the nav column

#### Scenario: Stacked nav
- **WHEN** the viewport is narrower than 768 px
- **THEN** the toggle is immediately before Logout and Logout is the last item
