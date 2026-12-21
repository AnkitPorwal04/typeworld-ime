# Contributing a keyboard case

A useful contribution demonstrates a behavior the current tests miss. You can start with a browser and a keyboard you already use.

1. Open the [lab](https://zorroson2110.github.io/typeworld-ime/) or download `docs/index.html`. Choose **Try my keyboard**.
2. Pick a sample and type it using your normal input method. Use only the public sample phrase. Try the same steps twice. Note any differences between a physical keyboard and a software keyboard.
3. Save the report. Read it before sharing. The manual report contains event types, a small allowlist of control codes, composition flags and text lengths. The text comparison is local. Avoid personal data, account names, client logs or private messages.
4. Describe the OS, browser, input method and versions, key steps, expected outcome and actual outcome. Include a reduced test whenever possible. A manually observed sequence is evidence, not an executable fixture by itself.
5. Add a small fixture to `src/cases.js` and a regression test to `test/core.test.js` or `test/browser.js`. Include a control that should pass. Mark synthetic assumptions clearly and explain why the existing cases don't cover it.

## Example custom case

```js
const sample = {
  id: 'vi-tone-replacement',
  updates: ['m', 'ma', 'má', 'mà'],
  expected: 'mà',
  confirm: 'none'
};
```

Each update is the full draft after a replacement. Use `during` for a confirming Enter with active composition, `after` for the post-composition code 229 case, or `none` for a replacement-only example. Each final draft must equal the expected string under Unicode NFC normalization.

For a new built-in case, add a label and language, update the ID union in `src/index.d.ts`, and revise sample counts in the demo, browser tests and README. Run `npm test` and `npm run test:browser`. Rebuild the standalone lab with `npm run build` and copy `dist/index.html` to `docs/index.html` when the lab changes.

## Where help matters

- Compare Vietnamese Telex on macOS with UniKey on Windows. What happens after a space followed by another word?
- Add a test that distinguishes canceling composition from closing a dialog with Escape.
- Compare a mobile Korean keyboard with a desktop keyboard when deleting part of a syllable.
- Demonstrate a real controlled React input with a test that catches stale state after composition.

Keep each pull request focused. Report how you checked the fix. Review generated code carefully. Avoid duplicate cases that differ only by the spelling of the sample. Contributions use the project's MIT license.
