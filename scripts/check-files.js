import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const toPosix = (path) => path.split(sep).join('/');
const problems = [];

function listFiles(folder, pattern) {
  const found = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (pattern.test(entry.name)) found.push(toPosix(relative(root, path)));
    }
  };
  walk(join(root, folder));
  return found.sort();
}

function compare(label, expected, actual) {
  const actualSet = new Set(actual);
  const expectedSet = new Set(expected);
  expected.filter((file) => !actualSet.has(file)).forEach((file) => problems.push(`${label}: thiếu ${file}`));
  actual.filter((file) => !expectedSet.has(file)).forEach((file) => problems.push(`${label}: thừa ${file}`));
}

function exportedNames(file) {
  const source = read(file);
  return new Set(
    [...source.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+([\w$]+)/g)].map((match) => match[1]),
  );
}

function checkImports(modules) {
  for (const file of modules) {
    const source = read(file);
    for (const [, names, target] of source.matchAll(/import\s+(?:\{([^}]*)\}|\*\s+as\s+[\w$]+)\s+from\s+'([^']+)'/g)) {
      const path = toPosix(relative(root, resolve(root, dirname(file), target)));
      if (!existsSync(join(root, path))) {
        problems.push(`${file}: import tới file không tồn tại ${target}`);
        continue;
      }
      if (!names) continue;
      const available = exportedNames(path);
      names
        .split(',')
        .map((name) => name.trim().split(/\s+as\s+/)[0])
        .filter(Boolean)
        .filter((name) => !available.has(name))
        .forEach((name) => problems.push(`${file}: ${path} không export ${name}`));
    }
  }
}

const modules = listFiles('src', /\.js$/);
const styles = listFiles('styles', /\.css$/);
const icons = listFiles('assets/icons', /\.(png|svg)$/);
const html = read('index.html');
const worker = read('sw.js');

const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((match) => match[1]).sort();
const stylesheets = [...html.matchAll(/<link rel="stylesheet" href="(styles\/[^"]+)"/g)]
  .map((match) => match[1])
  .sort();
const cached = [...worker.matchAll(/^\s*'((?:src|styles|assets)\/[^']+)',?$/gm)].map((match) => match[1]).sort();

compare('index.html modulepreload', modules, preloads);
compare('index.html stylesheet', styles, stylesheets);
compare('sw.js FILES', [...modules, ...styles, ...icons].sort(), cached);
checkImports(modules);

if (problems.length) {
  problems.forEach((problem) => console.error(problem));
  process.exit(1);
}
console.log(`OK: ${modules.length} module, ${styles.length} CSS, ${icons.length} icon khớp với index.html và sw.js`);
