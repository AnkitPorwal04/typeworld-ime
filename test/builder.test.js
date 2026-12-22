import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { scenarios } from 'typeworld-ime';
import { localTarget, makeSpec, readCase } from '../builder/generate.js';

const example = { id: 'vi-enter', updates: ['ho', 'họ', 'họp'], expected: 'họp',
  confirm: 'during', confirmKeyCode: 13 };
const page = { url: 'http://localhost:3000/test-chat', field: ' textarea ', messages: '[data-body]' };

test('all presets retain their exact updates and expected text, even across normalization', () => {
  for (const s of [...scenarios, example]) {
    const clean = readCase({ ...s, other: 'omitted' });
    assert.deepEqual(clean.updates, s.updates);
    assert.notEqual(clean.updates, s.updates);
    assert.equal(clean.expected, s.expected);
    assert.equal(clean.confirmKeyCode, s.confirmKeyCode);
    assert.ok(!('other' in clean));
    assert.deepEqual(readCase(JSON.parse(JSON.stringify(clean))), clean);
  }
});

test('reject malformed, ambiguous or oversized imports', () => {
  for (const diff of [
    { id: '../test' }, { id: ['abc'] }, { updates: [''] }, { updates: ['\0', 'họp'] },
    { updates: ['a\nb', 'họp'] }, { updates: ['\ud800', 'họp'] }, { expected: 'hop' },
    { updates: Array(101).fill('họp') }, { updates: ['x'.repeat(257), 'họp'] },
    { confirm: 'after' }, { confirmKeyCode: 0 }, { confirm: 'never' }
  ]) assert.throws(() => makeSpec({ ...example, ...diff }));
  assert.throws(() => readCase(null));
});

test('quotes, markup, direction controls and interpolation survive as inert data', () => {
  const word = '"</script>$' + '{x}\u2028\u2029\u2066\u202e' + String.fromCharCode(96) + '\\';
  const sample = { ...example, updates: [word], expected: word };
  for (const target of [null, { ...page, messages: '[data-name="a\'b"]' }]) {
    const code = makeSpec(sample, target);
    assert.doesNotMatch(code, /<\/script>|[\u2028\u2029\u2066\u202e]/);
    const data = code.split('const sample = ')[1].split(';\n\n')[0];
    assert.deepEqual(JSON.parse(data), sample);
    execFileSync(process.execPath, ['--check', '--input-type=module'], { input: code });
  }
});

test('the example has no navigation and a local page always uses CSS selectors', () => {
  assert.doesNotMatch(makeSpec(example), /page\.goto/);
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const url = 'http://' + host + ':1234/test';
    const code = makeSpec(example, { ...page, url });
    assert.ok(code.includes('page.goto("' + url + '")'));
    assert.ok(code.includes('page.locator("css=textarea")'));
  }
});

test('exclude remote URLs, credentials and unsuitable selectors', () => {
  for (const url of ['https://example.com', 'http://localhost.example', 'file:///test',
    'http://localhost@other.test', 'http://user:password@localhost', 'http://localhost?q=test',
    'http://localhost/#private', 'about:blank', 'localhost']) {
    assert.throws(() => localTarget({ ...page, url }));
  }
  for (const field of [' ', 'div >> text=x', '[data-body]', 'x'.repeat(241), 'x\ny']) {
    assert.throws(() => makeSpec(example, { ...page, field }));
  }
});
