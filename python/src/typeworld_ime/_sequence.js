(function dispatchSequence(field, scenario) {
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
})
