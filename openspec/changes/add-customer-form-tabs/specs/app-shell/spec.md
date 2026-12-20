## ADDED Requirements

### Requirement: Liquid glass Tabs structure
The app shell SHALL provide a `GlassTabs` component built on `GlassSurface`. It SHALL render a `tablist` of `tab` buttons and one `tabpanel` per tab, linked with `aria-selected`, `aria-controls` and `aria-labelledby`. The first tab, or a given default tab, SHALL be selected without script. Inactive panels SHALL stay mounted and be hidden with the `hidden` attribute.

#### Scenario: Hidden panels stay mounted
- **WHEN** a tab is not selected
- **THEN** its panel is hidden and its fields remain in the document

### Requirement: Liquid glass Tabs keyboard and style
Only the selected tab SHALL be in the tab order. Left and Right SHALL select and focus the previous and next tab and wrap, and Home and End SHALL select and focus the first and last tab. Colours SHALL come from `--lq-*` and `--ib-*` tokens, and every tab SHALL show a 3 px `--lq-accent` focus ring in light and dark themes.

#### Scenario: Keyboard navigation
- **WHEN** a tab has focus and the user presses Right, Left, Home or End
- **THEN** the next, previous, first or last tab is selected and focused
