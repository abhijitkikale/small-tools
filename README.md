# Small Tools

A mobile-first multipurpose toolkit, modelled on the *shape* of the "Smart Tools" Android app
(home screen, categories, a "How to use" sheet the first time you open a tool, then the tool layout).
Everything here is original code, icons and wording. Nothing was copied from that app.

## Run it

```powershell
node serve.js          # then open http://localhost:5173
```

Open it on a phone on the same Wi-Fi with `http://<this-computer's-ip>:5173`, then use the browser's
"Add to home screen". No build step, no dependencies.

## What is in v0.1 (22 simple tools)

| Category | Tools |
|---|---|
| Calculators | Calculator, Percentage, BMI, GST / VAT, Tip & Split, Discount, Loan & EMI, Age, Date Calculator |
| Productivity | Counter, Stopwatch, Countdown Timer, Decide (coin, dice, yes/no, list), Random Number |
| Text & Security | Word Counter, Password Generator, Hash & Base64, Text Converter |
| Converters | Unit Converter (length, weight, volume, area, speed, temperature), Roman Numerals, Number to Words, Unix Timestamp |

## Structure

```
index.html            app shell
css/app.css           design system (dark theme, mint accent, one colour per category)
js/core.js            helpers, icons, storage, shared form builders, tool registry
js/tools-*.js         one file per category; each tool is one register({...}) call
js/app.js             router, Home / Tools / Saved / Settings, tool screen, How-to sheet
serve.js              tiny static server
```

## Adding a tool

```js
ST.register({
  id: 'mytool', name: 'My Tool', cat: 'calc', icon: 'calc', keywords: 'search words',
  how: { steps: ['Step one', 'Step two'], tip: 'Optional tip' },
  render(root) { root.append(/* build UI */); return () => { /* optional cleanup */ }; },
});
```

Add the `<script>` for a new file in `index.html`. The tool appears in search, the Tools tab and the
How-to sheet automatically.

## Next batches

Sensor tools (Compass, Bubble Level, Torch, Sound Meter, Pedometer, Altimeter, Light Meter) need
device APIs and are best done after this base is on a phone. Also planned: QR generator, Morse converter,
electronics calculators (Ohm's law, resistor colour code), more math tools, Android packaging.
