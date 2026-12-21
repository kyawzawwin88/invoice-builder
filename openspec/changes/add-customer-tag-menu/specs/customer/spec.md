## ADDED Requirements

### Requirement: Customer tag menu
On the customer detail page each tag SHALL open a menu with **Filter customers** and **Remove**. The menu SHALL work with the keyboard: Enter and Space open it, arrow keys move, and Escape closes it.

#### Scenario: Filter customers
- **WHEN** the user chooses Filter customers on a tag
- **THEN** the customer list opens, filtered by that tag

#### Scenario: Remove and undo
- **WHEN** the user chooses Remove on a tag
- **THEN** the tag is removed from this customer only and a message offers Undo
- **AND** Undo puts the tag back
