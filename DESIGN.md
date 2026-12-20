# Invoice Builder Design Guide

Invoice Builder uses a liquid glass look built with [liqui-design](https://github.com/leefanv/liqui-design) (`@liqui-design/glass`, MIT, on Base UI). Frosted, translucent surfaces float over a neutral backdrop in a light or a dark theme, with plain language and quiet detail that keep invoice information easy to scan. Use Invoice Builder’s own wordmark, icons, and illustrations.

## Color

Define the glass tokens once, verbatim, in the shared app-shell stylesheet (`packages/nextjs/app-shell/src/styles.css`). Apps never redefine them.

```css
:root { color-scheme: light; --lq-text: rgba(20, 20, 26, 0.92); --lq-text-dim: rgba(20, 20, 26, 0.7); --lq-tint: rgba(255, 255, 255, 0.42); --lq-tint-deep: rgba(20, 20, 26, 0.06); --lq-rim-hi: rgba(20, 20, 26, 0.48); --lq-rim-lo: rgba(20, 20, 26, 0.14); --lq-shadow: 0 24px 60px rgba(20, 20, 26, 0.18), 0 4px 14px rgba(20, 20, 26, 0.1); --lq-highlight: rgba(20, 20, 26, 0.08); --lq-accent: #8a5a00; }
[data-theme='dark'], .dark { color-scheme: dark; --lq-text: rgba(255, 255, 255, 0.92); --lq-text-dim: rgba(255, 255, 255, 0.68); --lq-tint: rgba(22, 32, 33, 0.46); --lq-tint-deep: rgba(8, 8, 11, 0.5); --lq-rim-hi: rgba(255, 255, 255, 0.42); --lq-rim-lo: rgba(255, 255, 255, 0.08); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 4px 14px rgba(0, 0, 0, 0.45); --lq-highlight: rgba(255, 255, 255, 0.18); --lq-accent: #e5c07b; }
```

| Token | Use |
| --- | --- |
| `--lq-text` | Headings, invoice amounts, and body text |
| `--lq-text-dim` | Labels, metadata, and supporting copy |
| `--lq-tint` | Clear glass fill for the nav, selected nav item, theme toggle thumb, and menus (about 3 px blur, refracting) |
| `--ib-panel` | Dense content panel fill for tables, forms, and metric cards (nearly solid frost, 22 px radius, 30 px blur, no refraction) |
| `--ib-input-fill` | Fill of input, select, and textarea surfaces |
| `--lq-tint-deep` | Recessed fills, such as neutral badges |
| `--lq-rim-hi` | Control borders (`--ib-control-border`, at least 3:1), such as input outlines, and essential control boundaries |
| `--lq-rim-lo` | Dividers and glass edges |
| `--lq-shadow` | Elevation of floating glass cards and overlays |
| `--lq-highlight` | Selected navigation and hovered tiles |
| `--lq-accent` | Primary buttons, links, and focus rings |

### Theme modes

- Offer three modes: **System** (the default), **Light**, and **Dark**. System follows `prefers-color-scheme` and tracks later OS changes. Light and Dark override it.
- The shared app shell sets the resolved theme on `<html>` as `data-theme='light'|'dark'`, plus the `dark` class for dark. `:root` holds the light tokens and `[data-theme='dark'], .dark` the dark ones. Apps never set the theme themselves.
- Put a System / Light / Dark liquid glass Toggle Group in the left nav, under the app switcher, with a decorative liquid glass separator (`GlassSeparator`) between the brand and app selection block and the toggle. Show no visible **Theme** label; the group is a `radiogroup` named `Theme` (`aria-label`). It is built from `LiquiGlass` around native radios, so it is keyboard operable, marks the selected option with the `--lq-highlight` fill, and shows a 3 px `--lq-accent` focus ring. Use `--lq-*` tokens only.
- Persist the choice in the `ib-theme` cookie (path `/`, one year, `SameSite=Lax`). Cookies ignore ports, so apps on the same host share it. An inline script in the shell applies the theme before first paint, so the wrong theme never flashes. An unknown cookie value means System.
- `body` is transparent. The app shell paints a fixed, viewport-covering background image on `<html>`: `bg-light.jpg` in light and `bg-dark.jpg` in dark (from `packages/nextjs/app-shell/src/assets`), switching with the resolved theme and no reload. A fallback canvas, `#DFE6E4` in light and `#0B1011` in dark, sits under the image while it loads; the image is the only backdrop, with no extra washes, rosettes, or gradients. Use no gradients. Every glass surface (nav, cards, list tables, form fields, menus) is semi-transparent (glassmorphism): one of two translucent materials. Clear glass (`--lq-tint`: light `rgba(255, 255, 255, 0.42)`, dark `rgba(22, 32, 33, 0.46)`) refracts the backdrop through about 3 px of blur and is for the nav, selected nav item, theme toggle thumb, menus, and the sign-in card chrome. Dense glass (`--ib-panel` = `--ib-surface`: light `rgba(255, 255, 255, 0.76)`, dark `rgba(20, 27, 28, 0.78)`) is a nearly solid frosted panel with a 22 px radius, 30 px blur, and no refraction, for tables, forms, and metric cards; any glass bar floating over scrolling text also uses the denser tint. Both keep a subtle border, so the image shows through. Where `backdrop-filter` is unsupported (Safari or Firefox refraction), the tints become denser so text stays readable. With `prefers-reduced-motion: reduce`, stop sliding animations and transitions. With `prefers-reduced-transparency: reduce`, drop the image and make surfaces opaque.

### Contrast

Light text (`--lq-text`) is near-black `rgba(20, 20, 26, 0.92)` in the light theme and near-white `rgba(255, 255, 255, 0.92)` in the dark theme (muted `--lq-text-dim` is 0.7 and 0.68 alpha), both at AA contrast on the canvas and on glass. The light accent `#8A5A00` is for links, focus rings, and filled buttons with white text (`#FFFFFF`); the dark accent `#E5C07B` takes dark text (`#14141A`). Hover on the accent is `#6F4800` in light and the accent mixed 25% toward white in dark. Error text on glass is `#B3261E` in light and `#FF8F86` in dark. Keep status colors self-contained: Success `#176244` on `#E9F6EF`, Warning `#80510C` on `#FFF4DB`, Critical `#9B2637` on `#FCECEF`. Pair status colors with visible labels such as **Paid**, **Overdue**, and **Draft**. Keep the accent focus ring visible across surfaces in both themes, including on filled controls.

Build surfaces with the `GlassSurface` component from the app shell (a wrapper of liqui-design `LiquiGlass`) with `tone="clear"` (`material="auto"`, about 3 px blur, refracting) or `tone="dense"` (the default: frost, 30 px blur, 22 px radius, no refraction), or the shared `backdrop-filter: blur(var(--ib-blur-dense)) saturate(1.4)` rule. Import `@liqui-design/glass` only from shared packages, never from an app.

## Typography and spacing

Use Montserrat for headings, body text, and controls, with the system sans-serif stack as a fallback. Start with 14 px body text, 14 px labels, and 28–32 px page titles. Use tabular numerals and right-align monetary columns. Show currency codes where symbols could be ambiguous, such as `USD 1,250.00` and `SGD 1,250.00`.

Use a 4 px spacing base, with 8 px between related controls, 16 px within compact sections, and 24–32 px between sections. Use 8 px corners on inputs, a pill shape (fully rounded) on primary buttons, 22 px on dense content panels, and 32 px on the floating nav. Primary buttons are filled with `--ib-primary` and a light top edge (`--ib-primary-edge`); keep one primary action per step. Use `--lq-shadow` for floating glass surfaces and keep inline content flat.

## App shell and invoice workspace

- Use an admin-panel layout: a full-height, sticky left nav column holds the brand and app switcher at its top, then the workspace items Customer and Invoice. Logout is pinned to the bottom of the nav column, and below 768 px it stays the last item of the stacked nav. There is no top header bar. Main fills the remaining width and height. The nav column is a clear glass surface (`--ib-nav-surface`, equal to `--lq-tint`; no longer solid white in light mode) that floats 16 px from the window edges with a 32 px radius, in both themes. Below 768 px the nav stacks above main as a static block with the same 16 px inset.
- Render every clickable left-nav item (Customer, Invoice, Logout) as a liquid glass Button: the shared `GlassButton` from `@invoice-builder/nextjs-app-shell`, a `LiquiGlass` surface (`@liqui-design/glass`) around a real `<a>` for links or a `<button type="submit">` for Logout. Logout shows the shared default avatar (a generic user-silhouette SVG from the app shell, coloured with `--lq-text`) before its label; the avatar is decorative (`aria-hidden`), so the button's accessible name stays **Logout**. Never use plain link or text-button styling. Colour comes from `--lq-*` tokens only: `--lq-text` label, `--lq-highlight` fill for hover and for the current page (`aria-current="page"`, bold), and a 3 px `--lq-accent` focus ring. Items stay at least 44 px tall and keep their 4.5:1 text contrast over the glass nav in light and dark.
- Show a breadcrumb at the top of main on every authenticated page with the shared `Breadcrumbs` from `@invoice-builder/nextjs-app-shell`; never on login, register, select-app or portal pages. It is a `<nav aria-label="Breadcrumb">` with an `<ol>`, rooted at Dashboard, on a translucent `--ib-surface` strip with a `--ib-border` rim. Ancestor crumbs are links (at least 44 px tall hit area, `--ib-primary` text, 3 px `--lq-accent` focus ring); the last crumb is plain `--ib-text` text, bold, with `aria-current="page"`. Dynamic segments read "Details". Segments with no page of their own (such as `/invoices` and invoice ids) are omitted.
- Keep the app switcher in the same place across all six apps. Show the active app in the shell and make its selected state clear to screen readers. Switching changes the invoice workspace to the destination app.
- Select the app in the left nav with the shared liquid glass Select from `@invoice-builder/nextjs-app-shell` (glass trigger and glass popup, selected app marked, 3 px accent focus ring, keyboard operable), never a per-app picker.
- Give invoice lists a clear title and a primary action such as **New invoice**. Keep status, customer, due date, currency, and amount easy to scan. On smaller screens, preserve those fields in the summary or a clearly labeled details view.
- Group invoice editing into customer details, dates, line items, and totals. On wide screens, place the preview or totals beside the form. On smaller screens, stack sections in reading order and keep totals near the final actions.
- Render every input, select, and textarea in the customer and invoice forms with the shared `GlassInput`, `GlassSelect`, and `GlassTextarea` from `@invoice-builder/nextjs-app-shell`: a `LiquiGlass` surface around the real native control, at least 44 px tall, with a 3 px `--lq-accent` focus ring and a `--ib-danger` outline when invalid. Render form buttons with `GlassButton`. The form itself is a dense glass container with a 22 px radius and a `--ib-control-border` rim. Use `--lq-*`/`--ib-*` tokens only and never copy these components or their styles into an app.
- Use one primary action per step. Choose precise labels such as **Save draft**, **Send invoice**, or **Mark as paid**. Place errors beside the relevant field, keep entered values available after validation errors, and explain how to recover.
- Keep printed and exported invoices legible in grayscale. Give the invoice number, due date, currency, amount due, and payment details clear visual hierarchy.

## List tables

- Render a list as one compact boxed unit with the shared `ListTable` from `@invoice-builder/nextjs-app-shell`. Title, actions, search or filter, and the data table all sit inside one bounded `--lq-*` glass container: a 1 px `--lq-rim-hi` border (`--ib-control-border`), a 22 px radius, and the dense glass surface. Do not scatter these pieces over the page.
- Order inside the box: a header row with the title at the start and the actions at the end; a toolbar row with one labelled full-text search box and secondary toggles; then the table or its empty state. Separate rows with 1 px `--ib-border` hairlines. The box has one `h1`.
- Every data table puts its action links (for example **New customer**) in the shared glass action toolbar: pass `ToolbarLink` items as `ListTable` `actions` and `ListTable` renders them in the `ActionToolbar` from `@invoice-builder/nextjs-app-shell`. Never hand-roll action links beside the title. The action toolbar is a `role="toolbar"` named "<title> actions", with roving focus (arrow keys, Home, End), a 1 px `--ib-control-border`, and only `--lq-*`/`--ib-*` tokens. It is separate from the search and filter "toolbar row".
- Use compact row density: 8 px vertical and 16 px horizontal cell padding, no border under the last row, and a muted bold header row. Keep `th scope` and a visually hidden caption. Sort through the column headers, not a separate sort bar: render sortable columns with `SortableHeader` (a link inside the `th`), and show the direction icon in the sorted header's own cell, aligned to the end, with `aria-sort` and a visually hidden direction on the sorted column only.
- Below 640 px, stack each row as a labelled card (`data-label`) inside the same box. Header and toolbar rows wrap, and actions wrap under the title. Keep the header row visible as a wrapping "Sort by" bar holding the sortable headers (links and the active direction icon, touch-sized targets); only headers without a sort link are hidden. A table with no sortable header keeps its whole header row hidden.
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

## Tabs

- Group long edit forms with the shared `GlassTabs` from `@invoice-builder/nextjs-app-shell`: a clear glass tab list (`GlassSurface`) over panels. It follows the WAI-ARIA tabs pattern (`tablist`, `tab`, `tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`), keeps one tab in the tab order, and moves with Left, Right, Home and End.
- The selected tab uses the `--lq-highlight` fill and bold text, every tab is at least 44 px tall and shows a 3 px `--lq-accent` focus ring. Use `--lq-*`/`--ib-*` tokens only.
- Keep inactive panels mounted and hidden so one form still submits their fields. The edit customer page keeps its identity fields above five tabs: Invoice, Recurring Invoice, Notes, Tags, Payment behaviour. After a rejected save, open the first tab that holds a field error.

## Drawer

- Open secondary forms that belong to the current page, such as adding a customer from the invoice form, in the shared `GlassDrawer` from `@invoice-builder/nextjs-app-shell`: a dense glass panel (`GlassSurface`) that slides in from the inline-end edge over a scrim, with a `--lq-shadow` and a `--ib-control-border` rim. Render it beside, not inside, a form.
- It is a modal dialog: `role="dialog"`, `aria-modal="true"` and `aria-labelledby` pointing to its visible title, plus a visible Close button. Focus moves into it when it opens and stays inside it; Escape, Close and a click on the scrim close it, and focus returns to the control that opened it.
- Use `--lq-*`/`--ib-*` tokens only. Run the slide animation only when `prefers-reduced-motion` is not `reduce`.
