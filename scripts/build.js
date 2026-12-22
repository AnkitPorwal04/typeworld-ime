import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function build(folder, page, theme, scripts) {
  const source = ['src/cases.js', 'src/index.js', ...scripts].map(read).join('\n')
    .replace(/^import .*$/gm, '').replace(/^export \{.*$/gm, '').replace(/^export /gm, '');
  const html = read(page)
    .replace('/* theme */', () => read(theme))
    .replace('/* demo */', () => source);
  mkdirSync(folder, { recursive: true });
  writeFileSync(folder + '/index.html', html);
}

build('dist', 'site/index.html', 'site/theme.css', ['site/demo.js']);
build('dist/builder', 'builder/page.html', 'builder/theme.css', ['builder/generate.js', 'builder/app.js']);
