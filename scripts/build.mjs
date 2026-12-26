import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

function countFiles(dir) {
  let count = 0;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    count += statSync(full).isDirectory() ? countFiles(full) : 1;
  }
  return count;
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};:(),\[\]])\s*/g, '$1')
    .trim();
}

const STATIC_FILES = ['index.html', 'site.webmanifest'];
const STATIC_DIRS = ['css', 'js', 'assets'];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const file of STATIC_FILES) {
  const source = path.join(root, file);
  if (!existsSync(source)) {
    console.error(`Missing required static file: ${file}`);
    process.exit(1);
  }
  copyFileSync(source, path.join(dist, file));
}

for (const dir of STATIC_DIRS) {
  const source = path.join(root, dir);
  if (!existsSync(source)) {
    console.error(`Missing required static directory: ${dir}`);
    process.exit(1);
  }
  if (dir === 'css') {
    mkdirSync(path.join(dist, 'css'), { recursive: true });
    const files = readdirSync(source).filter((f) => f.endsWith('.css'));
    for (const cssFile of files) {
      const cssSrc = readFileSync(path.join(source, cssFile), 'utf8');
      writeFileSync(path.join(dist, 'css', cssFile), minifyCss(cssSrc));
    }
  } else {
    cpSync(source, path.join(dist, dir), { recursive: true });
  }
}

console.log(`Built dist/ with ${countFiles(dist)} static files.`);
