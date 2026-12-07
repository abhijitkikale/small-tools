# Small Tools

A pocket toolbox of 70 tools that works offline and keeps everything on your phone: calculators (loan, savings, tax, calories), converters, maths, periodic table, electronics, a signal generator, and 23 phone-sensor tools (compass, level, protractor, ruler, sound meter, magnifier and more).
No account, no ads, no tracking, no network requests. Everything is free.

Sensor tools ask permission only when you open them, process everything live on the phone, and were tested with simulated events (not yet on a real phone). Browsers cannot read the barometer, so Altitude uses GPS height, and iPhone web pages have no magnetometer or torch control.

Live: https://abhijitkikale.github.io/small-tools/

The look is its own: a workbench of aluminium, black ink and tape-measure yellow, with a tick-marked
"tape" as the category switch, pressed-key controls and spec-sheet results with dotted leader lines.
Light and dark themes follow the phone. See [docs/design.md](docs/design.md) for the design plan.

## Run it

```powershell
node serve.js          # then open http://localhost:5173
```

On a phone: open the live link, then Android Chrome menu > Install app, or iPhone Safari Share >
Add to Home Screen. After the first visit it opens without internet.
No build step, no dependencies.

## Tools

| Group | Tools |
|---|---|
| Calculate | Calculator (simple, scientific, calculus, coder), Percentage, BMI, GST / VAT, Tip & Split, Discount, Loan & EMI, Age, Date Calculator |
| Maths | Graph lab, Linear equations, Quadratic, Cubic, Permutation, Combination |
| Electronics | Ohm's law (+ combine, divider), Resistor colours, LED resistor, Capacitor code, Inductor, Wire gauge (AWG) |
| Time & chance | Counter, Stopwatch, Timer, Decide (coin, dice, yes/no, list), Random Number |
| Text & codes | Word Counter, Password Generator, Hash & Base64, Text Converter |
| Convert | Unit Converter, Roman Numerals, Number to Words, Unix Timestamp |

The first time you open a tool, a how-to sheet explains it in a few steps. The `?` button reopens it.

## Structure

```
index.html            app shell, strict content security policy
manifest.webmanifest  install details
sw.js                 offline cache (serves from cache, refreshes in the background)
icons/                app icons, drawn by scripts/make-icons.mjs
css/app.css           design system: tokens, light and dark themes, components
js/core.js            helpers, icons, storage, theme, shared form builders, tool registry
js/mathlib.js         maths engine: parser, derivative, integral, limit, roots, plotting
js/tools-*.js         one file per group; each tool is one register({...}) call
js/onboarding.js      privacy notice and add-to-home-screen steps shown on first visit
tests/                maths engine tests: node --test tests/
js/app.js             router, Tools / Pinned / More tabs, tool screen, how-to sheet
docs/design.md        design plan and review against the brief
serve.js              tiny static server for local use
```

## Adding a tool

```js
ST.register({
  id: 'mytool', name: 'My Tool', desc: 'One line shown in the list', cat: 'calc', icon: 'calc',
  keywords: 'search words',
  how: { steps: ['Step one', 'Step two'], tip: 'Optional note' },
  render(root) { root.append(/* build UI */); return () => { /* optional cleanup */ }; },
});
```

Add the `<script>` for a new file to `index.html` and `sw.js`, and bump `CACHE` in `sw.js` so phones
pick up new files.

## Next

See [docs/roadmap.md](docs/roadmap.md).
