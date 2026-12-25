## ADDED Requirements

### Requirement: Global language setting

Every app SHALL let the user choose English or Burmese through one shared, accessible language control, and SHALL default to English.

#### Scenario: Choosing Burmese
- **WHEN** the user chooses Burmese
- **THEN** the interface is shown in Burmese and `<html lang>` is `my`

#### Scenario: The choice persists across pages and apps
- **WHEN** the user chose a language and then reloads, signs in, signs out, or opens another app on the same host
- **THEN** the server renders the page in the chosen language

#### Scenario: Missing or invalid choice
- **WHEN** no language is stored or the stored value is not supported
- **THEN** the interface is shown in English

### Requirement: Localizable interface text

All interface text that the apps own SHALL come from message catalogues. This includes headings, labels, buttons, table headers, empty states, dialogs, toasts, validation and action errors, page metadata, accessible names, and the client portal.

#### Scenario: Complete catalogues
- **WHEN** the unit tests compare the English and Burmese catalogues
- **THEN** both contain the same keys and placeholders, with no empty message

#### Scenario: Validation errors
- **WHEN** a form or server action rejects input while Burmese is selected
- **THEN** the error is shown in Burmese

#### Scenario: Dates
- **WHEN** a page shows a date
- **THEN** the date is formatted for the selected language, with its time zone and value unchanged

#### Scenario: User-entered content
- **WHEN** a page shows content that a user entered
- **THEN** the content is shown exactly as entered

### Requirement: App-specific terms

Each app SHALL use its own term for the people it bills, in singular and plural where the language distinguishes them, in every place that interface text names them.

#### Scenario: Apps that bill clients
- **WHEN** a user opens the `freelancers`, `recruitment`, `b2b-services`, or `subcontractors` app in English
- **THEN** the side menu, cards, pages, forms, and messages say Client or Clients, not Customer or Customers

#### Scenario: Apps that bill customers
- **WHEN** a user opens the `small-business` or `cross-border` app in English
- **THEN** the interface says Customer or Customers

#### Scenario: Burmese terms
- **WHEN** Burmese is selected
- **THEN** each app uses the Burmese equivalent of its own term

#### Scenario: Existing links
- **WHEN** a user opens an existing `/customers` link
- **THEN** the same page opens
