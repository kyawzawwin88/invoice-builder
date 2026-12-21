# Invoice Builder Design Guide

Always use liquid glass. It is the only visual system for every Invoice Builder screen, component, and state, built with [liqui-design](https://github.com/leefanv/liqui-design) (`@liqui-design/glass`, MIT, on Base UI). Translucent surfaces float over a neutral backdrop in a light or a dark theme, with plain language and quiet detail that keep invoice information easy to scan. Use Invoice Builder’s own wordmark, icons, and illustrations.

## Color

Define the glass tokens once, verbatim, in the shared app-shell stylesheet (`packages/nextjs/app-shell/src/styles.css`). Apps never redefine them.

```css
:root { color-scheme: light; --lq-text: rgba(20, 20, 26, 0.92); --lq-text-dim: rgba(20, 20, 26, 0.7); --lq-tint: rgba(255, 255, 255, 0.42); --lq-tint-deep: rgba(255, 255, 255, 0.18); --lq-rim-hi: rgba(20, 20, 26, 0.48); --lq-rim-lo: rgba(20, 20, 26, 0.14); --lq-shadow: 0 24px 60px rgba(20, 20, 26, 0.18), 0 4px 14px rgba(20, 20, 26, 0.1); --lq-highlight: rgba(20, 20, 26, 0.08); --lq-selected: rgba(138, 90, 0, 0.16); --lq-selected-nav: rgba(255, 255, 255, 0.62); --lq-edge: inset 0 1px 0 rgba(255, 255, 255, 0.9); --lq-accent: #8a5a00; }
[data-theme='dark'], .dark { color-scheme: dark; --lq-text: rgba(255, 255, 255, 0.92); --lq-text-dim: rgba(255, 255, 255, 0.68); --lq-tint: rgba(22, 32, 33, 0.46); --lq-tint-deep: rgba(255, 255, 255, 0.06); --lq-rim-hi: rgba(255, 255, 255, 0.42); --lq-rim-lo: rgba(255, 255, 255, 0.08); --lq-shadow: 0 24px 60px rgba(0, 0, 0, 0.7), 0 4px 14px rgba(0, 0, 0, 0.45); --lq-highlight: rgba(255, 255, 255, 0.12); --lq-selected: rgba(229, 192, 123, 0.24); --lq-selected-nav: rgba(229, 192, 123, 0.24); --lq-edge: inset 0 1px 0 rgba(255, 255, 255, 0.16); --lq-accent: #e5c07b; }
```

| Token | Use |
| --- | --- |
| `--lq-text` | Headings, invoice amounts, and body text |
| `--lq-text-dim` | Labels, metadata, and supporting copy |
| `--lq-tint` | Clear glass fill |
| `--lq-surface` | Dense panel fill shared by the list table and the page content wrapper (no extra blur on the wrapper) |
| `--lq-tint-deep` | Far end of the glass tint gradient. Keep it white in both themes: a dark value turns light glass grey |
| `--lq-rim-hi` | Input outlines and other essential control boundaries (at least 3:1) |
| `--lq-rim-lo` | Panel borders, dividers, and the fine line around glass buttons on a panel |
| `--lq-shadow` | Elevation of floating glass cards and overlays |
| `--lq-highlight` | Hover fills and neutral badges |
| `--lq-selected` | Selected tabs, filters, and menu items |
| `--lq-selected-nav` | The current item and selected theme on the nav glass |
| `--lq-edge` | Light top edge of panels |
| `--lq-accent` | Primary buttons, links, and focus rings |
| `--lq-focus-halo` | Soft accent halo around a focused form field, always with an `--lq-accent` border |

Style with `--lq-*` tokens only. Do not introduce another token family or a solid-surface palette.

### Glass materials

Every surface (nav, cards, list tables, forms, fields, tabs, menus) is one of two translucent materials. Both keep a subtle border and let the background image show through.

Light every surface the same way: from the top left, with a faint edge shade and an even hairline. `GlassSurface` sets this, so do not pass `lightAngle`, `edgeShade`, or `hairline` per component. Never draw one glass pane inside another to fill the same shape.

| Material | `GlassSurface` | Fill | Optics | Use |
| --- | --- | --- | --- | --- |
| Clear | `tone="clear"` | `--lq-tint` | About 3 px blur, refracting | Nav, buttons, selected nav item, tab list, theme toggle, menus, and the sign-in card chrome |
| Dense | `tone="dense"` (default) | Light `rgba(255, 255, 255, 0.76)`, dark `rgba(20, 27, 28, 0.78)` | 30 px blur, 22 px radius, no refraction | Tables, forms, metric cards, and any glass bar floating over scrolling text |

- Build surfaces with the `GlassSurface` component from the app shell, a wrapper of liqui-design `LiquiGlass`. Import `@liqui-design/glass` only from shared packages, never from an app.
- Fill inputs, selects, and textareas with `rgba(255, 255, 255, 0.82)` in light and `rgba(8, 12, 13, 0.6)` in dark.
- The application stylesheet declares no `backdrop-filter` blur of its own (no `--ib-blur-dense`). The glass optics come from `GlassSurface` alone; the dense material's frost is a `GlassSurface` property, not a page CSS rule.
- Glass inside the content panel keeps its blur, tint, and rim but does not refract: only the flat panel is behind it.
- A filled accent button hides the glass layers behind it, so no rim shows around the pill.
- Where `backdrop-filter` is unsupported, make the tints denser so text stays readable. Safari and Firefox blur but do not refract, so check readability there.
- With `prefers-reduced-transparency: reduce`, drop the background image and make surfaces opaque. With `prefers-reduced-motion: reduce`, stop sliding animations and transitions.

### Theme modes

- Offer three modes: **System** (the default), **Light**, and **Dark**. System follows `prefers-color-scheme` and tracks later OS changes. Light and Dark override it.
- The shared app shell sets the resolved theme on `<html>` as `data-theme='light'|'dark'`, plus the `dark` class for dark. `:root` holds the light tokens and `[data-theme='dark'], .dark` the dark ones. Apps never set the theme themselves.
- Put a System / Light / Dark liquid glass Toggle Group at the bottom of the left nav, directly above Logout (the last item of the nav column when there is no workspace nav, such as on sign-in and app selection). It is not in the top block under the app switcher, and no separator sits above it. Show no visible **Theme** label; the group is a `radiogroup` named `Theme` (`aria-label`). It is built from `LiquiGlass` around native radios, so it is keyboard operable, marks the selected option with the `--lq-selected-nav` fill, and shows a 3 px `--lq-accent` focus ring.
- Persist the choice in the `ib-theme` cookie (path `/`, one year, `SameSite=Lax`). Cookies ignore ports, so apps on the same host share it. An inline script in the shell applies the theme before first paint, so the wrong theme never flashes. An unknown cookie value means System.
- `body` is transparent. The app shell paints a fixed, viewport-covering background image on `<html>`: `bg-light.jpg` in light and `bg-dark.jpg` in dark (from `packages/nextjs/app-shell/src/assets`), switching with the resolved theme and no reload. A fallback canvas, `#DFE6E4` in light and `#0B1011` in dark, sits under the image while it loads; the image is the only backdrop, with no extra washes, rosettes, or gradients.

### Contrast

Light text (`--lq-text`) is near-black `rgba(20, 20, 26, 0.92)` in the light theme and near-white `rgba(255, 255, 255, 0.92)` in the dark theme (muted `--lq-text-dim` is 0.7 and 0.68 alpha), both at AA contrast on the canvas and on glass. The light accent `#8A5A00` is for links, focus rings, and filled buttons with white text (`#FFFFFF`); the dark accent `#E5C07B` takes dark text (`#14141A`). Hover on the accent is `#6F4800` in light and the accent mixed 25% toward white in dark. Error text on glass is `#B3261E` in light and `#FF8F86` in dark. Keep status colors self-contained: Success `#176244` on `#E9F6EF`, Warning `#80510C` on `#FFF4DB`, Critical `#9B2637` on `#FCECEF`. Pair status colors with visible labels such as **Paid**, **Overdue**, and **Draft**. Keep the accent focus ring visible across surfaces in both themes, including on filled controls.

## Typography and spacing

Use Montserrat for headings, body text, and controls, with the system sans-serif stack as a fallback. Start with 14 px body text, 14 px labels, and 28–32 px page titles. Use tabular numerals and right-align monetary columns. Show currency codes where symbols could be ambiguous, such as `USD 1,250.00` and `SGD 1,250.00`.

Use a 4 px spacing base, with 8 px between related controls, 16 px within compact sections, and 24–32 px between sections. Use 12 px corners on glass inputs, a capsule (fully rounded) on every button, tab, and 44 px glass control, 22 px on dense content panels, and 32 px on the floating nav and the content wrapper. Primary buttons are filled with `--lq-accent` and a light top edge; keep one primary action per step. Use `--lq-shadow` for floating glass surfaces.

## App shell and invoice workspace

- Use an admin-panel layout: a full-height, sticky left nav column holds the brand and app switcher at its top, then the workspace items Customer and Invoice. The Theme toggle and Logout are pinned to the bottom of the nav column, toggle first, and below 768 px the toggle stays right before Logout, which stays the last item of the stacked nav. There is no top header bar. Main fills the remaining width and height. The nav column is a clear glass surface that floats 16 px from the window edges with a 32 px radius, in both themes. Below 768 px the nav stacks above main as a static block with the same 16 px inset.
- Render every clickable left-nav item (Customer, Invoice, Logout) as a liquid glass Button: the shared `GlassButton` from `@invoice-builder/nextjs-app-shell`, a `LiquiGlass` surface (`@liqui-design/glass`) around a real `<a>` for links or a `<button type="submit">` for Logout. Logout shows the shared default avatar (a generic user-silhouette SVG from the app shell, coloured with `--lq-text`) before its label; the avatar is decorative (`aria-hidden`), so the button's accessible name stays **Logout**. Never use plain link or text-button styling. Colour comes from `--lq-*` tokens only: `--lq-text` label, `--lq-highlight` fill for hover, `--lq-selected-nav` fill for the current page (`aria-current="page"`, bold), and a 3 px `--lq-accent` focus ring. Items stay at least 44 px tall and keep their 4.5:1 text contrast over the glass nav in light and dark.
- Show a breadcrumb at the top of main on every authenticated page with the shared `Breadcrumbs` from `@invoice-builder/nextjs-app-shell`; never on login, register, select-app or portal pages. It is a `<nav aria-label="Breadcrumb">` with an `<ol>`, rooted at Dashboard, inside the shared liquid glass toolbar (`GlassToolbar`, a clear `GlassSurface`), a capsule only as wide as the trail. Ancestor crumbs are links (at least 44 px tall hit area, `--lq-accent` text, 3 px `--lq-accent` focus ring); the last crumb is plain `--lq-text` text, bold, with `aria-current="page"`. Dynamic segments read "Details". Segments with no page of their own (such as `/invoices` and invoice ids) are omitted.
- Keep the app switcher in the same place across all six apps. Show the active app in the shell and make its selected state clear to screen readers. Switching changes the invoice workspace to the destination app.
- Select the app in the left nav with the shared liquid glass Select from `@invoice-builder/nextjs-app-shell` (glass trigger and glass popup, selected app marked, 3 px accent focus ring, keyboard operable), never a per-app picker.
- Give invoice lists a clear title and a primary action such as **New invoice**. Keep status, customer, due date, currency, and amount easy to scan. On smaller screens, preserve those fields in the summary or a clearly labeled details view.
- Group invoice editing into customer details, dates, line items, and totals. On wide screens, place the preview or totals beside the form. On smaller screens, stack sections in reading order and keep totals near the final actions.
- Render every input, select, and textarea in the customer and invoice forms with the shared `GlassInput`, `GlassSelect`, and `GlassTextarea` from `@invoice-builder/nextjs-app-shell`: a `LiquiGlass` surface around the real native control, at least 44 px tall, with no focus outline: focus shows as a 1 px `--lq-accent` border (at least 3:1 in both themes) inside the soft 3 px `--lq-focus-halo` on the glass field (`:focus-within`), and an outline in the error text color marks an invalid field. Render form buttons with `GlassButton`. The form itself is a dense glass container with a 22 px radius and a `--lq-rim-lo` border. A form that only holds an action button, such as **Archive**, has no container: place it in an `ib-detail-actions` row of unfilled glass buttons. Never copy these components or their styles into an app.
- Render every button in the apps and shared packages with `GlassButton`, keeping its native `type`, disabled state and accessible name. Only shared glass primitives that wrap a native button by design (`GlassTabs`, the app selection tile) keep a plain `<button>`.
- Use one primary action per step. Choose precise labels such as **Save draft**, **Send invoice**, or **Mark as paid**. Place errors beside the relevant field, keep entered values available after validation errors, and explain how to recover.
- Keep printed and exported invoices legible in grayscale. Give the invoice number, due date, currency, amount due, and payment details clear visual hierarchy.

## List tables

- Render a list as one compact boxed unit with the shared `ListTable` from `@invoice-builder/nextjs-app-shell`. Title, actions, search or filter, and the data table all sit inside one bounded `--lq-*` glass container: a 1 px `--lq-rim-lo` border, a 22 px radius, and the dense glass surface. Do not scatter these pieces over the page.
- Order inside the box: a header row with the title at the start and the actions at the end; a toolbar row with one labelled full-text search box and secondary toggles; then the table or its empty state. Separate rows with 1 px `--lq-rim-lo` hairlines. The box has one `h1`.
- Every data table puts its action links (for example **New customer**) in the shared glass action toolbar: pass `ToolbarLink` items as `ListTable` `actions` and `ListTable` renders them in the `ActionToolbar` from `@invoice-builder/nextjs-app-shell`. Never hand-roll action links beside the title. The action toolbar is a `role="toolbar"` named "<title> actions", with roving focus (arrow keys, Home, End), and a 1 px `--lq-rim-lo` border. It is separate from the search and filter "toolbar row". Mark the one primary action with `ToolbarLink primary`: it is filled with `--lq-accent`, and the Search button beside it stays an unfilled glass button.
- Put one-click filters in the toolbar row as `GlassButton` links with counts, such as **Late payers (2)**, and mark the active one with `current`. When a search or filter narrows the list, show a summary line above the table (`Showing 2 of 10 · Late payers`) with a **Clear filters** link. Searching keeps the active filters.
- Colour links in a list with `--lq-accent`. Right-align amount columns with `SortableHeader numeric` and the `ib-num` cell class, and show the currency code.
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
- The selected tab uses the `--lq-selected` fill and bold text, every tab is at least 44 px tall and shows a 3 px `--lq-accent` focus ring.
- Keep inactive panels mounted and hidden so one form still submits their fields. The edit customer page keeps its identity fields above five tabs: Invoice, Recurring Invoice, Notes, Tags, Payment behaviour. After a rejected save, open the first tab that holds a field error.

## Drawer

- Open secondary forms that belong to the current page, such as adding a customer from the invoice form, in the shared `GlassDrawer` from `@invoice-builder/nextjs-app-shell`: a dense glass panel (`GlassSurface`) that slides in from the inline-end edge over a scrim, with a `--lq-shadow` and a `--ib-control-border` rim. Render it beside, not inside, a form.
- It is a modal dialog: `role="dialog"`, `aria-modal="true"` and `aria-labelledby` pointing to its visible title, plus a visible Close button. Focus moves into it when it opens and stays inside it; Escape, Close and a click on the scrim close it, and focus returns to the control that opened it.
- Use `--lq-*`/`--ib-*` tokens only. Run the slide animation only when `prefers-reduced-motion` is not `reduce`.
