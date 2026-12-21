import { getScenario } from './cases.js';
export { scenarios, getScenario } from './cases.js';

export function shouldSubmit(event) {
  return event.key === 'Enter' && !event.isComposing && event.keyCode !== 229 &&
    !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey &&
    !event.repeat && !event.defaultPrevented;
}

// This function crosses Playwright's serialization boundary. Keep it self-contained.
function dispatchSequence(field, scenario) {
  const win = field.ownerDocument.defaultView;
  const isArea = field instanceof win.HTMLTextAreaElement;
  if (!(isArea || (field instanceof win.HTMLInputElement &&
      ['text', 'search', 'url', 'tel'].includes(field.type))) ||
      field.readOnly || field.disabled || !field.isConnected) {
    throw new Error('Use a connected, editable text field or textarea in a test page.');
  }
  if (field.value !== '') throw new Error('Start with an empty field. Existing text was left untouched.');
  const prototype = isArea ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
  const set = Object.getOwnPropertyDescriptor(prototype, 'value').set;
  const events = [];
  function emit(event) {
    const accepted = field.dispatchEvent(event);
    events.push({ type: event.type, composing: event.isComposing ?? null,
      code: event.keyCode ?? null, prevented: !accepted, value: field.value });
    if (!field.isConnected) throw new Error('The field was removed during ' + event.type);
    return accepted;
  }
  function enter(composing) {
    const keyCode = composing ? (scenario.confirmKeyCode ?? 229) : 229;
    const init = { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true,
      composed: true, isComposing: composing, keyCode, which: keyCode };
    const down = new win.KeyboardEvent('keydown', init);
    if (down.keyCode !== keyCode || down.isComposing !== composing) {
      throw new Error('This environment cannot synthesize the requested IME keydown.');
    }
    emit(down);
    emit(new win.KeyboardEvent('keyup', { ...init, keyCode: 13, which: 13, isComposing: false }));
  }
  const composition = (type, data) => emit(new win.CompositionEvent(type,
    { bubbles: true, composed: true, data }));
  field.focus();
  composition('compositionstart', '');
  let previous = '';
  let changedAt = null;
  for (const data of scenario.updates) {
    composition('compositionupdate', data);
    const init = { data, inputType: 'insertCompositionText', isComposing: true,
      bubbles: true, composed: true, cancelable: false };
    emit(new win.InputEvent('beforeinput', init));
    if (field.value.normalize() !== previous.normalize()) {
      changedAt = 'beforeinput';
      break;
    }
    set.call(field, data);
    emit(new win.InputEvent('input', init));
    previous = data;
    if (field.value.normalize() !== data.normalize()) {
      changedAt = 'input';
      break;
    }
  }
  if (!changedAt && scenario.confirm === 'during') enter(true);
  composition('compositionend', previous);
  if (!changedAt && scenario.confirm === 'after') enter(false);
  return { id: scenario.id, expected: scenario.expected, actual: field.value, changedAt, events };
}

export function replayInField(field, scenario) {
  return dispatchSequence(field, getScenario(scenario));
}

export async function replayIME(locator, scenario) {
  return locator.evaluate(dispatchSequence, getScenario(scenario));
}

export function checkResult(trace, actual = trace.actual) {
  const errors = [];
  if (trace.changedAt) errors.push('Text changed unexpectedly during ' + trace.changedAt);
  if (actual.normalize() !== trace.expected.normalize()) {
    errors.push('Expected ' + JSON.stringify(trace.expected) + ', received ' + JSON.stringify(actual));
  }
  return errors;
}

// Observe the application's send ledger, including the content of the sent message.
export async function assertIME(locator, scenario, readMessages, options = {}) {
  const item = getScenario(scenario);
  const settle = options.settle ?? (() => new Promise(resolve => setTimeout(resolve, 30)));
  if (typeof readMessages !== 'function') throw new TypeError('Supply a message reader.');
  async function read() {
    const messages = await readMessages();
    if (!Array.isArray(messages) || !messages.every(s => typeof s === 'string')) {
      throw new TypeError('readMessages must return a string array.');
    }
    return [...messages];
  }
  const before = await read();
  const trace = await replayIME(locator, item);
  await settle();
  const current = await read();
  const errors = checkResult(trace, await locator.inputValue());
  if (JSON.stringify(current) !== JSON.stringify(before)) {
    errors.push('Message history changed before deliberate Enter');
  }
  const fail = message => {
    const error = new Error('[' + item.id + '] ' + message);
    error.trace = trace;
    throw error;
  };
  if (errors.length) fail(errors.join('. '));
  await locator.press('Enter');
  await settle();
  const after = await read();
  if (after.length !== before.length + 1 || before.some((s, i) => after[i] !== s) ||
      after.at(-1).normalize() !== item.expected.normalize()) {
    fail('Plain Enter must send the expected text exactly once');
  }
  return trace;
}
