# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Installed iPhone PWA via Safari "Add to Home Screen". A Capacitor native wrapper is a possible later step, not decided.)

## Users

One person today: the owner, running a peptide protocol (e.g. retatrutide, CJC-1295/Ipamorelin, MOTS-c, BPC-157/TB-500) on an iPhone, who also wears a WHOOP and weighs in on a Withings scale. Built for the owner first; publishing to other people is possible later, so choices should not block it, but nothing is designed for strangers yet.

Daily usage, all equally real:
- a quick morning check (open, see today, close);
- logging an injection at the moment it happens, one-handed, often in low light;
- several quick food logs through the day;
- a weekly sit-down review of trends.

## Product Purpose

Two jobs share the spotlight equally:
1. **Execute today's protocol** without mistakes: what to take, how many units to draw, where to inject, whether a vial or BAC water is past its window.
2. **Answer "is my protocol working?"** by connecting peptide doses, nutrition, body composition (scale) and recovery (WHOOP) in one place, so cause and effect are visible.

## Positioning

No other app holds dose history, food intake, scale body composition and WHOOP recovery together. Peptide trackers can't see intake; nutrition apps can't see doses; WHOOP can't see either. Separating a drug effect from a diet change is something only this combination can do.

## Operating Context

- Personal React + Vite PWA on GitHub Pages; data local on the device (localStorage, later IndexedDB), exportable as a JSON backup.
- Units: pounds for body weight; grams for food; U-100 insulin syringes (100 units = 1 mL).
- Planned: a small Cloudflare Worker backend for WHOOP and Withings OAuth and AI proxying; an optional AI coach.
- Research foundation: `reports/Health app reverse engineering.md`.

## Capabilities and Constraints

- Existing: peptide library (reference info, sources), My Stack with reconstitution-to-units calculator, cycle and rest tracking, reconstitution and BAC-water beyond-use tracking, injection-site rotation body map, Today dashboard, dose logging.
- Planned: weight and trend tracking, symptom logs, estimated drug-level curves, a user-authored dose ladder whose rules the app checks, nutrition logging (USDA + Open Food Facts, barcode, meals, recipes), WHOOP and Withings sync, AI photo meal estimates, AI coach.
- Dose guidance: the app never invents a dose. In "personal mode" it reports when the owner's own pre-written ladder rules are met; this must be switchable off for any published build.
- iOS PWA limits apply: no HealthKit, Web Push only when installed, camera quirks in standalone mode.

## Product Principles

1. Code computes, words explain: every number shown comes from deterministic math on logged data, never from an AI guess.
2. The protocol is the owner's: the app records, checks and reminds; it does not prescribe.
3. Fast at the moment of action: injection and food logging must work one-handed in seconds.
4. Honest uncertainty: estimates (drug levels, photo calories, body fat) are labeled as estimates.
5. Private by default: health data stays on the device unless the owner chooses otherwise.

## Brand Commitments

- Name on the Home Screen: "Peptides".
- A persistent disclaimer: personal tracking tool, reference info is general, not medical advice.
