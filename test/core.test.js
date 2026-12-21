import test from 'node:test';
import assert from 'node:assert/strict';
import { scenarios, getScenario, replayInField, replayIME, assertIME, shouldSubmit, checkResult } from 'typeworld-ime';

// Minimal DOM doubles for exercising the runner without installing a browser.
class SimEvent extends Event {
  constructor(type, init) {
    super(type, init);
    for (const key of ['key', 'keyCode', 'isComposing', 'data']) this[key] = init[key];
  }
}
class Field extends EventTarget {
  #value = '';
  get value() { return this.#value; }
  set value(value) { this.#value = value; }
  type = 'text';
  isConnected = true;
  focus() {}
  ownerDocument = { defaultView: { HTMLInputElement: Field, HTMLTextAreaElement: class {},
    CompositionEvent: SimEvent, KeyboardEvent: SimEvent, InputEvent: SimEvent } };
}
function mock(guard = shouldSubmit) {
  const field = new Field();
  const messages = ['existing'];
  const read = () => messages;
  field.addEventListener('keydown', e => {
    if (guard(e)) {
      messages.push(field.value);
      field.value = '';
    }
  });
  const locator = {
    evaluate: async (fn, item) => fn(field, item),
    inputValue: async () => field.value,
    press: async key => field.dispatchEvent(new SimEvent('keydown', { key, keyCode: 13 }))
  };
  return { field, locator, read };
}
const fast = { settle: async () => {} };
test('scenarios have distinct stable ids and equivalent final samples', () => {
  assert.equal(new Set(scenarios.map(s => s.id)).size, scenarios.length);
  for (const s of scenarios) assert.equal(getScenario(s).id, s.id);
});
for (const item of scenarios) {
  test(item.id + ' preserves a complete draft and then sends it once', async () => {
    const { locator, read } = mock();
    const trace = await assertIME(locator, item.id, read, fast);
    assert.equal(read()[1].normalize(), item.expected);
    const types = trace.events.map(e => e.type);
    const press = types.indexOf('keydown');
    const end = types.indexOf('compositionend');
    assert.ok(end > 0);
    if (item.confirm === 'none') assert.equal(press, -1);
    else assert.equal(press < end, item.confirm === 'during');
  });
}
test('Safari-style confirming Enter exposes an isComposing-only guard', async () => {
  const m = mock(e => !e.isComposing);
  await assert.rejects(assertIME(m.locator, 'ja-webkit', m.read, fast), /before deliberate/);
  assert.equal(m.read().length, 2);
});
test('a send callback that leaves the draft intact still fails', async () => {
  const m = mock(() => false);
  m.field.addEventListener('keydown', () => m.read().push('early'));
  await assert.rejects(assertIME(m.locator, 'zh-pinyin', m.read, fast), /before deliberate/);
});
test('blocking ordinary Enter fails', async () => {
  const m = mock(() => false);
  await assert.rejects(assertIME(m.locator, 'vi-vni', m.read, fast), /exactly once/);
});
test('corrupted text and duplicate submissions fail', async () => {
  for (const mode of ['duplicate', 'wrong']) {
    const m = mock(() => false);
    m.field.addEventListener('keydown', () => {
      m.read().push('wrong');
      if (mode === 'duplicate') m.read().push('wrong');
    });
    await assert.rejects(assertIME(m.locator, 'vi-telex', m.read, fast), /exactly once/);
  }
});
test('input handler corruption cannot be overwritten by the next synthetic update', () => {
  const { field } = mock();
  field.addEventListener('input', () => { field.value += 'x'; });
  const trace = replayInField(field, 'vi-telex');
  assert.equal(trace.changedAt, 'input');
  assert.equal(trace.actual, 'tx');
  assert.ok(checkResult(trace).length);
});
test('normalization accepts decomposed accents', () => {
  assert.deepEqual(checkResult(replayInField(new Field(), 'fr-accent')), []);
});
test('reject unsuitable targets before sending any input', async () => {
  for (const attrs of [{value:'personal'}, {type:'password'}, {readOnly:true}, {disabled:true}, {isConnected:false}]) {
    const { field, locator } = mock();
    Object.assign(field, attrs);
    await assert.rejects(replayIME(locator, 'ja-webkit'), /field/);
    assert.equal(field.value, attrs.value || '');
  }
});
test('all modifiers, process keys, repeats and composition suppress submission', () => {
  for (const flag of ['shiftKey','metaKey','ctrlKey','altKey','repeat','isComposing','defaultPrevented']) {
    assert.equal(shouldSubmit({key:'Enter', [flag]:true}), false);
  }
  assert.equal(shouldSubmit({key:'Enter', keyCode:229}), false);
  assert.equal(shouldSubmit({key:'Escape'}), false);
});
test('bad fixtures fail before dispatch', () => {
  assert.throws(() => getScenario('missing'), RangeError);
  for (const attrs of [{id:'bad id'}, {updates:[]}, {confirm:'sometimes'}, {expected:'bad'}]) {
    assert.throws(() => getScenario({...scenarios[0], ...attrs}), TypeError);
  }
});
test('a delayed change is caught at the supplied settle boundary', async () => {
  const m = mock();
  await assert.rejects(assertIME(m.locator, 'vi-telex', m.read, {
    settle: async () => { m.field.value = 'thií'; }
  }), /thií/);
});
