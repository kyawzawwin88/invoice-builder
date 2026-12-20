## ADDED Requirements

### Requirement: Logout is pinned to the bottom of the left nav
The shared left nav SHALL show Customer and Invoice at the top and Logout at the bottom of the full-height nav column. Below 768 px the stacked nav SHALL keep Logout as its last item. Logout SHALL remain a submit `<button>` glass button inside the app's `signOut` form.

#### Scenario: Logout at the bottom
- **WHEN** the left nav renders on a wide screen
- **THEN** Logout sits at the bottom of the nav column, below Customer and Invoice

#### Scenario: Stacked nav
- **WHEN** the viewport is narrower than 768 px
- **THEN** Logout is the last item of the stacked nav

### Requirement: Logout shows a default avatar
The Logout button SHALL show an avatar with a default image (a generic user silhouette shipped in the app shell) beside its label. The avatar SHALL be decorative (`aria-hidden`), so the button's accessible name stays "Logout".

#### Scenario: Avatar in the button
- **WHEN** the left nav renders
- **THEN** the Logout button contains the default avatar and its accessible name is "Logout"
