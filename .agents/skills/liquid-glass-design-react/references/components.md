# Components

Source: <https://liqui.design/docs/components>

**Thirty-seven components**, most of them a `LiquiGlass` surface with a **Base UI** primitive driving it. A few deliberately are not glass, and their pages say why:

- **Separator** — one pixel wide, no room for a bezel.
- **Fieldset** — would only be a lens for the lenses inside it to bend.

Every tile in the docs sits in a `LiquiBackdrop`, so it refracts in Safari and Firefox too. A popup a tile opens **portals out of it and frosts there**.

---

## Install

Any single one is one command; the first one you add brings the glass design tokens with it:

```bash
npx shadcn@latest add https://liqui.design/r/button.json
```

Component page URL: `https://liqui.design/docs/components/<slug>`
Registry item URL: `https://liqui.design/r/<slug>.json`
Slugs are the kebab-case name (`alert-dialog`, `radio-group`, `otp-field`, `tab-bar`, …).

---

## The set (as listed on the directory)

The prose says thirty-seven; the rendered directory yields the 38 tiles below. Confirm a slug against `https://liqui.design/docs/components/<slug>` before relying on it.

| Component | Note |
|-----------|------|
| Accordion | Collapsible panels, each item its own resizing glass surface |
| Alert Dialog | |
| Autocomplete | |
| Avatar | |
| Button | Default variant glass; `accent` and `danger` are solid |
| Checkbox | Solid control — `--lq-control`, `--lq-accent` when on |
| Checkbox Group | |
| Collapsible | |
| Combobox | |
| Context Menu | |
| Dialog | |
| Drawer | |
| Field | |
| Fieldset | **Not glass** |
| Form | |
| Input | |
| Menu | |
| Menubar | |
| Meter | |
| Navigation Menu | |
| Number Field | |
| OTP Field | |
| Popover | |
| Preview Card | |
| Progress | |
| Radio Group | Solid control |
| Scroll Area | |
| Select | |
| Separator | **Not glass** |
| Slider | Reads the lighting dials (glass 0.6+) |
| Switch | Solid control; reads the lighting dials (glass 0.6+) |
| Tab Bar | Reads the lighting dials (glass 0.6+) |
| Tabs | |
| Toast | |
| Toggle | Solid control |
| Toggle Group | |
| Toolbar | |
| Tooltip | |

---

## How the material is built (from the directory's own notes)

- **Displacement map** — a signed distance field gives every pixel its depth into the bezel; a **per-profile lookup table** turns that depth into how far the backdrop is displaced there.
- **Snell** — the surface slope gives the incident angle; **n = 1.5** gives the bend.
- **Cache** — maps are keyed on size and held in a **48-entry LRU**, so a popup reopening at the same width costs a lookup rather than a canvas render.
- **Specular** — a key light toward the top left, a dimmer counter-light opposite it.
- **Tint** — a gradient between two tokens, which is what lets **state be a retint**.
- **Frost** — blur and tint with no filter behind them: the degradation tier.
- **Bezel** — a fraction of the box, which is why **small components need small numbers**.
