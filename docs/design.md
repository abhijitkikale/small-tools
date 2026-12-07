# Small Tools: design plan

Method taken from the Gym Tracker project: write a compact plan, review it against the brief,
build, then critique with screenshots at 375x812.

## Brief
Subject: a pocket toolbox of small everyday utilities (calculate, time, text, convert).
Audience: one person using a phone, often one-handed, often in a hurry.
Primary job: open the right tool in one tap and get an answer without reading anything.
Anti-goals: no layout, colours, icons, wording or tile style taken from any other tools app.
Everything works offline. Nothing is sent anywhere. No ads, accounts or tracking.

## Subject vernacular (where the look comes from)
A workbench: aluminium, black ink, tape-measure yellow, engraved scales, stamped numerals,
spec sheets with dotted leader lines. Tools are physical, so controls feel pressed, not floated.

## Tokens
Colour (light, "aluminium"):
- bg `#e7e9e8`, surface `#f4f5f4`, inset `#dcdfde`, rule `#b9c0c4`
- ink `#16181a`, muted `#566067`
- tape `#ffc20e` (the one accent), tape-deep `#b98a00` (pressed edge)
Colour (dark, "graphite"): bg `#121416`, surface `#1b1e21`, inset `#25292d`, rule `#353b40`,
ink `#eceeef`, muted `#9aa4aa`, tape unchanged.
Status only: ok `#1f8a4c`, bad `#c2371d`. No colour-per-category.
Theme follows the phone, with Light / Dark / Auto in More.

Type: system fonts only (no downloads, no network). Display = Bahnschrift / Roboto Condensed /
Arial Narrow stack, bold, tabular numerals, for the wordmark, titles and every number.
Body = system-ui. Sentence case everywhere. No all-caps labels.

Shape: 8px on controls and result panels, 14px on the how-to sheet. Pills only on the tape.
Controls have a hard bottom edge (3px) and sink 2px when pressed.

Layout: left-aligned. Home is a list with a one-line description per tool, not a grid of icons.

## Memorable element
The tape: a yellow, tick-marked strip. It is the category switch on Home, and its ticks
return as the dial on the countdown timer (60 ticks that empty as time runs out) and as the
scale under the BMI gauge. Everything else stays quiet.

## Structural devices (each carries meaning)
- Dotted leader lines connect a label to its value in results, like a spec sheet.
- A yellow left edge marks a pinned tool.
- Numbered steps only in the how-to sheet, because those steps really are a sequence.

## Review against the brief
Plan v1 used a dark teal base, pastel tile per category and a 3-column icon grid. That is the
look of the app it was modelled on, so it was dropped: one accent instead of five category
colours, a described list instead of tiles, a 3-tab bar (Tools, Pinned, More) with a yellow top
edge instead of a pill, filled tool icons removed in favour of line icons on the page.
Also avoided: eyebrow labels, "A · B · C" meta strings, arrows appended to buttons,
identical rounded cards, glow and gradient washes.

## Quality floor
Tap targets 44px or larger, visible focus ring, reduced motion respected, text contrast 4.5:1
or better in both themes, strict CSP (scripts from self only, no network connections),
installable offline PWA.
