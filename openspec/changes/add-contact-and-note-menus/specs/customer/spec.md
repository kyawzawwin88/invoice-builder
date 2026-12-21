## ADDED Requirements

### Requirement: Contact and note menu
On the customer detail page each contact and note SHALL open a menu with **Edit** and **Remove**, which works with the keyboard like the tag menu.

#### Scenario: Edit
- **WHEN** the user chooses Edit on a contact or note
- **THEN** the form beside the list is filled with that item, after asking before it discards unsaved changes

#### Scenario: Remove and undo
- **WHEN** the user chooses Remove on a contact or note
- **THEN** the item is removed, the same tab stays open and a message offers Undo
- **AND** Undo adds the item again

#### Scenario: Removal refused
- **WHEN** removing the contact would leave other contacts without a To recipient
- **THEN** the contact stays and the page says why
