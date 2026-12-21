import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { assertIME, scenarios } from 'typeworld-ime';
const engine = process.env.ENGINE || 'chromium';
const browser = await createRequire(import.meta.url)('playwright')[engine].launch(
  process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setContent(`<textarea></textarea><ol></ol>
    <script>
    const field = document.querySelector('textarea');
    field.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      const message = document.createElement('li');
      message.textContent = field.value;
      document.querySelector('ol').append(message);
      field.value = '';
    });
    </script>`);
  const field = page.locator('textarea');
  const read = () => page.locator('li').allTextContents();
  for (const item of scenarios) await assertIME(field, item.id, read);
  assert.equal((await read()).length, scenarios.length);
  // A guard that only checks code 229 misses a composing Enter with code 13.
  const composingEnter = {
    id: 'composing-enter', updates: ['ho', 'họ', 'họp'], expected: 'họp',
    confirm: 'during', confirmKeyCode: 13
  };
  const trace = await assertIME(field, composingEnter, read);
  const down = trace.events.find(event => event.type === 'keydown');
  assert.equal(down.code, 13);
  assert.equal(down.composing, true);
  assert.equal(down.prevented, false);

  await page.setContent(`<textarea></textarea><ol></ol><script>
    document.querySelector('textarea').onkeydown = e => {
      if (e.key === 'Enter' && e.keyCode !== 229) {
        document.querySelector('ol').append(document.createElement('li'));
      }
    };
  </script>`);
  await assert.rejects(assertIME(field, composingEnter, read), /before deliberate/);
  await page.setContent(`<input><ol></ol><script>
    document.querySelector('input').onkeydown = e => {
      if (!e.isComposing) document.querySelector('ol').append(document.createElement('li'));
    };
  </script>`);
  await assert.rejects(assertIME(page.locator('input'), 'ja-webkit', read), /before deliberate/);
  await page.goto(new URL('../dist/index.html', import.meta.url).href);
  const result = page.locator('#result h2');
  assert.equal(await result.textContent(), 'Sent too soon.');
  await page.selectOption('#handler', 'safe');
  await page.click('#all');
  assert.equal(await result.textContent(), '6 of 6 passed');
  await page.selectOption('#handler', 'blocked');
  assert.equal(await result.textContent(), 'Enter was blocked.');
  await page.selectOption('#handler', 'double');
  assert.equal(await result.textContent(), 'The text changed.');
  await page.click('#capture');
  await page.fill('#live', 'private-sample');
  const downloaded = page.waitForEvent('download');
  await page.click('#download');
  const data = await readFile(await (await downloaded).path(), 'utf8');
  assert.equal(data.includes('private-sample'), false);
  assert.ok(JSON.parse(data).events.length);
  await page.click('#clear');
  assert.equal(await page.inputValue('#live'), '');
  await page.click('#lab');
  await page.setViewportSize({ width: 375, height: 810 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log(engine, 'passed library, failure detection, demo, privacy and mobile checks.');
} finally {
  await browser.close();
}
