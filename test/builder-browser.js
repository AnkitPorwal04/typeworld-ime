import { createRequire } from 'node:module';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const engine = process.env.ENGINE || 'chromium';
const browser = await require('playwright')[engine].launch(
  process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
const directory = await mkdtemp('generated-specs-');

// Exercise local-app exports against the same page with and without its guard.
let broken = false;
const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<textarea id="draft"></textarea><ol></ol>
  <script>
    document.querySelector('textarea').onkeydown = e => {
      if (e.key !== 'Enter') return;
      ${broken ? '' : 'if (e.isComposing || e.keyCode === 229) return;'}
      e.preventDefault();
      const item = document.createElement('li');
      item.textContent = e.target.value;
      document.querySelector('ol').append(item);
      e.target.value = '';
    };
  </script>`);
});

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) requests.push(req.url()); });
  await page.goto(new URL('../dist/builder/index.html', import.meta.url).href);
  async function save(selector, name) {
    const pending = page.waitForEvent('download');
    await page.click(selector);
    const file = await pending;
    assert.equal(file.suggestedFilename(), name);
    const path = join(directory, name);
    await file.saveAs(path);
    return path;
  }
  assert.equal(await page.textContent('#counter'), '2 / 4 pass');
  const presets = { 'ja-webkit': 2, 'zh-pinyin': 3, 'ko-hangul': 3,
    'vi-telex': 4, 'vi-vni': 4, 'fr-accent': 4, 'vi-enter': 2 };
  for (const [id, count] of Object.entries(presets)) {
    await page.selectOption('#preset', id);
    assert.equal(await page.textContent('#counter'), count + ' / 4 pass', id);
    const path = await save('#save', id + '.spec.mjs');
    assert.equal(await readFile(path, 'utf8'), await page.textContent('#code'));
  }
  const json = await save('#saveCase', 'vi-enter.json');
  assert.equal(JSON.parse(await readFile(json, 'utf8')).confirmKeyCode, 13);
  await page.click('#reset');
  await page.setInputFiles('#upload', json);
  await page.waitForFunction(() => document.getElementById('timing').value === 'flag');
  assert.equal(await page.textContent('#expected'), 'họp');
  await page.setInputFiles('#upload', { name: 'bad.json', mimeType: 'application/json',
    buffer: Buffer.from('{') });
  await page.waitForSelector('#error');
  assert.equal(await page.textContent('#expected'), 'họp');

  const draft = '<b>sample</b>';
  await page.fill('#drafts', 's\n' + draft);
  assert.equal(await page.textContent('#expected'), draft);
  assert.equal(await page.locator('#trail b').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'drafts');
  await page.fill('#sampleId', '../invalid');
  assert.ok(await page.isDisabled('#save'));
  assert.ok(await page.isDisabled('#saveCase'));
  await page.click('#reset');
  await page.click('#own');
  await page.fill('#url', 'https://example.com/chat');
  assert.ok(await page.isDisabled('#save'));
  await page.fill('#url', 'http://127.0.0.1:' + server.address().port + '/test-chat');
  await page.fill('#field', '[');
  assert.ok(await page.isDisabled('#copy'));
  await page.fill('#field', '#draft');
  await page.fill('#messages', 'ol > li');
  await page.fill('#sampleId', 'local-chat');
  await save('#save', 'local-chat.spec.mjs');
  await page.setViewportSize({ width: 360, height: 810 });
  await page.click('#preview summary');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(engine, 'passed comparison, imports, downloads, privacy and mobile checks.');

  // Run the exported files unchanged, including their imports and selectors.
  const cli = join(dirname(require.resolve('playwright/package.json')), 'cli.js');
  // Playwright skips ignored folders unless we explicitly set the test root.
  const run = pattern => promisify(execFile)(process.execPath, [
    cli, 'test', '--config=' + directory, pattern, '--browser=' + engine, '--workers=1', '--reporter=list'
  ], { timeout: 90000, env: { ...process.env, FORCE_COLOR: '0' } });
  const result = await run(directory);
  console.log(result.stdout);
  assert.match(result.stdout, /8 passed/);
  broken = true;
  await assert.rejects(run(directory + '/local-chat'), error => {
    assert.equal(error.code, 1);
    assert.match(error.stdout, /Message history changed before deliberate Enter/);
    return true;
  });
  console.log(engine, 'the downloaded test caught the early send in the broken composer.');
} finally {
  server.close();
  await browser.close();
  await rm(directory, { recursive: true, force: true });
}
