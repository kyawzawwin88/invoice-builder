## ADDED Requirements

### Requirement: Themed background image
The shared app shell SHALL render `body` with a transparent background and SHALL paint the theme image on the root element: `bg-light.jpg` in the light theme and `bg-dark.jpg` in the dark theme. The image SHALL cover the viewport without tiling and stay fixed while content scrolls. A solid `--ib-canvas` color SHALL sit under the image as a fallback. The image SHALL follow the resolved theme, including System and the theme toggle, without a reload.

#### Scenario: Light theme image
- **WHEN** the theme resolves to light
- **THEN** the page shows `bg-light.jpg` behind a transparent body

#### Scenario: Dark theme image
- **WHEN** the theme resolves to dark, whether chosen or resolved from System
- **THEN** the page shows `bg-dark.jpg`

#### Scenario: Theme switch
- **WHEN** the user changes the theme with the toggle
- **THEN** the image changes at once with no reload

### Requirement: Glass surfaces are translucent
Liquid glass surfaces, the left nav, cards, list tables, form fields and menus SHALL use a translucent fill (alpha below 1), a backdrop blur and a subtle border in both themes, so the background image stays visible through them. The left nav SHALL no longer be solid white in light mode.

#### Scenario: Surface over the image
- **WHEN** a glass surface renders over the background
- **THEN** its fill has alpha below 1 and applies a backdrop blur

### Requirement: Contrast over the image
Text SHALL keep at least 4.5:1 contrast, and control boundaries and focus rings at least 3:1, on glass over every part of the image in both themes.

#### Scenario: Text on dark glass over bright image areas
- **WHEN** primary text renders on dark glass over the brightest part of `bg-dark.jpg`
- **THEN** its contrast is at least 4.5:1

### Requirement: Reduced transparency
With `prefers-reduced-transparency: reduce`, the shell SHALL show no background image and SHALL render glass surfaces opaque.

#### Scenario: Reduced transparency preference
- **WHEN** the user prefers reduced transparency
- **THEN** the page shows the solid canvas and opaque surfaces
