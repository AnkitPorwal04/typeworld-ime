# TypeWorld IME

**Catch the Enter key that sends a half-written message.** Six multilingual regression cases for Playwright and ordinary browser tests. Zero runtime dependencies. MIT licensed.

[Try the keyboard lab](https://zorroson2110.github.io/typeworld-ime/) · [Add a scenario](CONTRIBUTING.md) · [Read the tests](test/browser.js) · [Download v0.1.0](https://github.com/zorroson2110/typeworld-ime/releases/tag/v0.1.0)

When someone confirms a word with Enter, the draft should survive. When they press Enter again, the app should send that message once. A test that only fills a textarea with finished text skips the first half of that story.

## Try it offline

Download [the standalone lab](https://github.com/zorroson2110/typeworld-ime/releases/download/v0.1.0/typeworld-lab.html) and open it in a browser. Choose **Check isComposing only** with the Japanese example. Switch to **Guard composition and key 229** and compare the event logs. Under **Try my keyboard**, inspect a real input method on your device. The lab sends no telemetry.

## Install from GitHub

```sh
npm install --save-dev https://github.com/zorroson2110/typeworld-ime/releases/download/v0.1.0/typeworld-ime-0.1.0.tgz
```

Use your existing Playwright installation. This is an ES module with TypeScript declarations. You can also run the [complete browser example](test/browser.js) in this repository.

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

Use an isolated test page with a fake transport. **The helper presses Enter and can submit a message.** Point the reader at an ordered list of outgoing message bodies only. Begin with a connected, empty, editable text field or textarea. The test fails if the draft changes unexpectedly, the message list changes during composition, or a deliberate Enter fails to append exactly one correct message.

## What's covered

| Scenario | Expected text | Modeled behavior |
| --- | --- | --- |
| ja-webkit | 日本 | Confirming Enter follows compositionend with key code 229 |
| zh-pinyin | 你好 | Enter during composition |
| ko-hangul | 한 | Syllable replacement and Enter during composition |
| vi-telex | thí | Tone mark replaces the draft |
| vi-vni | hủ | Final vowel changes during composition |
| fr-accent | é | Decomposed and precomposed text compare equally |

These are **synthetic event sequences**. Each update replaces the current draft using the browser's native value setter. The cases model app-level behavior, without emulating the full operating system, physical key mapping, candidate window or trusted browser default actions. The Vietnamese fixtures model text replacement, so use a real keyboard to check Telex or VNI keystrokes. The supported targets are single-line text, search, tel, URL inputs and textareas. Rich editors, native apps and terminal input are outside the current scope.

## API

- `assertIME(locator, scenario, readMessages, { settle }?)` checks the draft and submits once. Returns the composition trace. The default 30 ms wait is for synchronous apps. Supply a callback that waits for your test app to become idle after each phase when work is asynchronous.
- `replayIME(locator, scenario)` replays only composition through Playwright. Assert your own app behavior for search fields or tag pickers.
- `replayInField(element, scenario)` does the same synchronously in the browser. `checkResult(trace, currentValue?)` returns text problems. Observe app side effects independently.
- `shouldSubmit(event)` is an example guard for plain Enter in a keydown handler. It filters composition, legacy key code 229, modifiers, repeats and prevented events. Match your own product's shortcuts.
- `getScenario(id)` and `scenarios` expose the built-in samples. A custom scenario accepts `{ id, updates, confirm, expected }`. See [contributing](CONTRIBUTING.md).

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

See the [Playwright discussion](https://github.com/microsoft/playwright/issues/5777), [Safari event order report](https://github.com/assistant-ui/assistant-ui/issues/8319) and [Vietnamese duplication example](https://github.com/zen-browser/desktop/issues/13801). These projects illustrate the problem. They have no affiliation with TypeWorld IME.
