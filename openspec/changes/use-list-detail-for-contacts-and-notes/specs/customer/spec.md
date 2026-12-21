## ADDED Requirements

### Requirement: Contacts and notes list with form
The Contacts and Notes sections SHALL show their items in a list beside one form, and SHALL place the form under the list below 768 px. The selected item SHALL be highlighted and kept in the URL. With no item selected the form SHALL be blank and add a new item.

#### Scenario: Edit an item
- **WHEN** the user clicks a contact or note in the list
- **THEN** the form shows its saved values and the item is highlighted

#### Scenario: Unsaved changes
- **WHEN** the form has unsaved changes and the user picks another item
- **THEN** the user is asked before the changes are discarded

#### Scenario: Refresh the page
- **WHEN** the user refreshes the page with an item selected
- **THEN** the same tab and item are open

#### Scenario: Save
- **WHEN** a contact or note is added or changed
- **THEN** the list shows it without a page reload

## MODIFIED Requirements

### Requirement: Customer detail default tab
The detail page SHALL select the tab of a section alert that is set in the query: `contacts=refused` selects Contacts, `notes=conflict` selects Notes and `tags=conflict` selects Tags. Otherwise it SHALL select the tab named by `tab` in the query, and Details when that is absent or unknown. The limit and delete alerts are header alerts and SHALL NOT change the selected tab.

#### Scenario: Refused contact removal
- **WHEN** the page opens with `contacts=refused`
- **THEN** the Contacts tab is selected and its alert is visible

#### Scenario: Delete refused
- **WHEN** the page opens with `delete=refused`
- **THEN** the alert shows in the header and the Details tab is selected
