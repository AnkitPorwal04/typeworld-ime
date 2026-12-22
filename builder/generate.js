import { getScenario } from '../src/cases.js';

// Keep the interchange format small. Only export fields used by TypeWorld.
export function readCase(input) {
  if (!input || typeof input !== 'object' || typeof input.id !== 'string' ||
      !/^[a-z][a-z0-9-]{1,47}$/.test(input.id)) {
    throw new Error('Use 2–48 lowercase letters, numbers or hyphens. Start with a letter.');
  }
  if (!Array.isArray(input.updates) || !input.updates.length || input.updates.length > 100 ||
      !Array.from(input.updates).every(s => typeof s === 'string' && s.length && s.length <= 256 &&
        s.isWellFormed() && !/[\r\n\u0000]/u.test(s))) {
    throw new Error('Enter 1–100 nonempty drafts, one per line. Each can use up to 256 UTF-16 units.');
  }
  if (typeof input.expected !== 'string' || input.expected.normalize() !== input.updates.at(-1).normalize()) {
    throw new Error('The last draft should match the expected text.');
  }
  return getScenario(input);
}

// User strings are emitted only as quoted data, never as code or comments.
function literal(value) {
  return JSON.stringify(value, null, 2).replace(/[<>&\u2028\u2029\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,
    ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

export function localTarget({ url, field, messages }) {
  let page;
  try { page = new URL(url); } catch { throw new Error('Enter a local URL such as http://localhost:3000/test-chat.'); }
  if (!['http:', 'https:'].includes(page.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(page.hostname) ||
      page.username || page.password || page.search || page.hash) {
    throw new Error('Use a local test page without credentials, query parameters or fragments.');
  }
  if (![field, messages].every(s => typeof s === 'string' && s.trim() && s.length <= 240 &&
      !/[\r\n\u0000]/.test(s) && !s.includes('>>'))) {
    throw new Error('Enter a single CSS selector in each field, up to 240 characters.');
  }
  if (field.trim() === messages.trim()) throw new Error('Use different selectors for the draft and sent messages.');
  return { url: page.href, field: field.trim(), messages: messages.trim() };
}

export function makeSpec(input, target = null) {
  const sample = readCase(input);
  const local = target === null ? null : localTarget(target);
  const setup = local ? [
    '  // Use a disposable page with test data and sending disabled.',
    '  await page.goto(' + literal(local.url) + ');',
    '  const field = page.locator(' + literal('css=' + local.field) + ');',
    '  const messages = page.locator(' + literal('css=' + local.messages) + ');'
  ] : [
    '  // A self-contained composer. No server or real messages.',
    '  await page.setContent(\'<textarea></textarea><ol></ol>\');',
    "  const field = page.locator('textarea');",
    "  const messages = page.locator('li');",
    '  await field.evaluate(box => {',
    "    box.addEventListener('keydown', event => {",
    "      if (event.key !== 'Enter' || event.shiftKey) return;",
    '      if (event.isComposing || event.keyCode === 229) return;',
    '      event.preventDefault();',
    "      const item = document.createElement('li');",
    '      item.textContent = box.value;',
    "      document.querySelector('ol').append(item);",
    "      box.value = '';",
    '    });',
    '  });'
  ];
  return [
    "import { test } from '@playwright/test';",
    "import { assertIME } from 'typeworld-ime';",
    '',
    'const sample = ' + literal(sample) + ';',
    '',
    "test('IME / ' + sample.id, async ({ page }) => {",
    ...setup,
    '  await field.waitFor();',
    '  // For an async app, pass a settle callback that waits for your UI to be idle.',
    '  await assertIME(field, sample, () => messages.allTextContents());',
    '});',
    ''
  ].join('\n');
}

// readCase emits only strings, lists and integers, all valid Python literals.
export function makePySpec(input, target = null) {
  const sample = readCase(input);
  const local = target === null ? null : localTarget(target);
  const setup = local ? [
    '    # Use a disposable local page with sending disabled.',
    '    page.goto(' + literal(local.url) + ')',
    '    field = page.locator(' + literal('css=' + local.field) + ')',
    '    messages = page.locator(' + literal('css=' + local.messages) + ')'
  ] : [
    '    page.set_content("<textarea></textarea><ol></ol>")',
    '    field = page.locator("textarea")',
    '    messages = page.locator("li")',
    '    field.evaluate("""box => {',
    "        box.addEventListener('keydown', event => {",
    "            if (event.key !== 'Enter' || event.shiftKey) return;",
    '            if (event.isComposing || event.keyCode === 229) return;',
    '            event.preventDefault();',
    "            const item = document.createElement('li');",
    '            item.textContent = box.value;',
    "            document.querySelector('ol').append(item);",
    "            box.value = '';",
    '        });',
    '    }""")'
  ];
  return [
    'from typeworld_ime import assert_ime',
    '',
    'SAMPLE = ' + literal(sample),
    '',
    '',
    'def test_composer(page):',
    ...setup,
    '    field.wait_for()',
    '    assert_ime(field, SAMPLE, messages.all_text_contents)',
    ''
  ].join('\n');
}
