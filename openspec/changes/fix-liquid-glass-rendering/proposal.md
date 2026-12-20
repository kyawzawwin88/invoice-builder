## Why

The glass reads as grey bevelled boxes. The library's default edge shade draws near-black brackets on small controls, the light tint fades to black, the nav draws a second pane that stops halfway down, filled buttons show a stray rim, and some links use the browser's blue.

## What Changes

- Light every `GlassSurface` from the top left with a faint edge shade and an even hairline.
- Keep the glass tint white, and mark selection with `--lq-selected` and `--lq-selected-nav` instead of grey.
- Draw the nav as one pane, with Logout at the bottom of the column.
- Use capsules for buttons, tabs, the toggle and the breadcrumb, and soft `--lq-rim-lo` borders on panels. Inputs keep their 3:1 outline.
- Put the customer Edit, Archive and Delete actions in one row of glass buttons, and colour plain content links with `--lq-accent`.

## Impact

- `packages/nextjs/app-shell`, the customer detail view and `DESIGN.md`. All six apps share these styles.
