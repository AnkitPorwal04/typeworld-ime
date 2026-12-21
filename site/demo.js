// Included with the package source in an offline, single-file demo.
const $ = id => document.getElementById(id);
const field = $('probe');
const input = $('live');
const select = $('scenario');
for (const sample of scenarios) select.add(new Option(sample.label, sample.id));
const selected = () => getScenario(select.value);
let manual = false;
let messages = [];
let report;
let captured = [];
function element(name, text, className = '') {
  const node = document.createElement(name);
  node.className = className;
  node.textContent = text;
  return node;
}
function row(name, value, color) {
  const line = element('div', '', 'row');
  line.append(element('span', name), element('b', value, color));
  $('summary').append(line);
}
function render(title, description, badge, failed, entries) {
  $('badge').textContent = badge;
  $('badge').dataset.error = String(failed);
  $('result').replaceChildren(element('h2', title), element('p', description));
  $('summary').replaceChildren();
  $('eventTitle').textContent = 'Event log (' + entries.length + ')';
  $('log').textContent = entries.map(e =>
    [e.type, e.code ? 'keyCode=' + e.code : '', e.composing ? 'composing' : '',
      e.prevented ? 'prevented' : '', e.value !== undefined ? JSON.stringify(e.value) : '']
      .filter(Boolean).join('  ')).join('\n');
}
field.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return;
  const behavior = $('handler').value;
  if (behavior === 'blocked') return;
  if (behavior === 'flag' && event.isComposing) return;
  if (['safe', 'double'].includes(behavior) && !shouldSubmit(event)) return;
  event.preventDefault();
  messages.push(field.value);
  field.value = '';
});
field.addEventListener('compositionend', () => {
  if ($('handler').value === 'double') field.value += field.value;
});
function runCase(sample) {
  messages = [];
  field.readOnly = false;
  field.value = '';
  const trace = replayInField(field, sample);
  const early = messages.length;
  const errors = checkResult(trace);
  if (early) errors.unshift('The app sent a message during confirmation.');
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter',
    keyCode: 13, bubbles: true, cancelable: true }));
  trace.events.push({ type: 'keydown', code: 13, value: field.value });
  field.readOnly = true;
  if (messages.length !== 1 || (messages[0] ?? '').normalize() !== sample.expected.normalize()) {
    errors.push('Ordinary Enter should send the expected text exactly once.');
  }
  return { ...trace, early, messages, errors };
}
function run(all = false) {
  const active = document.activeElement;
  try {
    const sample = selected();
    $('path').replaceChildren();
    sample.updates.forEach((text, index) => {
      if (index) $('path').append(' → ');
      $('path').append(element('b', text));
    });
    const results = (all ? scenarios : [sample]).map(runCase);
    report = { kind: 'synthetic', handler: $('handler').value, results };
    const failures = results.filter(r => r.errors.length);
    const trace = results.flatMap(r => all ? [{ type: r.id }, ...r.events] : r.events);
    if (all) {
      render((results.length - failures.length) + ' of ' + results.length + ' passed',
        'One app behavior, six input sequences. Open the log to inspect the order of events.',
        failures.length ? 'REVIEW' : 'PASS', !!failures.length, trace);
      results.forEach((r, i) => row(scenarios[i].label,
        r.errors.length ? r.early ? 'Early send' : 'Failed' : 'Passed', r.errors.length ? 'bad' : 'good'));
      return;
    }
    const r = results[0];
    const title = r.early ? 'Sent too soon.' : r.actual !== '' && checkResult(r).length ?
      'The text changed.' : failures.length ? 'Enter was blocked.' : 'Sent exactly once.';
    const detail = r.early ? 'The first Enter should confirm the word. Choose the key 229 guard to see the fix.' :
      r.errors[0] || 'The draft survived composition. A deliberate Enter sent the expected text.';
    render(title, detail, failures.length ? 'FAIL' : 'PASS', !!failures.length, trace);
    row('Expected draft', r.expected);
    row('Draft after composition', r.actual || '(empty)', checkResult(r).length ? 'bad' : 'good');
    row('Sent before plain Enter', r.early, r.early ? 'bad' : 'good');
    row('Messages sent in total', r.messages.length, r.messages.length === 1 ? 'good' : 'bad');
  } catch (e) {
    report = null;
    render('Replay unavailable', e.message, 'ERROR', true, []);
  } finally {
    field.readOnly = true;
    if (active && active !== document.body) active.focus({ preventScroll: true });
    else field.blur();
    $('download').disabled = !report;
  }
}
function showCapture() {
  const match = input.value.normalize() === selected().expected.normalize();
  report = { kind: 'manual-summary', sample: select.value, matches: match, events: captured };
  render(match ? 'Sample matches.' : 'Keyboard monitor',
    'The report contains event types, control keys and text lengths. Typed text stays out of the file.',
    match ? 'MATCH' : 'LOCAL', false, captured);
  row('Recorded events', captured.length + ' / 200');
  row('Text matches sample', match ? 'Yes' : 'No');
  $('download').disabled = !captured.length;
}
for (const name of ['compositionstart', 'compositionupdate', 'compositionend', 'keydown', 'keyup', 'beforeinput', 'input']) {
  input.addEventListener(name, event => {
    if (!manual) return;
    if (captured.length < 200) captured.push({
      type: name, composing: event.isComposing ?? null,
      code: [13, 27, 229].includes(event.keyCode) ? event.keyCode : null,
      length: [...input.value].length
    });
    showCapture();
  });
}
function changeMode(useLive) {
  manual = useLive;
  input.value = '';
  captured = [];
  $('manual').hidden = !manual;
  $('examples').hidden = manual;
  $('lab').setAttribute('aria-pressed', String(!manual));
  $('capture').setAttribute('aria-pressed', String(manual));
  $('mode').textContent = manual ? 'YOUR KEYBOARD' : 'SIMULATED EVENTS';
  $('target').textContent = selected().expected;
  $('note').textContent = manual ? 'Changing the sample or mode clears this session. No data is uploaded.' :
    'These examples simulate browser events. Confirm fixes on devices with native input methods.';
  if (manual) showCapture();
  else run();
}
$('lab').onclick = () => changeMode(false);
$('capture').onclick = () => changeMode(true);
$('clear').onclick = () => changeMode(true);
select.onchange = () => changeMode(manual);
$('handler').onchange = () => run();
$('run').onclick = () => run();
$('all').onclick = () => run(true);
$('download').onclick = () => {
  if (!report) return;
  const file = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'typeworld-' + report.kind + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
};
changeMode(false);
