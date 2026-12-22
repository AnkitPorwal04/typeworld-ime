import { readFileSync, writeFileSync } from 'node:fs';
import { replayIME, scenarios, getScenario } from '../src/index.js';

// Capture the same function Playwright serializes. Consumers never need Node.
const sequence = await replayIME({ evaluate: fn => fn.toString() }, scenarios[0]);
const fixtures = Object.fromEntries(scenarios.map(s => [s.id, getScenario(s)]));
const files = {
  '_sequence.js': '(' + sequence + ')\n',
  '_scenarios.json': JSON.stringify(fixtures, null, 2) + '\n',
  '../../LICENSE': readFileSync(new URL('../LICENSE', import.meta.url), 'utf8')
};
for (const [name, content] of Object.entries(files)) {
  const target = new URL('../python/src/typeworld_ime/' + name, import.meta.url);
  if (process.argv.includes('--write')) writeFileSync(target, content);
  else if (readFileSync(target, 'utf8') !== content) {
    throw new Error(name + ' is stale. Run node scripts/python-assets.js --write');
  }
}
