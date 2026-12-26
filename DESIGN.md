# Invoice Builder Design Guide

Always use liquid glass. It is the only visual system for every Invoice Builder screen, component, and state: the default components and default theme of [liqui-design](https://github.com/leefanv/liqui-design) (`@liqui-design/glass`, MIT, on Base UI). Keep plain language and quiet detail so invoice information stays easy to scan. Use Invoice Builder’s own wordmark, icons, and illustrations.

## Color

Use the default liqui theme, with only the exceptions listed under Exceptions. The shared app-shell stylesheet (`packages/nextjs/app-shell/src/styles.css`) imports the library's own `@liqui-design/glass/tokens.css`. Never redefine a `--lq-*` token, in the app shell or in an app; the only exception is the reduced-transparency rule below.

| Token | Use |
| --- | --- |
| `--lq-text` | Headings, invoice amounts, and body text |
| `--lq-text-dim` | Labels, metadata, and supporting copy |
| `--lq-control`, `--lq-control-rim` | Flat cards, tables and dividers inside the content glass |
| `--lq-highlight` | Neutral tags and hover fills |
| `--lq-accent` | Primary buttons, current items, and their focus rings; never links or form-field focus |
| `--lq-danger`, `--lq-danger-text` | Destructive buttons and error text |

We have three tokens of our own. Do not add more.

| Token | Use |
| --- | --- |
| `--ib-canvas` | The solid colour behind the background photo while it loads |
| `--ib-field-focus` | The focus ring of inputs, selects and textareas |
| `--ib-neutral` | The fill of `GlassButton variant="neutral"` |

### Exceptions

- **Field focus ring.** Inputs, selects and textareas get a grey ring instead of the blue accent glow. It uses the library's own Graphite preset: `#22262c` at 70% in light, `#eceef1` at 80% in dark. The Graphite accents were too faint over the photo. Measured on the customer form and the customer search box, the ring is at least 3:1 against what it covers. The `Glass*` field components set it; the copies in `src/liqui` stay unchanged.
- **Sign-in, registration and invoice form buttons.** They use `variant="neutral"`, the accent button filled with the Graphite accent `#5b6472` in both modes. White text on it is 6:1. All other primary buttons stay blue.

### Components

- The liqui components in `packages/nextjs/app-shell/src/liqui` are copies of the library's registry source, unchanged except for import paths and unused exports. Do not restyle them. To upgrade, copy the newer registry source over them.
- The `Glass*` components around them only add behaviour: real links and submit buttons, server-side error states, labels, and mounted tab panels. Screens use the `Glass*` components, never `src/liqui` or `@liqui-design/glass` directly.
- Tailwind compiles the component classes and scans only the app-shell package. Do not use Tailwind classes in apps or other packages.
- liqui has no textarea, card, table, badge, breadcrumb, or text link. Those use its default tokens with layout CSS in `src/styles/`.
- Do not put a glass surface inside another one to make a card: inside the content glass use the flat `--lq-control` surface.
- With `prefers-reduced-transparency: reduce`, drop the background image and make surfaces opaque. With `prefers-reduced-motion: reduce`, stop animations and transitions.

### Theme modes

- Offer three modes: **System** (the default), **Light**, and **Dark**. System follows `prefers-color-scheme` and tracks later OS changes. Light and Dark override it.
- The shared app shell sets the resolved theme on `<html>` as `data-theme='light'|'dark'`, plus the `dark` class for dark. Apps never set the theme themselves.
- Put the System / Light / Dark liqui Toggle Group at the bottom of the left nav, directly above Logout (the last item of the nav column when there is no workspace nav, such as on app selection; the sign-in and registration pages have no left nav and show only a centered panel as tall as its form and the language choice). No separator sits above it. Show no visible **Theme** label; the group is named `Theme` with `aria-label`. One option is always on.
- Persist the choice in the `ib-theme` cookie (path `/`, one year, `SameSite=Lax`). Cookies ignore ports, so apps on the same host share it. An inline script in the shell applies the theme before first paint, so the wrong theme never flashes. An unknown cookie value means System.
- The app shell paints a fixed background photo on `<html>`: `bg-light.jpg` in light and `bg-dark.jpg` in dark, over the `--ib-canvas` colour. It is the only backdrop.

### Language

- Offer **English** (the default) and **မြန်မာ** (Burmese) with the shared `LanguageToggle`, a default liqui Toggle Group named `Language` with `aria-label`. Each option is written in its own language with a matching `lang` attribute. One option is always on.
- It sits directly above the Theme toggle in the left nav, and under the form on the sign-in and registration pages, so it is reachable before sign-in.
- The choice is stored in the `ib-lang` cookie (path `/`, one year, `SameSite=Lax`). The server reads it, renders in that language and sets `<html lang>`.

### Contrast

The default theme does not meet WCAG 2.2 AA everywhere. This is an accepted product decision. Measured on white: white text on the accent is 3.52:1 and dim text 3.98:1 (AA needs 4.5:1), and the accent focus glow on buttons is 1.87:1 (AA needs 3:1). The light input rim is white and nearly invisible on a light backdrop. Do not fix these per component; a change belongs in the theme decision.

There is one exception, in dark mode only: the shell puts a tint of 25% `--ib-canvas` behind the whole page content, and lists, details, totals and empty states drop their light fill there. Links over the bright part of the photo were hard to read without it. Light mode stays pure default.

Keep status colors self-contained: Success `#176244` on `#E9F6EF`, Warning `#80510C` on `#FFF4DB`, Critical `#9B2637` on `#FCECEF`. Pair status colors with visible labels such as **Paid**, **Overdue**, and **Draft**.

## Typography and spacing

Use Montserrat for headings, body text, and controls, with the system sans-serif stack as a fallback. Montserrat has no Myanmar script, so a Burmese page adds Noto Sans Myanmar after it, with looser line height. An English page does not download it. Start with 14 px body text and 28–32 px page titles; controls and labels keep liqui's 13 px. Use tabular numerals and right-align monetary columns. Show currency codes where symbols could be ambiguous, such as `USD 1,250.00` and `SGD 1,250.00`.

Use a 4 px spacing base, with 8 px between related controls, 16 px within compact sections, and 24–32 px between sections. Control sizes, corners and shadows are the library's own. Use 16 px corners on flat cards. Keep one accent-filled primary action per step.

## App shell and invoice workspace

- Use an admin-panel layout: a full-height, sticky left nav column holds the brand and app switcher at its top, then the workspace items Customer and Invoice. The Theme toggle and Logout are pinned to the bottom of the nav column, toggle first, and below 768 px the toggle stays right before Logout, which stays the last item of the stacked nav. There is no top header bar. Main fills the remaining width and height. The nav column is a glass surface that floats 16 px from the window edges. Below 768 px the nav stacks above main as a static block with the same 16 px inset.
- Render every clickable left-nav item (Customer, Invoice, Logout) as a full-width `GlassButton` with `block`: a real `<a>` for links and a `<button type="submit">` for Logout. The current page is filled with the accent and has `aria-current="page"`. Logout shows the shared default avatar before its label; the avatar is decorative (`aria-hidden`), so the button's accessible name stays **Logout**.
- Show a breadcrumb at the top of main on every authenticated page with the shared `Breadcrumbs` from `@invoice-builder/nextjs-app-shell`; never on login, register, select-app or portal pages. It is a `<nav aria-label="Breadcrumb">` with an `<ol>`, rooted at Dashboard, on a glass strip only as wide as the trail. Ancestor crumbs are links in the text colour, underlined on hover; the last crumb is bold text with `aria-current="page"`. Dynamic segments read "Details".
- Keep the app switcher in the same place across all six apps. Show the active app in the shell and make its selected state clear to screen readers. Switching changes the invoice workspace to the destination app.
- Select the app in the left nav with the shared `AppSwitcher` (the default liqui Select), never a per-app picker.
- Give invoice lists a clear title and a primary action such as **New invoice**. Keep status, customer, due date, currency, and amount easy to scan. On smaller screens, preserve those fields in the summary or a clearly labeled details view.
- Group invoice editing into flat cards: **From** (the seller) at full width, then **Bill to** and **Invoice details** side by side, then **Line items** at full width with the totals under the Amount column, then the actions at the end. The form adapts to its own width: cards stack in reading order and totals stay near the final actions.
- Show line items as one table (`ib-line-items`): Description, Qty, Unit price with the currency mark, and the read-only Amount, with numbers right-aligned. Name columns once in the header and give each field an `aria-label` such as **Quantity 2**. Put a row's errors under the row at full width. Enter moves down the column and adds a row after the last one; it never submits. On narrow forms a row becomes the description, then quantity, price and amount on one line.
- Render every input, select, textarea and checkbox with the shared `GlassInput`, `GlassSelect`, `GlassTextarea` and `GlassCheckbox` from `@invoice-builder/nextjs-app-shell`. `GlassSelect` takes its `label` and `options` as props and submits through a hidden input. Pass `aria-invalid` for a server-side error and the control draws its own ring. Forms have no container of their own. Place a form that only holds an action button, such as **Archive**, in an `ib-detail-actions` row. Never copy these components or their styles into an app.
- Render every button with `GlassButton`, keeping its native `type`, disabled state and accessible name. Submit buttons default to the accent; pass `variant="glass"` for a secondary submit and `variant="danger"` for a destructive one. Only the app selection tile, `ListDetail` rows, `ib-text-button` and `ib-icon-button` (a repeated row action, always with an `aria-label`) keep a plain `<button>`.
- Use one primary action per step. Choose precise labels such as **Save draft**, **Send invoice**, or **Mark as paid**. Place errors beside the relevant field, keep entered values available after validation errors, and explain how to recover.
- On a saved draft, show what still blocks issuing beside the fields, and as a **Before you can issue** list on the detail page. Never block saving for it.
- Keep printed and exported invoices legible in grayscale. Give the invoice number, due date, currency, amount due, and payment details clear visual hierarchy.

## List tables

- Render a list as one compact boxed unit with the shared `ListTable` from `@invoice-builder/nextjs-app-shell`. Title, actions, search or filter, and the data table all sit inside one bounded card on the flat `--lq-control` surface. Do not scatter these pieces over the page.
- Order inside the box: a header row with the title at the start and the actions at the end; a toolbar row with one full-text search box with no visible label (its accessible name is "Search <items>"), and secondary toggles; then the table or its empty state. Separate rows with 1 px `--lq-control-rim` hairlines. The box has one `h1`.
- Every data table puts its action links (for example **New customer**) in the shared glass action toolbar: pass `ToolbarLink` items as `ListTable` `actions` and `ListTable` renders them in the `ActionToolbar` from `@invoice-builder/nextjs-app-shell`. Never hand-roll action links beside the title. The action toolbar is a `role="toolbar"` named "<title> actions", with roving focus (arrow keys, Home, End). It is separate from the search and filter "toolbar row". Mark the one primary action with `ToolbarLink primary`: it is filled with `--lq-accent`, and the Search button stays an unfilled glass button.
- Put one-click filters in the toolbar row as `GlassButton` links with counts, such as **Late payers (2)**, and mark the active one with `current`. When a search or filter narrows the list, show a summary line above the table (`Showing 2 of 10 · Late payers`) with a **Clear filters** link. Searching keeps the active filters.
- Colour every text link with `--lq-text`, never the accent, and keep it underlined so it still reads as a link. A minor action beside a field that opens something in place, such as **Add new customer**, is a `<button>` with `ib-text-button`, which looks the same. Right-align amount columns with `SortableHeader numeric` and the `ib-num` cell class, and show the currency code.
- Use compact row density: 8 px vertical and 16 px horizontal cell padding, no border under the last row, and a muted bold header row. Keep `th scope` and a visually hidden caption. Sort through the column headers, not a separate sort bar: render sortable columns with `SortableHeader` (a link inside the `th`), and show the direction icon in the sorted header's own cell, aligned to the end, with `aria-sort` and a visually hidden direction on the sorted column only.
- Below 640 px, stack each row as a labelled card (`data-label`) inside the same box. Header and toolbar rows wrap, and actions wrap under the title. Keep the header row visible as a wrapping "Sort by" bar holding the sortable headers (links and the active direction icon, touch-sized targets); only headers without a sort link are hidden. A table with no sortable header keeps its whole header row hidden.
- Accessibility: the container is a labelled region named by its title. The search box carries its name in `aria-label` (the placeholder says what to type), so no label text repeats above it. The search box has the grey field focus ring; every other control keeps the library's.

## Section with figures, a list and a status card

The customer's Invoices tab is the model for a section inside a page or tab:

- `ib-section-head` holds the `h2` and the one primary action, a `GlassButton` link with `variant="accent"`. When the list is empty, the action moves into the empty state, so it never shows twice.
- `ib-totals ib-totals--strip` shows up to four figures in one row, two by two below 640 px. Show each figure once per page. Mark a figure that needs action with `ib-total--critical` and put the count in its label, such as **Overdue (2)**, so colour is not the only sign.
- Give a table row `ib-row-link` when the row has one destination: its first link then covers the whole row. Use a menu instead only when there are two or more actions.
- `ib-card ib-action-card` holds one status line and one row of actions. The badge and its sentence share a line, buttons wrap on phones, and one button is primary. Keep email addresses in the text, not in button labels.

## Menu

- When one small item has a few actions, such as a customer's tag, use the shared `GlassMenu` from `@invoice-builder/nextjs-app-shell`: the default liqui Menu opened from a small `GlassButton`-style button. Enter and Space open it, arrow keys move, Escape closes it and returns focus to the button.
- Give items short verbs, such as **Filter customers** and **Remove**. Pass `href` for navigation so the item is a real link, and `variant="danger"` for an item that removes something.
- Group a tab with two topics, such as **Payment behaviour**, into one `ib-card ib-panel` per topic: a title line with its status badge, then flat content. Show missing history as progress ("1 of 3 paid invoices needed"), not as an error. Offer only the actions the state allows. An action that switches something off is an `ib-text-button--danger` that asks first.
- For an item the user can remove, use `RemovableItemMenu`: it adds **Remove** as the last choice and sends the removal as a form. Show `RemovedToast` once the item is gone; it confirms the removal and offers **Undo**.

## Toast

- Report the result of an action that happens in the background, such as a finished or failed CSV export, with the shared `Toast` from `@invoice-builder/nextjs-app-shell`. It is a `GlassSurface` fixed to the bottom end of the screen and rendered in a portal on `document.body`, so it never sits inside a toolbar or other glass, styled with `--lq-*` tokens only: an `--lq-accent` bar for `tone="success"`, an `--lq-danger` bar for `tone="error"`.
- Success is `role="status"` (polite); error is `role="alert"` (immediate). Write the message in plain words and, for an error, say what to do next.
- It dismisses itself after 6 seconds (`duration` changes it) and has a **Dismiss** button with a visible focus ring. The owner renders it while it has a result and stops rendering it in `onDismiss`. It has no motion of its own, and its button fade is off under `prefers-reduced-motion`.
- For a change that is easy to reverse, such as removing a tag, act at once without a confirm step and pass `action={{ label: "Undo", onClick }}`.
- A control that starts the action is disabled and `aria-busy` while the work runs, with an `aria-hidden` spinner inside the button (`ToolbarButton loading`, owned by app-shell; apps use no Tailwind classes for it); its accessible name does not change. Re-enable it when the work finishes or fails.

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

- Target WCAG 2.2 AA except for the color contrast the default theme gives up (see Contrast). Verify keyboard navigation, focus order, visible focus, and layouts at 200% zoom.
- Give icon-only controls accessible names and label fields explicitly. Announce save, send, and validation outcomes to assistive technology.
- Write in plain language and name the action or state directly. Use established billing terms where they help users reconcile amounts and dates.

## Tabs

- Group long edit forms with the shared `GlassTabs` from `@invoice-builder/nextjs-app-shell` (the default liqui Tabs). It follows the WAI-ARIA tabs pattern (`tablist`, `tab`, `tabpanel`, `aria-selected`, `aria-controls`, `aria-labelledby`), keeps one tab in the tab order, and moves with Left, Right, Home and End.
- Keep inactive panels mounted and hidden so one form still submits their fields. After a rejected save, open the first tab that holds a field error.

## List beside a form

- For a short list whose items are edited in place, such as a customer's contacts and notes, use the shared `ListDetail` from `@invoice-builder/nextjs-app-shell`: the list on the left, one form on the right. Below 768 px the form goes under the list, and editing an item moves focus and scroll to the form.
- Each row is a plain `<button>` on the flat `--lq-control` surface. It opens a menu with **Edit**, which fills the form, and **Remove**, which removes the item and offers **Undo**. When a removal cannot be undone, such as a recurring invoice, pass `removeQuestion` instead of `restore`: it asks first. The form has no Remove button. The selected row has a 2 px accent ring and `aria-current="true"`. A **New …** button above the list goes back to the blank form; with no items, show the empty text and the blank form only.
- The selection lives in the URL (`?tab=contacts&contact=<id>`), so refresh and Back keep it. Ask before discarding unsaved changes when the user edits or removes an item. Refresh the list after a save.

## Drawer

- Open secondary forms that belong to the current page, such as adding a customer from the invoice form, in the shared `GlassDrawer` from `@invoice-builder/nextjs-app-shell`: the default liqui Drawer from the right edge, as wide as the screen on phones. Render it beside, not inside, a form.
- Edit a record from its own detail page in a drawer, as **Edit** on a customer does. Show only the fields of that record; what has its own tab stays there. Keep the open drawer in the URL (`?edit=1`), ask before discarding unsaved changes, and after a save close it, refresh the page behind it and confirm with a `Toast`. When the drawer can open from a link, pass `returnFocus`.
- Controls inside the drawer keep their glass look but not their own backdrop filter: many of them on top of the drawer's filter made Chromium leave fields blank. This is the one change to the default glass.
- It is a modal dialog: `role="dialog"` named by its visible title, plus a visible Close button. Focus moves into it when it opens and stays inside it; Escape, Close, a swipe and a click on the scrim close it, and focus returns to the control that opened it.
