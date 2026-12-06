# Visual Design Language and UX Patterns of Top Health/Fitness Apps (for a Peptide Tracker PWA refresh)

> **Research status note for the report writer:** This research was done in two passes. Pass 1 was cut short by a usage limit. Pass 2, after the limit reset, added about 26 web calls on MacroFactor, Shotsy, Cal AI, MyFitnessPal, Cronometer, WHOOP navigation, chart bundle sizes and iOS PWA polish.
>
> - Most findings come from search-result summaries. A handful come from full-page fetches: MacroFactor's help page and dashboard post, 925 Studios' WHOOP breakdown, the5krunner's WHOOP review, the Shotsy App Store page, and the Cal AI and Bevel ScreensDesign pages.
> - ScreensDesign pages describe screenshots only as images, so **exact palettes, fonts and ring styling for Cal AI, Bevel and Oura could not be confirmed from text sources.**
> - Items still unverified are marked **UNVERIFIED** in Gaps and must not be presented as cited fact.

## Q1. Per-app aesthetics (colors, theme, typography, hero score, trend charts, navigation, AI coach button)

### Takeaway
Across WHOOP, Oura, Bevel, MacroFactor and Cronometer, the premium feel comes from **color that encodes meaning** and **one oversized number per tile**:

- WHOOP uses a near-black base, green/yellow/red recovery colors, a Recovery number around 72pt, and no arbitrary accents.
- Oura colors its interface by biometric state.
- MacroFactor draws one pale line for raw data and one strong color for the trend.

Navigation has converged on bottom tab bars with labels. Recent changes reserve special slots: WHOOP moved its "+" Action button to the center and its Coach to the right corner of the bottom bar, and MyFitnessPal moved to a "Today" tab.

### Cited Findings
**WHOOP**
- **Brand colors.** WHOOP's official Brand & Design Guidelines (developer-site PDF; seen only as a search summary) use black as the base and list recovery colors green **#16EC06**, yellow **#FFDE00** and red **#FF0026**. They say colors should mark specific sets of data and performance indicators. — [WHOOP Brand & Design Guidelines (PDF)](https://developer.whoop.com/assets/files/WHOOP%20-%20Brand%20&%20Design%20Guidelines-bdea3554e94b4ea09e68695b1e8dc8e7.pdf)
- **Type system.** The same guidelines call it "elevated, open, and premium." The typeface name was not surfaced. — [WHOOP Brand & Design Guidelines (PDF)](https://developer.whoop.com/assets/files/WHOOP%20-%20Brand%20&%20Design%20Guidelines-bdea3554e94b4ea09e68695b1e8dc8e7.pdf)
- **925 Studios breakdown (full-page fetch):**
  - **Base and colors:** the background is "almost entirely black" so colored data points stay high-contrast. Green means readiness, yellow is the middle range, and red means low recovery. Recovery is green at 67% and above and red below 33%. The article states "no arbitrary accent colors."
  - **Type size:** primary metrics are "clean and oversized," with the Recovery score at "roughly 72pt equivalent" and supporting text smaller and secondary.
  - **Charts:** Recovery is a 7-day line chart with color-coded zones. Strain is daily bars stacked against targets. Sleep is duration against a personal baseline. Deep-dive views cover HRV, 30-day resting heart rate, respiratory rate and skin-temperature deltas.
  - **Tiles and navigation:** the Overview has three primary tiles (Recovery, Strain, Sleep) that users can reorder. WHOOP 5.0 added Health Monitor and Stress Monitor tiles. Each tile is "a doorway, not a destination." Navigation has three tiers (overview → trend view → deep-dive graphs).
  - **Motion:** "smooth animations that maintain spatial context."
  - **Not covered:** no font names or haptics are mentioned. — [925 Studios: WHOOP Design Breakdown](https://www.925studios.co/blog/whoop-design-breakdown)
- **Unofficial token values.** An unofficial "design.md" site lists Inter at 72px / weight 800 on #000000. It appears to analyze the whoop.com marketing site, not the app, so treat it as approximate. — [webdesignhot WHOOP design.md](https://www.webdesignhot.com/design.md/whoop/)
- **Bottom navigation bar.** WHOOP introduced a navigation bar that "now lives at the bottom" of the app. The coaching page "can be immediately accessed from the navigation bar," and account and membership settings sit behind the far-right icon. The home-screen redesign added "bottom labels" for faster navigation. — [WHOOP: App update, navigation bar](https://www.whoop.com/thelocker/app-update-navigation-bar); [WHOOP: The all-new home screen](https://www.whoop.com/thelocker/the-all-new-whoop-home-screen)
- **October 2025 home-screen revamp (full-page fetch):**
  - Layout went from "multiple tabs (swipe left and right)" to a "more dense, scrollable" page.
  - The "+" Action button became "more prominent and placed centrally."
  - The Coach button "retains its importance with a new position in the right-hand corner of the bottom menu bar."
  - When revisiting past days, "the Coach is always visible."
  - The Coach button's visual style is not described. — [the5krunner, Oct 2025](https://the5krunner.com/2025/10/15/whoop-homescreen-gets-a-revamp/)
- **Mixed reception.** A 2023 reviewer questioned whether the new home screen was as intuitive as it was pretty. A community thread is titled "Why is the WHOOP app so ugly? PLEASE FIX." — [the5krunner 2023](https://the5krunner.com/2023/03/28/new-whoop-home-screen-looks-pretty-but-is-it-as-intuitive/); [WHOOP Community](https://www.community.whoop.com/t/why-is-the-whoop-app-so-ugly-please-fix/16558.md)

**Oura**
- The October 2024 redesign has three tabs: **Today, My Health, Vitals**. Sleep, Readiness and Activity scores sit "at the top of the Today Tab." — [Oura blog](https://ouraring.com/blog/new-oura-app-experience/); [Tom's Guide](https://www.tomsguide.com/wellness/fitness-trackers/forget-oura-ring-4-oura-ring-3-users-can-access-all-of-these-new-features-in-the-oura-app)
- The October 2025 redesign kept the three tabs and aims to make data easier to scan "without getting lost in the numbers." Parts of the app change color depending on biometrics. Oura cites its "commitment to simplicity in design across both hardware and software." — [9to5Google, Oct 2025](https://9to5google.com/2025/10/20/oura-app-redesign/); [Position Is Everything](https://www.positioniseverything.net/oura-ring-app-gets-lovely-refresh/)
- App Store reviews of the redesigns are mixed. — [Oura on the App Store](https://apps.apple.com/nz/app/oura/id1043837948)

**Bevel**
- **Theming and customization.** Users choose a Light or Dark theme and an "illustrative or minimalistic" background, and can edit home cards. The review calls customization "a core principle." — [ScreensDesign: Bevel](https://screensdesign.com/showcase/bevel-health-performance)
- **Dashboard and visual style.** The dashboard gives a "clean, at-a-glance summary" of Strain, Recovery and Sleep, but "starts as a blank slate," which the review flags as potentially demotivating. The style is minimalist with gradients and subtle animation, with green/yellow/red for scores. — [ScreensDesign: Bevel](https://screensdesign.com/showcase/bevel-health-performance)
- **Interaction details.** The mood logger has a "delightful morphing animation." Explanations live in "Learn More" overlays rather than cluttering the main UI. Food logging accepts photo import, live capture or a text description. — [ScreensDesign: Bevel](https://screensdesign.com/showcase/bevel-health-performance)
- Release notes mention an updated "Liquid Glass" design and a Watch dashboard that mirrors the phone's. — [Bevel on the App Store](https://apps.apple.com/us/app/bevel-all-in-one-health-app/id6456176249)

**Cal AI**
- **Home dashboard.** It shows remaining calories and macros, a calendar strip, and recently uploaded food entries, with a **floating button to add a meal**. One capture shows a daily calorie summary card plus macro cards. — [ScreensDesign: Cal AI](https://screensdesign.com/apps/cal-ai-calorie-tracker/?vs=273323)
- **Secondary metrics and camera.** Users "swipe to see secondary metrics like fiber and sodium." The camera has three modes (Scan Food, Barcode, Food Label), which the reviewer says "could be more clearly differentiated." A Milestones tab is a "trophy room" with animated badges. — [ScreensDesign: Cal AI showcase](https://screensdesign.com/showcase/cal-ai-calorie-tracker)
- **App Store listing.** It mentions a "new home screen with three views of your day," Home and Lock Screen widgets, and a "clean, minimalist design with dark mode." — [search summary of Cal AI App Store listing](https://apps.apple.com/us/app/-/id6480417616)
- **Onboarding.** Splash screen with app icon → food-scanner mockup with "Get Started" → pace slider with recommended pace → projected weight-transition graph → 97% "finalizing" progress screen with gradient bar and checklist. It leads with "Scan Food" before setup work. — [ScreensDesign: Cal AI onboarding](https://screensdesign.com/explore/apps/cal-ai/onboarding/); [ScreensDesign: onboarding/paywall analysis](https://screensdesign.com/articles/cal-ai-onboarding-paywall-analysis/)
- **Reviewer opinion.** A 2026 review calls the UI "clean. Nothing cluttered," not "a spreadsheet dressed up as an app." The same single source claims Apple removed Cal AI from the App Store earlier in 2026 over billing violations; this is not independently verified. — [Macaron: Cal AI review 2026](https://macaron.im/cs/blog/cal-ai-calorie-tracker-review-2026)

**MacroFactor**
- **Weight Trend page.** Scale weight is a **"pale line"** (missed days are filled by linear interpolation) and the smoothed **Weight Trend is "deep purple."** The most recent trend value is the "Current Trend." — [MacroFactor Help: Weight trend](https://help.macrofactorapp.com/dashboard/weight_trend/)
- **Trend calculation.** The trend is described as a moving average that weights recent weigh-ins more heavily. A Weight Trend V2 (beta, mid-2026) lets users base the trend on weight data, on goal rate, or on a blend. — [MacroFactor Help](https://help.macrofactorapp.com/en/articles/278-weight-trend); [MacroFactor July 2026 update](https://macrofactor.com/mm-july-2026/)
- **Watch app.** It offers 6-month, 1-year and 2-year trend ranges. — [MacroFactor Help: Watch](https://help.macrofactorapp.com/en/articles/271-how-to-view-your-trend-weight-on-the-watch-app)
- **September 2024 dashboard revamp (full-page fetch):**
  - The dashboard is "colorful yet adherence-neutral," a deliberate choice to avoid judging the user with red/green.
  - Expenditure and Weight Trend widgets moved up the page, and their charts can expand "for a true full screen."
  - Nutrition charts have selectable intervals (3/7/14/30/90 days).
  - Charts support pinch-and-pan, with summary averages above the chart (Average Calories, Average Protein) that update with the interval.
  - Tap-and-hold on a point shows a tooltip.
  - A consumed-vs-remaining toggle is remembered.
  - A Shortcuts Toolbar puts up to four favorite shortcuts (barcode, food search) "above the primary navigation bar."

  — [MacroFactor: Dashboard revamp](https://macrofactor.com/dashboard-revamp/)

**Shotsy (GLP-1 tracker: the closest analog to a peptide tracker)**
- **Estimated levels.** "Estimated Medication Levels" charts show "how your medication levels change over time with charts based on peer-reviewed clinical data." A reviewer says it "uses the half life of the med to give you an idea of the levels." A "Jump to today" button was added to the chart. Oral daily pills also get level charts. — [Shotsy on the App Store](https://apps.apple.com/us/app/-/id6499510249)
- **Logging and history.** Users log injections or pills "with a single tap." History can be filtered by medication, and charts can be shown or hidden per medication. The Shots screen pairs charts with the history list. — [Shotsy on the App Store](https://apps.apple.com/us/app/-/id6499510249)
- **Injection sites.** Detailed locations such as "Stomach - Left Mid" can be toggled in "Injection Sites > Edit mode." Rotation preferences are set per medication. "Injection Site Stats" shows side effects by site. "Dosage Stats" shows weight change per dose. — [Shotsy on the App Store](https://apps.apple.com/us/app/-/id6499510249)
- **Widgets and sharing.** Widgets include a next-shot countdown and a Progress (mini-goals) widget. A "Shotsy Journey" share screen produces a collage. Users can switch back to the old app icon. Free users see a gray background on Shots charts. Colors and themes are not described. — [Shotsy on the App Store](https://apps.apple.com/us/app/-/id6499510249)
- Shotsy disclaims medical advice, and its levels are modeled estimates. — [Shotsy on the App Store](https://apps.apple.com/us/app/-/id6499510249)

**Apple Activity rings (HIG)**
- Apple requires that Activity rings **always appear on a black background** and that their colors and opacity are never altered. Black must stay visible around the outer ring, gradients and shadows are not allowed, and the rings may only show Move/Exercise/Stand. — [Apple HIG: Activity rings](https://developer.apple.com/design/human-interface-guidelines/activity-rings); [HKActivityRingView](https://developer.apple.com/documentation/healthkitui/hkactivityringview)

### Inferences
- **Color.** Give each compound or category one fixed hue and keep a separate semantic status scale (due / taken / overdue / off-cycle). Take a cue from MacroFactor's "adherence-neutral" stance: missing a dose should not paint the screen red.
- **Hero numbers.** Put two or three hero numbers at the top of Today: next dose countdown, cycle day X/Y, and doses this week. Make each tile "a doorway" to a trend view, as WHOOP does.
- **Primary action.** A center "+" log button (WHOOP's Action, Cal AI's floating add) is the convention for a primary log action. A coach or AI entry point fits the right-hand slot of the bottom bar.
- **Level curve.** Shotsy's half-life "estimated level" curve with a "Jump to today" control is the most directly transferable chart for peptides. Pair it with Shotsy-style injection-site rotation and per-site stats.
- **Ring design.** Do not imitate Apple's Activity rings closely; Apple restricts their appearance. Make rings and gauges visually distinct (for example a single arc, different stroke caps, own palette).

### Gaps
- Confirmed typefaces for WHOOP, Oura, Bevel and Cal AI were not found in any text source.
- Cal AI's actual palette was not confirmed. "Black/white minimal" is a common description but **UNVERIFIED**, and so is whether its calorie display is a ring.
- The visual style (icon, color, glow) of the WHOOP Coach button and Oura's AI Advisor entry is not described in any source found.
- Oura's dark-theme colors and ring styling were not found in text sources.
- UNVERIFIED background knowledge:
  - WHOOP strain is shown in a blue and sleep in a lighter blue/purple.
  - WHOOP hero metrics are circular dials.
  - Oura uses dark, muted, desaturated backgrounds with thin score rings.

## Q2. Patterns for food logging, macro progress, weight trend charts, dashboard cards, empty states, onboarding

### Takeaway
- **Food logging:** puts the add action within one tap of every page, via a center or floating "+" (Cal AI, WHOOP) or a shortcuts toolbar above the tab bar (MacroFactor), with camera, barcode and search as modes behind it.
- **Macros:** calories consumed/remaining and macros sit at the top of the Today/Diary screen (MyFitnessPal). Cronometer uses circles for energy and color-coded bars for nutrients (gray = not met, green = met, red = exceeded).
- **Weight trend:** MacroFactor sets a pale raw-weight line under a strong-colored smoothed trend, with interval chips, pinch-to-zoom and averages above the chart.
- **Empty states:** a blank-slate dashboard is called out as demotivating (Bevel).

### Cited Findings
- **MyFitnessPal, 2026.** The Diary became the home screen under a "Today" bottom-nav tab. Calories consumed and remaining plus a macro breakdown sit at the top, with an optional fourth nutrient-dashboard view (Heart Healthy or Carb Conscious). Water, exercise and steps sit lower in a "Healthy Habits" section. Daily macro breakdowns became free. — [MyFitnessPal Support](https://support.myfitnesspal.com/hc/en-us/articles/39985611667341) (seen via search summary; direct fetch returned 403); [MyFitnessPal blog](https://blog.myfitnesspal.com/your-home-screen-is-getting-a-makeover/)
- **MyFitnessPal backlash (secondary sources).** Version 26.16.0 (April 21, 2026) replaced the Diary with Today. The average rating reportedly dropped 1.7 stars. Users said per-meal macros became harder to find and swipe-between-days was removed. — [PiunikaWeb](https://piunikaweb.com/2026/04/24/myfitnesspal-new-update-complaints/); [MWM](https://mwm.ai/articles/myfitnesspal-v26-16-0-replaces-diary-with-new-ui-sparking-rating-drop-in-april-2026)
- **Cronometer energy summary.** It has three circles: consumed, expenditure, and a third switchable between Target and Balance. — [Cronometer Support](https://support.cronometer.com/hc/en-us/articles/360060616191); [Cronometer blog: Energy Summary](https://cronometer.com/blog/cronometers-energy-summary/)
- **Cronometer nutrient target bars.** **Gray** = minimum not reached, **green** = met without exceeding the max, **red** = max exceeded. Tapping a bar opens its target. Macros are shown as a percentage of calories. — [Cronometer Support](https://support.cronometer.com/hc/en-us/articles/360018171731); [Cronometer Daily Report](https://support.cronometer.com/hc/en-us/articles/32689033683220)
- **MacroFactor chart and logging conventions:**
  - pale scale-weight line vs deep-purple trend
  - interval chips
  - pinch/pan
  - live averages above the chart
  - tap-and-hold tooltip
  - consumed-vs-remaining toggle
  - shortcut toolbar above the tab bar for barcode and search

  — [MacroFactor Help](https://help.macrofactorapp.com/dashboard/weight_trend/); [MacroFactor dashboard revamp](https://macrofactor.com/dashboard-revamp/)
- **Cal AI home and logging.** Remaining calories + macros, a calendar strip, a recent-food list and a floating add-meal button. Secondary metrics are reached by swiping. The camera offers Scan Food / Barcode / Food Label modes. — [ScreensDesign: Cal AI](https://screensdesign.com/apps/cal-ai-calorie-tracker/?vs=273323); [ScreensDesign showcase](https://screensdesign.com/showcase/cal-ai-calorie-tracker)
- **Accent restraint.** In one AI nutrition app's design write-up, accent color is reserved for "the calorie ring, the streak badge, the active tab." — [ScreensDesign: calorie tracker app design](https://screensdesign.com/articles/calorie-tracker-app-design/)
- **Bevel empty state and onboarding.** The dashboard "starts as a blank slate," flagged as demotivating. Onboarding is long and personalized but "immediately shows how it will help." — [ScreensDesign: Bevel](https://screensdesign.com/showcase/bevel-health-performance)
- **Cal AI onboarding.** It previews the outcome (projected weight graph) before signup. — [ScreensDesign: Cal AI onboarding](https://screensdesign.com/explore/apps/cal-ai/onboarding/)

### Inferences
- **Peptide "diary".** Use a Today screen with a hero summary at the top, a list of scheduled and taken doses below, and a persistent "+" log action. Do not remove history navigation such as swipe-between-days; MyFitnessPal's backlash shows users punish lost familiar affordances.
- **Status bars.** Cronometer's gray/green/red bars map cleanly to dose adherence. MacroFactor's "adherence-neutral" alternative is to use neutral color for "not yet" and reserve red only for real overdoses or overlaps.
- **Weight and body-metric charts.** Use pale raw points/line + one strong trend color, interval chips (7/30/90 days), and an "average over visible range" header.
- **Empty states.** Avoid a blank dashboard. Show a ghosted example curve or a "log your first dose" prompt (inferred from the Bevel critique).

### Gaps
- No text source describes whether MyFitnessPal and Cal AI draw macros as rings or bars.
- No text source describes the visual styling of MyFitnessPal's food search screen.
- No sourced empty-state examples were found beyond the Bevel critique.

## Q3. Mobile-web specifics for making a PWA feel native on iOS

### Takeaway
The sourced checklist:
- safe areas: `viewport-fit=cover`, `env(safe-area-inset-*)` with `max()` on the bottom nav
- overscroll: `overscroll-behavior-y: contain`
- numbers: `tabular-nums` on changing numbers (not globally)
- touch targets: at least 44×44 pt
- hover: hover styles only inside `@media (hover: hover)`, because iOS `:hover` is "sticky"
- sheets: medium/large detents with a grabber
- motion: spring motion via CSS `linear()` with an explicit duration
- haptics: no Vibration API on iOS; the `<input type=checkbox switch>` haptic is a fragile progressive enhancement only

### Cited Findings
- **Safe areas.** Use the `safe-area-inset-*` env variables with `viewport-fit=cover`. — [web.dev: Learn PWA, App design](https://web.dev/learn/pwa/app-design)
- **Overscroll.** `overscroll-behavior-y: contain` on body stops the bounce that makes it feel like a website. — [web.dev](https://web.dev/learn/pwa/app-design)
- **Padding fixed elements.** Pad `html` with the insets and pad fixed elements (e.g. bottom nav) individually. — [ITNEXT](https://itnext.io/make-your-pwas-look-handsome-on-ios-fd8fdfcd5777)
- **Bottom padding minimum.** `padding-bottom: max(16px, env(safe-area-inset-bottom))` keeps a minimum padding. Use `will-change` only on elements about to move. iOS PWAs won't be as smooth as native. — [DZone](https://dzone.com/articles/ios-pwa-performance-optimization)
- **Text selection and callouts.** Disable them, because native apps don't have them. — [Medium/AppScope](https://medium.com/appscope/1b3cdda1d0e8)
- **Touch targets.** "Create controls that measure at least 44 points x 44 points so they can be accurately tapped with a finger." — [Apple: Design tips](https://developer.apple.com/design/tips)
- **Tabular numerals.** `font-variant-numeric: tabular-nums` selects same-width figures (OpenType `tnum`), preventing layout jitter in timers and counters.
  - It is only a request to the font, so it does nothing if the font lacks tabular figures.
  - One source advises against applying it globally, because proportional figures look better in headings and display text.

  — [MDN: font-variant-numeric](https://developer.mozilla.org/docs/Web/CSS/font-variant-numeric); [Piccalil](https://piccalil.li/blog/control-changing-numbers-with-font-variant-numeric); [DEV: tabular numbers](https://dev.to/alanwest/tabular-numbers-in-css-font-variant-numeric-vs-monospace-hacks-25cn)
- **Sticky hover.** Mobile WebKit makes `:hover` "sticky" (it stays matched after a tap) to support legacy desktop sites. Wrap hover rules in `@media (hover: hover)`, and add `(pointer: fine)` for stricter matching. There are edge cases with iPads that have a mouse connected. — [WebKit bug 158517](https://bugs.webkit.org/show_bug.cgi?id=158517); [MDN: hover](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/hover); [CSS-Tricks](https://css-tricks.com/?p=303871); [WebKit bug 209292](https://bugs.webkit.org/show_bug.cgi?id=209292)
- **Sheets (HIG).**
  - Sheets rest at detents: "large" (fully expanded) and "medium" (about half height).
  - Offering only medium prevents full expansion.
  - Include a **grabber** in resizable sheets. It signals that the sheet can be dragged, can be tapped to cycle detents, and works with VoiceOver.

  — [Apple HIG: Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets); [UISheetPresentationController](https://developer.apple.com/documentation/uikit/uisheetpresentationcontroller)
- **Spring motion.** CSS `linear()` can approximate spring and bounce curves by listing many stop points, which `cubic-bezier()` cannot. Generate the stops with tools such as the Linear Easing Generator. Always set a duration explicitly. Feature-detect with `CSS.supports()` and fall back to a JS library such as Motion. Support is listed as Chrome/Edge 113 and Firefox 112. — [Chrome for Developers: linear()](https://developer.chrome.com/docs/css-ui/css-linear-easing-function); [Chrome: Physics-based easing](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/physics-based-easing); [ics.media: linear() springs](https://ics.media/en/entry/260402/)
- **Haptics.**
  - iOS Safari does not support `navigator.vibrate()`.
  - Safari added haptic feedback for `<input type="checkbox" switch>`, which can be triggered programmatically via a label `click()`. Sources disagree on whether it arrived in Safari 17.4 or 18.0.
  - A WebKit bug asks that it require user activation, so it may get restricted.
  - Treat it only as a progressive enhancement.

  — [WebKit bug 285120](https://bugs.webkit.org/show_bug.cgi?id=285120); [Ionic issue #29942](https://github.com/ionic-team/ionic-framework/issues/29942); [web-haptics browser support](https://www.mintlify.com/lochie/web-haptics/advanced/browser-support); [SWM: Haptic feedback on the web](https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps)

### Inferences
- Apply `tabular-nums` to metric values, countdowns and table columns, not to headings.
- Build bottom sheets as `transform: translateY` with a spring `linear()` curve and a visible grabber, with medium and large snap points. Handle drag gestures in JS (the CSS transition can't track the finger).
- Use a CSS 1px/2px "press" scale or opacity state instead of hover for touch feedback.

### Gaps
- No sourced numbers on iOS 26 "Liquid Glass" equivalents for the web.
- No sourced detail on `apple-mobile-web-app-status-bar-style` / `theme-color` behavior in current iOS. UNVERIFIED: `-webkit-tap-highlight-color: transparent` removes the gray tap flash, and the `-apple-system` / `system-ui` font stack yields SF Pro on iOS.

## Q4. Common "AI-generated / template UI" tells and how designers avoid them

### Takeaway
The most-cited tells:
- Inter (or Roboto/Arial/Open Sans) everywhere
- the default 135° purple gradient #667eea→#764ba2 and Tailwind indigo-500 primaries
- glassmorphism and 3D blobs
- uniform rounded corners
- a thick colored side border on cards
- placeholder names

The fix is to make deliberate choices about primary color, radius and type, and to use gradients sparingly. On an iOS-style app the system font is fine; distinctiveness should come from color semantics, numerals and charts (the WHOOP and MacroFactor model).

### Cited Findings
- Inter is the single most-used font in AI UIs, because starter templates default to it. — [ux-skill wiki: detecting AI slop](https://github.com/Laith0003/ux-skill/wiki/How-to-detect-AI-slop-in-your-design)
- A ban list includes Inter, Roboto, Arial, Open Sans and system defaults. This conflicts with iOS-native goals, so it applies to web marketing pages more than iOS-style apps. — [Anti AI slop ban list](https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list)
- The 135° #667eea→#764ba2 gradient is "the AI default purple gradient," and purple-to-blue is the most recognizable tell. — [Pixelslop catalog](https://cdn.jsdelivr.net/npm/pixelslop@0.3.8/dist/skill/resources/ai-slop-patterns.md); [DEV: AI purple problem](https://dev.to/jaainil/ai-purple-problem-make-your-ui-unmistakable-3ono)
- Tailwind indigo-500 defaults drive the purple skew. — [DEV: blame Tailwind's indigo-500](https://dev.to/alanwest/why-every-ai-built-website-looks-the-same-blame-tailwinds-indigo-500-3h2p)
- Other tells: glassmorphism, abstract 3D figures, uniform rounded corners, a thick colored side border on cards, and placeholder names. — [Impeccable anti-patterns](https://www.mintlify.com/pbakaus/impeccable/concepts/anti-patterns); [Spot the slop](https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c); [Wystack anti-patterns](https://cdn.jsdelivr.net/npm/@wystack/agent-kit@0.12.0/wystack-agent-kit/references/anti-patterns.md)
- AI UI is "fluent," not ugly: competent but indistinct. — [UX Collective](https://uxdesign.cc/ai-design-isnt-ugly-it-s-fluent-and-that-s-the-problem-131b2f4eb78c)
- Remedies: change the primary color, radius and font, and use gradients sparingly. — [DEV: fixing the AI-generated look](https://dev.to/alanwest/how-to-fix-the-ai-generated-look-in-your-frontend-1ahh)
- Users notice and dislike AI-looking UI. — [DEV](https://dev.to/olehvolos/users-can-tell-when-your-ui-was-ai-generated-and-they-dont-like-it-33kn); [Noqta 2026](https://noqta.tn/blog/ai-design-slop-overused-ui-patterns-fix-2026)
- **Counter-model from real apps:**
  - WHOOP: "no arbitrary accent colors," an almost-black base, oversized metrics. — [925 Studios](https://www.925studios.co/blog/whoop-design-breakdown)
  - MacroFactor: "colorful yet adherence-neutral." — [MacroFactor](https://macrofactor.com/dashboard-revamp/)
  - Apple: the black background is required for Activity rings, with no gradients or shadows. — [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/activity-rings)

### Inferences
Practical anti-template moves for the PWA, without layout changes:
- Drop indigo/purple primaries and emoji icons.
- Choose one committed accent plus semantic status colors.
- Enlarge hero numerals (tabular, tight tracking).
- Use hairline dividers or subtle surface steps instead of drop-shadowed, heavily rounded cards.
- Left-align labels.
- Give each chart a pale "raw" layer and one strong "signal" layer.

### Gaps
- None of the sources are systematic studies.
- "Excessive badges," "centered everything" and "emoji icons" were not explicitly confirmed in the summaries seen.

## Q5. Recommended chart libraries for a React PWA (polish on mobile, bundle size)

### Takeaway
Sizes differ a lot by measurement method.

| Library | Size | Source |
|---|---|---|
| Chart.js | ~45–58 KiB gz | TanStack, full cold-page |
| Recharts | ~153–168 KiB gz with React, ~95–110 KiB with React externalized | TanStack, full cold-page |
| ECharts | ~153–173 KiB gz | TanStack, full cold-page |
| visx (`@visx/xychart`) | ~49 KB gz | single-package figure |
| uPlot | ~10 KB | blog estimate only |

For a small personal PWA with custom rings, a weight/level curve and sparklines, **hand-rolled SVG or visx** gives the most design control. **uPlot** is the lightest for time series, and **Recharts** is the easiest but the heaviest and most "template-looking" by default.

### Cited Findings
- **TanStack Charts comparison (vendor-run, gzip, full cold-page basis):**
  - Chart.js: 44.70–58.21 KiB
  - Apache ECharts: 153.10–173.18 KiB
  - Recharts: 153.00–168.27 KiB, or about 95–110 KiB with React externalized
  - visx: listed at 49 KB gzip for the main `@visx/xychart` export
  - The page notes these are not install sizes or speed rankings, and figures shift slightly between page versions.

  — [TanStack Charts: Compare libraries](https://tanstack.com/charts/latest/docs/comparison); [v1 page](https://tanstack.com/charts/v1/docs/comparison)
- **Blog estimates (no methodology given):** uPlot ~10 KB, tree-shaken Chart.js ~25 KB, Recharts ~45 KB, ECharts minified ~100 KB. These conflict with the TanStack figures for Recharts and ECharts. — [chartts blog, Feb 2026](https://chartts.pages.dev/blog/best-lightweight-chart-libraries)

### Inferences
- For one or two time-series charts plus rings, hand-rolled SVG (a `<circle>` with `stroke-dasharray` for rings, an SVG `<path>` for curves) or uPlot keeps the bundle tiny.
- visx is best when you want custom-designed but D3-backed axes and tooltips.
- Recharts trades about 100 KB+ for convenience.
- ECharts is overkill for this app.

### Gaps
- No bundlephobia page was fetched directly. Sizes should be re-measured with the project's own bundler before choosing.
- No source compared touch/pinch interaction quality across the libraries.
- The project's framework (React vs vanilla) was not checked in this session.
