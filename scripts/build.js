import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const source = ['src/cases.js', 'src/index.js', 'site/demo.js']
  .map(read).join('\n').replace(/^import .*$/gm, '').replace(/^export \{.*$/gm, '').replace(/^export /gm, '');
const html = read('site/index.html')
  .replace('/* theme */', () => read('site/theme.css'))
  .replace('/* demo */', () => source);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
