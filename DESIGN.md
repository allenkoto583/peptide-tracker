# Design

The Peptide Tracker is a soft instrument: the numbers are exact, the shapes are friendly. It keeps a dosing tool's precision (units to draw at hero size, tabular figures, a scale on every "how far along" value) but wears it in rounded, lifted, pill-shaped forms closer to MyFitnessPal than to lab equipment. All tokens live at the top of `src/index.css`.

## Scene

One person, on an iPhone, often in low light: first thing in the morning, or at injection time in a bathroom. That's why the theme is dark: a deep navy ground (lifted from the app's first look), bright meaningful color, nothing glaring. Navy rather than black keeps it friendly and lets cards read as soft layers.

## Colors

Restrained strategy: tinted neutrals plus one accent; status hues appear only when something needs attention.

| Token | Value | Job |
|---|---|---|
| `--bg` | `#111b30` | Ground, deep navy. Also the theme color in the manifest and `<meta name="theme-color">`. |
| `--surface` | `#1b2844` | Cards, sheets, grouped lists, the search field |
| `--surface-2` | `#25345a` | Inputs, scale tracks, nested areas |
| `--line` / `--line-strong` | `#2c3c62` / `#3d5080` | Row separators inside grouped lists; outlines only where needed (day chips) |
| `--text` / `--muted` / `--faint` | `#f2f6fc` / `#aab8d0` / `#94a3bf` | Text tiers. `--faint` is for non-essential text only (disclaimer, inactive tabs, placeholders). Lowest checked pair: faint on surface-2, 4.8:1. |
| `--accent` | `#5ce6c2` (mint) | Primary actions, the active tab, the number you act on, scale fills. Text on the accent is `--accent-ink` `#032a20` (10:1). `--accent-soft` (14% mint) fills secondary buttons and the active tab capsule. |
| `--ok` / `--warn` / `--bad` | `#b4ec74` / `#f7cc5e` / `#ff8577` | Status only: fresh/clear, expiring/close, expired/too soon. Lime, not mint, so "good" never reads as "tap me". |

Rules:
- Status is a dot plus a label on a 14% tint of the same hue (`.status`, `.recon-status`). Warnings (`.notice`, `.today-recon-warn`, `.sites-warning`) are a sentence with a dot, on a 9% status tint over `--surface-2`.
- No one-sided colored borders; no gradient text; no glows (zero-offset colored halos).

## Shape and depth

- Radii: cards and grouped lists `--radius` 24px; inputs, notices and inner panels `--radius-sm` 16px; buttons, chips, segmented controls, status labels and the search field are full pills (`--radius-pill`). Sheets have 28px top corners.
- Cards have no border. They lift with `--lift`: a faint top highlight plus a long, low, offset shadow. The primary button carries a soft mint drop shadow (offset and blurred, not a halo).

## Typography

- **Display / numerals:** Nunito, self-hosted variable font (`src/assets/fonts/nunito-var-latin.woff2`, weight 200–1000), precached by the service worker; `ui-rounded` (SF Pro Rounded) is the fallback. Screen titles 2.1rem at 850. Card and section titles 1.15–1.35rem at 800–850. The dose readout 3.3rem at 900, in mint.
- **Body:** the system stack (`-apple-system…`), so it feels native on iOS.
- Every number that can change uses tabular figures (`font-variant-numeric: tabular-nums`; inherited by buttons and inputs, plus the `.num` utility).
- Labels are sentence case, never uppercase tracked eyebrows. Dates read "Nov 16", never "2026-11-16" (`src/lib/format.js`).

## Signature: the syringe scale

`.scale` and `.cycle-bar` are 10px rounded capsules on `--surface-2` with a mint fill. Thin notches at 25 / 50 / 75% cut through the fill, a quiet echo of a syringe barrel's graduations. Rest phases fill in `--faint`. Use it for any "how far along" value: cycle day, vial age, goal progress.

## Components

- **Today summary** (`src/components/TodaySummary.jsx`): a hero card with a mint progress ring (doses done of doses due; a check when all are logged), the headline ("1 to go" / "All logged" / "Rest day") and what's next, then a Monday-first week strip (mint filled circle with a check on days with a logged dose, a mint outline on today, outlined circles for days ahead). Below it two glance tiles side by side: Last dose and Next site (the most rested site). Inspired by how GLP-1 trackers put the day's status above the dose list.
- **Top bar:** large title on the ground, gear button (44pt) at the right. Sticky; once content scrolls beneath it, it gains a blur and a hairline.
- **Tab bar:** drawn line icons (`src/components/Icon.jsx`: 24px grid, 1.8 stroke, round caps) and 12px labels. The active tab's icon sits in a mint-tinted capsule. Tapping the active tab scrolls to the top; switching tabs always starts at the top.
- **Buttons:** primary is a mint pill, 44px+ (52px when full-width). Secondary (`.link-button`) is a tinted pill, 44pt tall: mint by default, `.neutral` for Cancel-type actions, `.danger` for Remove. Destructive confirms are solid coral.
- **Inputs:** `--surface-2`, 48px tall, 16px radius, no border at rest; on focus an accent edge plus a 3px soft mint ring. Invalid fields get a coral edge and an inline `.form-error` line. Checkboxes are 24px inside a 44pt row.
- **Grouped lists:** rows inside one lifted card, separated by inset hairlines; navigable rows end with a chevron (Library, and the "Peptide library" card at the foot of My Stack).
- **Sheet:** bottom sheet with a grabber, slides up with an exponential ease-out (0.42s). Focus moves to Close on open, Tab stays inside, Escape closes, page scroll is locked, focus returns on close.
- **Toast:** one at a time, a pill above the tab bar, inside an always-present `role="status"` region so screen readers announce it. Carries Undo for reversible actions (Remove).
- **Progress screen** (Phase 1): a column of lifted cards, each headed by a 1.35rem display title with at most one action on the right. Weight leads with the trend at 3rem mint (the number you read), a two-line muted caption, a segmented range control, then the chart. "Is it working?" pairs a status verdict (Plateau / Still losing, in status colours) with a plain table of dose steps. Level cards carry a "Low confidence" amber tag when the model has assumed parameters.
- **Charts** (`src/components/LineChart.jsx`, hand-drawn SVG): hairline gridlines in `--line`, 11px `--faint` tabular ticks, raw readings as pale `--muted` dots, the trend as a 2.75px mint line, projections dashed, dose changes as dashed `--line-strong` markers. Touch scrubbing shows a floating pill readout over the top of the plot. A legend line under each chart names every mark.
- **Daily log card** (Today): a grouped list of three rows (Weight, Food, Check-in). An undone row has a primary pill; a done row shows a small "Done" status and a quiet secondary pill.
- **Check-in sheet**: 1–5 answers are rows of five pill radios (mint when chosen) with the two ends named underneath. Side effects are chips; a chosen chip adds a row with a Mild / Moderate / Severe segmented control (Severe turns coral).
- **Segmented control** (`.segmented`): pill track on `--surface-2`; the chosen segment is a solid mint pill with ink text.
- **Switch** (`.switch`): an iOS-style toggle drawn on a real checkbox with `role="switch"`.
- **Quiet delete**: list rows end with a trash icon button (44pt, `--faint`), always undoable from the toast.
- **Stat grid** (Recovery card): 2×2 tiles on `--surface-2`, label in 0.78rem bold muted, value in 1.55rem display weight, a "30-day" baseline line underneath; "above / below" only when 10%+ off, in `--ok` (better) or `--warn` (worse).
- **Chart footer**: legend on the left, a small segmented range control on the right (it drops under the legend on narrow screens, still right-aligned).
- **Last night** (Today): one card, four values in a row (display font, 1.2rem); recovery takes its WHOOP band colour (≥67 ok, 34–66 warn, <34 bad). The whole card is one button to Progress.
- **Settings → Withings and WHOOP**: service rows in a grouped list on `--surface-2` (name, one status line, one action). A login link appears as "Open Withings" in place of Connect. File import previews in the same confirm box as restore.
- **Settings → Morning push**: a grouped card of two rows ("Arrives at" with a time input on a `--surface-2` pill, mint text; "Status" with a green "On" status pill or a bold muted "Off"), 14px of space, then the actions: off, one full-width primary "Turn on"; on, a secondary "Send a test" and a centred mint text button "Turn off". When push can't work, the card is replaced by one warn status line that says why and what to do. Times in messages use the phone's clock style ("7:00 AM").
- **Card note**: a one- or two-line caveat at the foot of a card in 0.85rem `--faint` (e.g. "Scale body fat is an estimate…").
- **Food screen** (meal-diary layout): a date row (chevrons move a week; "Today" / "Yesterday" / short date), then a **week strip** of seven day buttons (letter over a 22px ring: `--line-strong` empty, mint when food is logged, mint-filled with a check when the day is complete; the chosen day sits on a lifted `--surface` tile; future days at 40% and disabled). A **Calories card**: label in 0.8rem muted, eaten at 2.1rem mint display weight with "/ target" muted, "N left" (or "over") on the right, a meter. A **Macros card**: three columns, each label led by an 8px dot in its macro colour, value bold tabular, a 6px meter in the same colour only when that target is set. "Meals" section title, then one **meal card** per meal: a 40px round `--surface-2` icon in mint, the meal name (1.08rem display) with its calories under it, a "Log" soft pill on the right; logged foods as rows under a hairline (name, "150 g · P 19 g", calories, trash); the name-and-calories part is one button that opens the edit page (pressed state: `--surface-2` tint). An empty meal can show a dashed-outline **Log again** button (mint title, muted one-line summary). "Day complete" is a switch row in its own card at the foot.
- **Macro colours**: `--macro-p` (= accent mint), `--macro-c` `#7fb2ff`, `--macro-f` `#c7a4ff`. Used only for macro dots, macro meters and the calorie ring; never for actions or status.
- **Morning note** (Today, "This morning", above Last night): one card. Without AI, a list of facts, each led by an 8px dot (`--ok` good, `--warn` needs a look, `--muted` information). With AI, the same facts rewritten once a day as a 1.02rem paragraph, with a "Show the facts" text button to switch back; an "Ask the coach" soft pill with a sparkle icon on the right. Hidden when there's nothing to say and no AI.
- **Coach** (full-screen page): an intro line and starter questions as tappable `--surface` tiles; the thread as bubbles (yours on the right in `--accent-soft`, the coach's on the left on `--surface` with lift; a red-flag reply on a 9% warn tint); a composer fixed to the bottom on `--bg` above a hairline (pill input, 48px round mint send button with an up arrow) with a 0.78rem note on what's sent.
- **Meter** (`.meter`): an 8px pill track on `--surface-2` with a mint fill; never coloured as a warning (over target is said in words).
- **Full-screen page** (`Sheet` with `page`): `--bg` ground, no radius, slides in from the right (no motion with reduced motion). A sticky 3-column header: back chevron, centred title (or a control such as the meal picker), an optional action on the right.
- **Log food page**: the meal picker in the header (mint display text with a chevron; a real select laid invisibly over it), the search field, an underlined tab row (History / My meals / My foods; the active tab has a 3px mint underline), a row of 3–4 square tiles on `--surface` (mint icon over a bold label: Barcode, Describe, Quick add, New food), then food rows separated by hairlines: name bold, one muted line "180 kcal, 1.5 scoop, Brand", and a 44px round soft-mint **+** that logs it at the last-used amount without leaving the page.
- **Food detail page**: the food name at 1.3rem display weight, brand muted; a grouped card of three rows (Serving size select, the count input on a `--surface-2` pill, Meal select), values right-aligned in mint; then a 96px **calorie ring** (track `--surface-2`, arcs in macro colours with small gaps, calories in the middle) beside three columns (% in the macro colour, grams bold, label muted); a full-width "Log to Breakfast" primary button. **Edit food** is the same page titled "Edit food", opened on the logged amount, with "Save" and a centred red text button "Remove from breakfast" under it.
- **Describe a meal** (AI, only when on): a textarea with a dictation hint, an "Add a photo" secondary button (preview with Remove), Estimate; the review is a grouped list with a checkbox, name, calories and an editable gram box per item, then "Log N to Breakfast". A card note says the text or photo goes to the owner's Worker and Anthropic.
- **Scanner**: the camera view with a mint rounded box (the rest dimmed) and one status line; the typed-number field always sits under it, so the sheet works without a camera.
- **Calories burned card** (Progress): the estimate at hero size, one sentence saying what it came from, reasons as a muted list when confidence is low, and the goal suggestion in a tinted box with a "Use as my target" link. Chart: eaten days as pale dots, the estimate dashed mint, the target as a faint solid line.
- **Body map:** a softly filled silhouette; sites are filled status bubbles showing days since use, real buttons (`role="button"`, keyboard operable, named "Upper left, last used 9 days ago, clear"). A dashed mint ring marks the most rested site. In log mode a tap opens a bottom confirm panel ("Log here" / "Pick another") with a warning when the site is under 5 days of rest.

## Motion

Default easing is `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)` for sheets, fills, presses and color changes. `--ease-spring` (a small overshoot) is reserved for two moments: the "Logged today" pop right after a dose is recorded, and the toast entrance. `prefers-reduced-motion` turns transitions and animations off.

## Platform details

- Hover styles live inside `@media (hover: hover)`, because iOS keeps `:hover` stuck after a tap.
- Tap highlight is removed; buttons are unselectable; `overscroll-behavior-y: none`.
- Focus rings use `:focus-visible` in mint (2.5px, 3px offset); inputs use the soft ring instead; body-map sites thicken their stroke.
- Safe areas: top bar, tab bar, sheets, the log-confirm panel and the toast all respect `env(safe-area-inset-*)`.
- Accessible names on repeated buttons start with the visible words ("Log dose: Retatrutide", "Edit BPC-157"), so Voice Control commands still match.
