# Invoice Builder Design Guide

Invoice Builder uses a liquid glass look built with [liqui-design](https://github.com/leefanv/liqui-design) (`@liqui-design/glass`, MIT, on Base UI). Frosted, translucent surfaces float over a dark backdrop, with plain language and quiet detail that keep invoice information easy to scan. Use Invoice Builder’s own wordmark, icons, and illustrations.

## Color

Define the glass tokens once, verbatim, in the shared app-shell stylesheet (`packages/nextjs/app-shell/src/styles.css`). Apps never redefine them.

```css
:root { --lq-text: rgba(250, 250, 252, 0.95); --lq-text-dim: rgba(250, 250, 252, 0.55); --lq-tint: rgba(38, 38, 44, 0.55); --lq-tint-deep: rgba(20, 20, 24, 0.3); --lq-rim-hi: rgba(255, 255, 255, 0.34); --lq-rim-lo: rgba(255, 255, 255, 0.1); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), 0 4px 14px rgba(0, 0, 0, 0.3); --lq-highlight: rgba(255, 255, 255, 0.16); --lq-accent: #b07d18; }
[data-theme='dark'], .dark { --lq-text: rgba(255, 255, 255, 0.85); --lq-text-dim: rgba(255, 255, 255, 0.55); --lq-tint: rgba(16, 16, 20, 0.7); --lq-tint-deep: rgba(8, 8, 11, 0.5); --lq-rim-hi: rgba(255, 255, 255, 0.3); --lq-rim-lo: rgba(255, 255, 255, 0.08); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 4px 14px rgba(0, 0, 0, 0.45); --lq-highlight: rgba(255, 255, 255, 0.18); --lq-accent: #e5c07b; }
```

| Token | Use |
| --- | --- |
| `--lq-text` | Headings, invoice amounts, and body text |
| `--lq-text-dim` | Labels, metadata, and supporting copy |
| `--lq-tint` | Glass surface fill for forms, tables, cards, header, and navigation |
| `--lq-tint-deep` | Recessed fills, such as neutral badges |
| `--lq-rim-hi` | Control borders, such as input outlines, and essential control boundaries |
| `--lq-rim-lo` | Dividers and glass edges |
| `--lq-shadow` | Elevation of floating glass cards and overlays |
| `--lq-highlight` | Selected navigation and hovered tiles |
| `--lq-accent` | Primary buttons, links, and focus rings |

Text is light in both themes, so glass always sits over the dark backdrop defined in the shell, which keeps text at AA contrast. Put dark text (`#14141A`) on filled accent buttons. Keep status colors self-contained: Success `#176244` on `#E9F6EF`, Warning `#80510C` on `#FFF4DB`, Critical `#9B2637` on `#FCECEF`; error text on glass uses `#FF8F86`. Pair status colors with visible labels such as **Paid**, **Overdue**, and **Draft**. Keep the accent focus ring visible across surfaces, including on filled controls.

Build surfaces with the `GlassSurface` component from the app shell (a wrapper of liqui-design `LiquiGlass`, frosted tier) or the shared `backdrop-filter: blur(24px) saturate(1.4)` rule. Import `@liqui-design/glass` only from shared packages, never from an app.

## Typography and spacing

Use DM Sans for headings, body text, and controls, with the system sans-serif stack as a fallback. Start with 16 px body text, 14 px labels, and 28–32 px page titles. Use tabular numerals and right-align monetary columns. Show currency codes where symbols could be ambiguous, such as `USD 1,250.00` and `SGD 1,250.00`.

Use a 4 px spacing base, with 8 px between related controls, 16 px within compact sections, and 24–32 px between sections. Use 8 px corners on inputs and buttons and 12 px on cards. Use `--lq-shadow` for floating glass surfaces and keep inline content flat.

## App shell and invoice workspace

- Use an admin-panel layout: a full-height, sticky left nav column holds the brand and app switcher at its top, then the workspace items (Customer, Invoice, Logout). There is no top header bar. Main fills the remaining width and height. Separate them with a 1 px `--lq-rim-hi` edge. Below 768 px the nav stacks above main as a static block.
- Keep the app switcher in the same place across all six apps. Show the active app in the shell and make its selected state clear to screen readers. Switching changes the invoice workspace to the destination app.
- Give invoice lists a clear title and a primary action such as **New invoice**. Keep status, customer, due date, currency, and amount easy to scan. On smaller screens, preserve those fields in the summary or a clearly labeled details view.
- Group invoice editing into customer details, dates, line items, and totals. On wide screens, place the preview or totals beside the form. On smaller screens, stack sections in reading order and keep totals near the final actions.
- Use one primary action per step. Choose precise labels such as **Save draft**, **Send invoice**, or **Mark as paid**. Place errors beside the relevant field, keep entered values available after validation errors, and explain how to recover.
- Keep printed and exported invoices legible in grayscale. Give the invoice number, due date, currency, amount due, and payment details clear visual hierarchy.

## List tables

- Render a list as one compact boxed unit with the shared `ListTable` from `@invoice-builder/nextjs-app-shell`. Title, actions, search or filter, and the data table all sit inside one bounded `--lq-*` glass container: a 1 px `--lq-rim-hi` border (`--ib-control-border`), a 12 px radius, and the frosted surface. Do not scatter these pieces over the page.
- Order inside the box: a header row with the title at the start and the actions at the end; a toolbar row with the labelled search and filters, sort links, and secondary toggles; then the table or its empty state. Separate rows with 1 px `--ib-border` hairlines. The box has one `h1`.
- Use compact row density: 8 px vertical and 16 px horizontal cell padding, no border under the last row, and a muted bold header row. Keep `th scope`, a visually hidden caption, and `aria-sort` on sorted columns.
- Below 640 px, stack each row as a labelled card (`data-label`) inside the same box. Header and toolbar rows wrap, and actions wrap under the title.
- Accessibility: the container is a labelled region named by its title. Every search field keeps a visible label, every control keeps a visible focus ring, and action links meet the 3:1 boundary and 4.5:1 text contrast rules.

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
