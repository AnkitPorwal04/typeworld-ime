import test from 'node:test';
import assert from 'node:assert/strict';
import { getScenario } from 'typeworld-ime';

const base = { id: 'confirm-word', updates: ['ho', 'họ'], expected: 'họ', confirm: 'during' };

test('custom confirming Enter keeps its key code across replay validation', () => {
  for (const confirmKeyCode of [13, 229]) {
    const input = { ...base, confirmKeyCode };
    assert.deepEqual(getScenario(getScenario(input)), input);
  }
  assert.deepEqual(getScenario(base), base);
});

test('rejects ambiguous confirmation codes or event ordering', () => {
  for (const confirmKeyCode of ['13', 0, null, 27]) {
    assert.throws(() => getScenario({ ...base, confirmKeyCode }), TypeError);
  }
  for (const confirm of ['after', 'none']) {
    assert.throws(() => getScenario({ ...base, confirm, confirmKeyCode: 13 }), TypeError);
  }
});
