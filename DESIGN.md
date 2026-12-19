# Invoice Builder Design Guide

Xero’s bright blues, generous whitespace, and plain language are the visual reference. Invoice Builder expresses those qualities through deep navy text, a teal-blue action color, and quiet surfaces that keep invoice details easy to scan. Use Invoice Builder’s own wordmark, icons, and illustrations.

## Color

| Token | Value | Use |
| --- | --- | --- |
| Canvas | `#F4F8FA` | App background |
| Surface | `#FFFFFF` | Forms, tables, cards, and invoice previews |
| Text | `#172B3A` | Headings, invoice amounts, and body text |
| Muted text | `#506676` | Labels, metadata, and supporting copy |
| Border | `#CBD9E2` | Dividers and card edges |
| Control border | `#718696` | Input outlines and other essential control boundaries |
| Primary | `#006C8E` | Primary buttons, links, and focus rings |
| Primary hover | `#005675` | Hovered primary buttons |
| Accent | `#BDECF4` | Selected navigation and informational backgrounds |
| Success | `#176244` on `#E9F6EF` | Paid or reconciled |
| Warning | `#80510C` on `#FFF4DB` | Due soon or awaiting action |
| Critical | `#9B2637` on `#FCECEF` | Overdue, failed, or destructive actions |

Use white labels on primary buttons and navy text on accent backgrounds. Pair status colors with visible labels such as **Paid**, **Overdue**, and **Draft**. Keep keyboard focus visible across surfaces, including on filled controls.

## Typography and spacing

Use DM Sans for headings, body text, and controls, with the system sans-serif stack as a fallback. Start with 16 px body text, 14 px labels, and 28–32 px page titles. Use tabular numerals and right-align monetary columns. Show currency codes where symbols could be ambiguous, such as `USD 1,250.00` and `SGD 1,250.00`.

Use a 4 px spacing base, with 8 px between related controls, 16 px within compact sections, and 24–32 px between sections. Use 8 px corners on inputs and buttons and 12 px on cards. Keep elevation subtle and reserve stronger shadows for overlays.

## App shell and invoice workspace

- Keep the app switcher in the same place across all six apps. Show the active app in the shell and make its selected state clear to screen readers. Switching changes the invoice workspace to the destination app.
- Give invoice lists a clear title and a primary action such as **New invoice**. Keep status, customer, due date, currency, and amount easy to scan. On smaller screens, preserve those fields in the summary or a clearly labeled details view.
- Group invoice editing into customer details, dates, line items, and totals. On wide screens, place the preview or totals beside the form. On smaller screens, stack sections in reading order and keep totals near the final actions.
- Use one primary action per step. Choose precise labels such as **Save draft**, **Send invoice**, or **Mark as paid**. Place errors beside the relevant field, keep entered values available after validation errors, and explain how to recover.
- Keep printed and exported invoices legible in grayscale. Give the invoice number, due date, currency, amount due, and payment details clear visual hierarchy.

## Workflow emphasis by app

| App | What to make prominent |
| --- | --- |
| Freelancers | Recurring schedule, next send date, and payment reminders |
| Small businesses | Invoice list, payment matching, and reconciliation status |
| Recruitment agencies | Approved hours, timesheet period, and billing rate |
| B2B service agencies | Milestone, approval status, and billable amount |
| Subcontractors | Billed to date, current claim, and outstanding balance |
| Cross-border businesses | Invoice currency, totals by currency, and the exchange rate where applicable |

Use the same visual system across apps. Let navigation labels, relevant fields, and the primary action clarify which workflow the user is in.

## Accessibility and content

- Target WCAG 2.2 AA. Test 4.5:1 contrast for normal text and 3:1 for large text and essential control boundaries. Verify keyboard navigation, focus order, visible focus, and layouts at 200% zoom.
- Give icon-only controls accessible names and label fields explicitly. Announce save, send, and validation outcomes to assistive technology.
- Write in plain language and name the action or state directly. Use established billing terms where they help users reconcile amounts and dates.
