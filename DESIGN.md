# Design

The Peptide Tracker is a dosing instrument, not a wellness feed. It reads like a calibrated syringe barrel: exact numbers first, and every progress bar is a graduated scale. All tokens live at the top of `src/index.css`.

## Scene

One person, on an iPhone, often in low light: first thing in the morning, or at injection time in a bathroom. That's why the theme is dark: near-black ground, bright meaningful color, nothing glaring.

## Color

Restrained strategy: tinted neutrals plus one accent; status hues appear only when something needs attention.

| Token | Value | Job |
|---|---|---|
| `--bg` | `#0a0e0d` | Ground, near-black with a faint green cast. Also the theme color in the manifest and `<meta name="theme-color">`. |
| `--surface` | `#121816` | Cards, sheets |
| `--surface-2` | `#1a2220` | Inputs, notices, nested surfaces |
| `--line` / `--line-strong` | `#24302c` / `#33413c` | Hairlines that separate surfaces (no drop shadows on cards) |
| `--text` / `--muted` / `--faint` | `#e9efed` / `#93a19c` / `#7d8b86` | Text tiers. `--faint` is for non-essential text only (disclaimer, inactive tabs). |
| `--accent` | `#4dd8b4` (mint) | Primary actions, the active tab, the number you act on, scale fills. Text on the accent is `--accent-ink` `#032a20`. |
| `--ok` / `--warn` / `--bad` | `#a3dd5c` / `#f2c14e` / `#ff7366` | Status only: fresh/clear, expiring/close, expired/too soon. Lime, not mint, so "good" never reads as "tap me". |

Rules:
- Status color is a 7px dot beside plain text (`.status`, `.recon-status`, `.notice`), never a filled pill or a colored banner.
- No one-sided colored borders on cards; no gradients on text; no glows.

## Type

- **Display / numerals:** Archivo, self-hosted variable font (`src/assets/fonts/archivo-var-latin.woff2`, weight 100–900, width 62–125%), precached by the service worker. Screen titles at width 88%, 2rem, 700. Card titles at 92%. The dose readout at 78% width, 3.1rem, 700, in mint.
- **Body:** the system stack (`-apple-system…`), so it feels native on iOS.
- Every number that can change uses tabular figures (`font-variant-numeric: tabular-nums`; inherited by buttons and inputs, plus the `.num` utility).
- Labels are sentence case, never uppercase tracked eyebrows.

## Signature: the graduation scale

`.scale` (and the legacy `.cycle-bar`) draws a progress track as a syringe barrel: a 6px mint fill sitting on a baseline, with minor ticks every 10% and taller ticks at each quarter, drawn in CSS gradients over the fill. Rest phases fill in `--faint`. Use it for any "how far along" value: cycle day, vial age, goal progress.

## Components

- **Top bar:** iOS-style large title on the ground (no bar color), with a 44pt icon button at the right (settings). Sticky, respects the top safe area.
- **Tab bar:** drawn line icons (`src/components/Icon.jsx`: 24px grid, 1.8 stroke, round caps) plus small labels. Inactive tabs are `--faint`, the active tab is mint. Translucent ground with a backdrop blur and a hairline on top. Pads for the home indicator.
- **Cards:** `--surface`, 1px `--line` border, 16px radius, 18px padding.
- **Grouped lists:** rows inside one card, separated by hairlines (`.today-inactive`).
- **Buttons:** primary is mint, 44px+ tall, 11px radius, presses to 98% scale. Secondary is `--surface-2` with a strong hairline. Link buttons are mint text at 44px tap height. Destructive confirm is solid coral.
- **Inputs:** `--surface-2`, 44px tall, mint caret and focus ring.
- **Sheet:** bottom sheet with a grabber, 22px top radius, slides up with an exponential ease-out (0.42s); the backdrop fades in. Closes on backdrop tap or Escape.
- **Notices:** `.notice` / `.today-recon-warn` / `.sites-warning`: a status dot, then a sentence, on `--surface-2`.

## Motion

One easing everywhere, `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`. Motion is limited to the sheet's entrance, button press feedback, and scale fills easing to their width. `prefers-reduced-motion` turns transitions off.

## Platform details

- Hover styles live inside `@media (hover: hover)`, because iOS keeps `:hover` stuck after a tap.
- Tap highlight is removed; buttons are unselectable; `overscroll-behavior-y: none`.
- Focus rings use `:focus-visible` in mint; text selection is mint-tinted.
