# Contributing a keyboard case

If your keyboard does something the examples miss, we’d love to hear about it. A short report is enough to get started.

## Report a bug

Open the [keyboard lab](https://zorroson2110.github.io/typeworld-ime/), choose **Try my keyboard**, and type one of the sample words. If something looks off, try it again and note the exact step where it happens.

A detail as small as “the first word repeats when I press Space and start typing the next word” can make a bug much easier to reproduce.

[Open an issue](https://github.com/zorroson2110/typeworld-ime/issues/new?template=keyboard.md) with your browser, operating system, input method and their versions. Include what you typed, what you expected and what appeared on screen.

If you attach a report, read it first. The lab saves event types, a few control key codes, composition flags and text lengths. Use the sample words and keep private messages and account details out of the issue.

## Add a test

Show the smallest sequence that triggers the bug and a similar case that should still work. Tell us which steps you observed on your device and which ones the test approximates.

Add the sequence to `src/cases.js` and the test to `test/core.test.js` or `test/browser.js`. For example, here’s how you might model a change of tone on the same vowel.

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

## Looking for a place to start?

- Compare Vietnamese Telex on macOS with UniKey on Windows. What happens after a space followed by another word?
- Add a test that distinguishes canceling composition from closing a dialog with Escape.
- Compare a mobile Korean keyboard with a desktop keyboard when deleting part of a syllable.
- Demonstrate a real controlled React input with a test that catches stale state after composition.

One bug per pull request makes review easier. Include the steps you used to check your fix. If an existing test already covers the same behavior, explain what the new case catches.

Contributions are covered by the project’s MIT license.
