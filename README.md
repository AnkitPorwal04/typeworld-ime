# TypeWorld IME

You type `にほん`, choose `日本`, and press Enter to confirm the word. Your chat app sends it before you’ve finished the sentence.

TypeWorld IME helps you catch that bug in a Playwright test. It replays the steps your app sees while someone is composing text, then checks that a second Enter sends the finished message exactly once.

[Try the keyboard lab](https://zorroson2110.github.io/typeworld-ime/) · [Add a scenario](CONTRIBUTING.md) · [Read the tests](test/browser.js) · [Download v0.1.0](https://github.com/zorroson2110/typeworld-ime/releases/tag/v0.1.0)

## See it happen

Open the [lab](https://zorroson2110.github.io/typeworld-ime/) and leave the Japanese example selected. Choose **Check isComposing only**. The message still goes out too early. Open the event log and you’ll see why. In this example, `compositionend` fires before the Enter key reaches the app, so `isComposing` is already false.

Now choose **Guard composition and key 229**. The draft stays in the box until the next Enter.

You can also [download the lab](https://github.com/zorroson2110/typeworld-ime/releases/download/v0.1.0/typeworld-lab.html) and open it offline. **Try my keyboard** lets you see the events your own browser produces. Everything stays on your device.

## Install from GitHub

```sh
npm install --save-dev https://github.com/zorroson2110/typeworld-ime/releases/download/v0.1.0/typeworld-ime-0.1.0.tgz
```

If you already use Playwright, point this test at your chat page and change the selectors to match your app. For a working example with a tiny chat form, see [the browser tests](test/browser.js).

**Run this against a test page that can’t send real messages.** The helper presses Enter.

```js
import { test } from '@playwright/test';
import { assertIME, scenarios } from 'typeworld-ime';

for (const sample of scenarios) {
  test('chat composer / ' + sample.id, async ({ page }) => {
    await page.goto('http://localhost:3000/test-chat');
    await assertIME(
      page.getByRole('textbox'),
      sample,
      () => page.locator('[data-outgoing-body]').allTextContents()
    );
  });
}
```

Start with an empty text field. The last argument reads the outgoing messages in order. Return just the message text, without names or timestamps. The test checks the draft, looks for early sends, then checks the text and number of messages after Enter.

## What's covered

| Scenario | Expected text | Modeled behavior |
| --- | --- | --- |
| ja-webkit | 日本 | Confirming Enter follows compositionend with key code 229 |
| zh-pinyin | 你好 | Enter during composition |
| ko-hangul | 한 | Syllable replacement and Enter during composition |
| vi-telex | thí | Tone mark replaces the draft |
| vi-vni | hủ | Final vowel changes during composition |
| fr-accent | é | Decomposed and precomposed text compare equally |

The tests simulate browser events. For example, the Telex case changes `thi` to `thí` and checks what the app does with the new text. To check which keys produce that change on a particular device, try the actual keyboard.

You can test a `<textarea>` or an `<input>` of type `text`, `search`, `tel`, or `url`. Rich text editors, native apps and terminals aren’t supported yet.

## Does your handler check both signals?

A handler that checks only `keyCode === 229` can pass a test where every confirming Enter uses 229. Pair the built-in `ja-webkit` case with this synthetic event to test `isComposing` on its own. The `confirmKeyCode` option was added after v0.1.0. Install the current source to try it.

```sh
npm install --save-dev github:zorroson2110/typeworld-ime
```

```js
const composingEnter = {
  id: 'composing-enter',
  updates: ['ho', 'họ', 'họp'],
  expected: 'họp',
  confirm: 'during',
  confirmKeyCode: 13
}
await assertIME(field, composingEnter, readMessages)
```

Use the same editable field locator and message reader as in the chat test above. A confirming Enter should leave the draft in place. The next plain Enter should send it once. Actual keyboard events vary by device.

## API

The package is an ES module with TypeScript declarations and no runtime dependencies.

- `assertIME(locator, scenario, readMessages, { settle }?)` checks the draft and submits once. Returns the composition trace. The default 30 ms wait is for synchronous apps. Supply a callback that waits for your test app to become idle after each phase when work is asynchronous.
- `replayIME(locator, scenario)` replays only composition through Playwright. Assert your own app behavior for search fields or tag pickers.
- `replayInField(element, scenario)` does the same synchronously in the browser. `checkResult(trace, currentValue?)` returns text problems. Observe app side effects independently.
- `shouldSubmit(event)` is an example guard for plain Enter in a keydown handler. It filters composition, legacy key code 229, modifiers, repeats and prevented events. Match your own product's shortcuts.
- `getScenario(id)` and `scenarios` expose the built-in samples. A custom scenario accepts `{ id, updates, confirm, expected }`. With `confirm: 'during'`, optional `confirmKeyCode` accepts 13 or 229 and defaults to 229. See [contributing](CONTRIBUTING.md).

## Run locally

Use Node 22 or newer. Unit tests run without package installation.

```sh
npm test
npm run build
npm install
npx playwright install chromium
npm run test:browser
```

Open `dist/index.html` after building. To test another engine, install it and set `ENGINE=webkit` or `ENGINE=firefox`. The test workflow runs all three engines.

## Help wanted

- [Test Vietnamese word boundaries with Telex](https://github.com/zorroson2110/typeworld-ime/issues/1)
- [Distinguish canceling conversion from closing a dialog](https://github.com/zorroson2110/typeworld-ime/issues/2)
- [Try a controlled React textarea](https://github.com/zorroson2110/typeworld-ime/issues/3)

Read the [contribution guide](CONTRIBUTING.md) before sharing keyboard reports. Use only public sample text.

## Background

See the [Playwright discussion](https://github.com/microsoft/playwright/issues/5777), [Safari event order report](https://github.com/assistant-ui/assistant-ui/issues/8319) and [Vietnamese duplication example](https://github.com/zen-browser/desktop/issues/13801).
