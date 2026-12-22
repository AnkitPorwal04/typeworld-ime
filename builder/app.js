const $ = id => document.getElementById(id);
const samples = [...scenarios, {
  id: 'vi-enter', label: 'Vietnamese · Enter with code 13', confirm: 'during',
  confirmKeyCode: 13, updates: ['ho', 'họ', 'họp'], expected: 'họp'
}];
const preset = $('preset');
for (const s of samples) preset.add(new Option(s.label, s.id));
preset.add(new Option('Custom sequence', 'custom'));
let original = samples[0];
let customTarget = false;
let sample;
let code;
const handlers = [
  ['Every Enter', () => true],
  ['Check isComposing only', e => !e.isComposing],
  ['Check key code 229 only', e => e.keyCode !== 229],
  ['Check both signals', shouldSubmit]
];
function compare(item) {
  const before = document.activeElement;
  const rows = [];
  let trace;
  try {
    for (const [label, accepts] of handlers) {
      const field = document.createElement('textarea');
      // The probe must be connected. Keep focus on the editor while typing.
      field.hidden = true;
      document.body.append(field);
      try {
        const sent = [];
        field.addEventListener('keydown', e => {
          if (e.key !== 'Enter' || !accepts(e)) return;
          e.preventDefault();
          sent.push(field.value);
          field.value = '';
        });
        trace = replayInField(field, item);
        const early = sent.length > 0;
        const changed = checkResult(trace).length > 0;
        field.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Enter', code: 'Enter', keyCode: 13, cancelable: true
        }));
        const ok = !early && !changed && sent.length === 1 &&
          sent[0].normalize() === item.expected.normalize();
        rows.push({ label, ok, detail: early ? 'Sent early' : ok ? 'Sent once' : 'Check draft' });
      } finally { field.remove(); }
    }
  } finally {
    if (before && before !== document.body && before !== document.activeElement) {
      before.focus({ preventScroll: true });
    }
  }
  return { rows, trace };
}
function textNode(name, text) {
  const el = document.createElement(name);
  el.textContent = text;
  return el;
}
function warn(id, message = '') {
  $(id).hidden = !message;
  $(id).textContent = message;
}
function showComparison() {
  const { rows, trace } = compare(sample);
  const passed = rows.filter(r => r.ok).length;
  $('counter').textContent = passed + ' / 4 pass';
  $('expected').textContent = sample.expected;
  const trail = $('trail');
  sample.updates.forEach((s,i) => {
    if (i) trail.append(' → ');
    trail.append(textNode('bdi', s));
  });
  for (const row of rows) {
    const el = document.createElement('div');
    el.className = row.ok ? 'flex pass' : 'flex fail';
    el.append(textNode('span', row.label), textNode('b', row.detail));
    $('results').append(el);
  }
  $('advice').textContent = {
    after: 'The confirming Enter arrives after composition ends. Only the 229 signal is still present.',
    during: 'Both signals are present. Change the timing to isolate a missing check.',
    flag: 'Only isComposing identifies this Enter. A key code check alone misses it.',
    none: 'This case tests text replacement. There is no confirming Enter to send early.'
  }[$('timing').value];
  $('log').textContent = trace.events.map(e => [e.type, e.composing ? 'composing' : '',
    e.code ? 'code ' + e.code : '', JSON.stringify(e.value)].filter(Boolean).join('  ')).join('\n');
}
function exportTest() {
  const python = $('language').value === 'python';
  $('runHeading').textContent = python ? 'Run it with pytest' : 'Run it in a Node project';
  $('runHint').textContent = python ?
    'Save the test in an empty folder. Run these commands there in a Python 3.10+ virtual environment.' :
    'Save the test in the project root. Run these commands there with Node 22 or newer.';
  code = '';
  $('notice').textContent = '';
  warn('targetError');
  if (sample) {
    try {
      const target = customTarget ? {
        url: $('url').value.trim(), field: $('field').value, messages: $('messages').value
      } : null;
      if (target) for (const selector of [target.field, target.messages]) {
        try { document.createDocumentFragment().querySelector(selector); }
        catch { throw new Error('Check the syntax of both CSS selectors.'); }
      }
      code = python ? makePySpec(sample, target) : makeSpec(sample, target);
    } catch (error) { warn('targetError', error.message); }
  }
  const name = !code ? '' : python ? 'test_' + sample.id.replaceAll('-', '_') + '.py' : sample.id + '.spec.mjs';
  $('filename').textContent = name || 'Resolve the highlighted fields to export.';
  $('code').textContent = code;
  $('save').disabled = $('copy').disabled = !code;
  const instructions = python ? [
    'python -m pip install pytest-playwright https://github.com/zorroson2110/typeworld-ime/releases/download/python-v0.1.0/typeworld_ime-0.1.0-py3-none-any.whl',
    'python -m playwright install chromium',
    'python -m pytest -q ' + name
  ] : [
    'npm install -D @playwright/test https://github.com/zorroson2110/typeworld-ime/releases/download/v0.2.0/typeworld-ime-0.2.0.tgz',
    'npx playwright install chromium',
    'npx playwright test ' + name + ' --browser=chromium'
  ];
  $('commands').textContent = code ? instructions.join('\n') : 'Fix the test settings first.';
}
function refresh() {
  sample = null;
  warn('error');
  for (const id of ['trail','results','expected','log','advice','counter']) $(id).replaceChildren();
  try {
    const updates = $('drafts').value.split('\n');
    const timing = $('timing').value;
    const expected = updates.at(-1) === original.updates.at(-1) ? original.expected : updates.at(-1);
    sample = readCase({ id: $('sampleId').value, updates, expected,
      confirm: timing === 'flag' ? 'during' : timing,
      ...(timing === 'flag' ? { confirmKeyCode: 13 } :
        timing === 'during' && original.confirmKeyCode === 229 ? { confirmKeyCode: 229 } : {}) });
    showComparison();
  } catch (error) {
    sample = null;
    warn('error', error.message);
    $('advice').textContent = 'Check the draft sequence to run the comparison.';
  }
  $('saveCase').disabled = !sample;
  exportTest();
}
function populate(item, named = false) {
  original = item;
  preset.value = named ? item.id : 'custom';
  $('drafts').value = item.updates.join('\n');
  $('sampleId').value = item.id;
  $('timing').value = item.confirmKeyCode === 13 ? 'flag' : item.confirm;
  refresh();
}
function targetMode(own) {
  customTarget = own;
  $('target').hidden = !own;
  $('demo').setAttribute('aria-pressed', String(!own));
  $('own').setAttribute('aria-pressed', String(own));
  exportTest();
}
function download(name, text, type) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
preset.onchange = () => {
  const item = samples.find(s => s.id === preset.value);
  if (item) populate(item, true);
  else populate({ id: 'my-case', updates: [''], expected: '', confirm: 'during' });
};
for (const id of ['sampleId','drafts','timing']) $(id).oninput = e => {
  preset.value = 'custom';
  if (!e.isComposing) refresh();
};
$('drafts').oncompositionend = $('sampleId').oncompositionend = refresh;
for (const id of ['field','url','messages']) $(id).oninput = exportTest;
$('reset').onclick = () => populate(samples[0], true);
$('own').onclick = () => targetMode(true);
$('demo').onclick = () => targetMode(false);
$('saveCase').onclick = () => download(sample.id + '.json', JSON.stringify(sample, null, 2) + '\n', 'application/json');
$('language').onchange = exportTest;
$('save').onclick = () => download($('filename').textContent, code,
  $('language').value === 'python' ? 'text/x-python' : 'text/javascript');
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(code);
    $('notice').textContent = 'Copied the Playwright test.';
  } catch {
    $('preview').open = true;
    $('notice').textContent = 'Select the code in the preview to copy it.';
    $('code').focus();
  }
};
$('loadCase').onclick = () => $('upload').click();
$('upload').onchange = async () => {
  const file = $('upload').files[0];
  if (!file) return;
  $('upload').value = '';
  try {
    if (file.size > 180000) throw new Error('Use a case file under 180 KB.');
    const item = readCase(JSON.parse(await file.text()));
    populate(item);
  } catch (error) {
    warn('error', 'Could not load the case. ' + (error instanceof SyntaxError ?
      'Choose a valid JSON file.' : error.message) + ' Your current case is unchanged.');
  }
};
populate(samples[0], true);
