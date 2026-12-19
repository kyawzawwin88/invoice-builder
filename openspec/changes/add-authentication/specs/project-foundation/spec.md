## MODIFIED Requirements

### Requirement: Out-of-scope runtime integrations
The scaffold SHALL NOT include QStash, Go workers, invoice data, or invoice migrations, and SHALL document them as follow-up work. MongoDB and authentication are provided by the `identity-access` capability.

#### Scenario: No integration dependencies
- **WHEN** dependencies of all workspaces are listed
- **THEN** none of `@upstash/qstash` or an invoice data library is present
