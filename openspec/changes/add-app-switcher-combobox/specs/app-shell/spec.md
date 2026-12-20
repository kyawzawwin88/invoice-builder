## ADDED Requirements

### Requirement: App selection page unchanged
The full-page `AppSelection` tile grid SHALL keep its current behaviour.

#### Scenario: Tiles still submit
- **WHEN** a user activates a tile on `/select-app`
- **THEN** its `appId` is submitted as before
