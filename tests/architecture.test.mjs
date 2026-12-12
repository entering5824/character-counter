import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const at = (...parts) => resolve(root, ...parts);
const read = (path) => readFileSync(path, 'utf8');
const pkg = JSON.parse(read(at('package.json')));
const lock = JSON.parse(read(at('package-lock.json')));
const sourceDirs = ['frontend/src', 'frontend/preview', 'backend', 'shared', 'scripts', 'tests'];
function* walk(path) {
  for (const item of readdirSync(path, { withFileTypes: true })) {
    const file = join(path, item.name);
    if (item.isDirectory()) yield* walk(file);
    else if (/\.(?:mjs|js|jsx|css)$/.test(item.name)) yield file;
  }
}
function localImport(file, spec) {
  if (spec.startsWith('@/')) return at('frontend/src', spec.slice(2));
  if (spec.startsWith('.')) return resolve(dirname(file), spec);
  return null;
}
const exists = (path) => [path, ...['.js', '.jsx', '.mjs', '.css'].map(ext => path + ext), join(path, 'index.js')].some(p => existsSync(p) && statSync(p).isFile());
const inDir = (file, dir) => file.startsWith(at(dir) + sep);

test('entry points and static files exist in new layout', () => {
  for (const [html, base] of [['frontend/index.html', 'frontend'], ['frontend/preview/index.html', 'frontend/preview']]) {
    const match = read(at(html)).match(/<script[^>]*src="([^"]+)"/);
    assert.ok(match, html);
    assert.ok(exists(at(base, match[1].replace(/^\//, ''))), html);
  }
  for (const legacy of ['frontend/admin.html', 'frontend/src/app/admin-main.jsx', 'frontend/preview/admin.html', 'frontend/preview/admin-main.jsx']) assert.ok(!existsSync(at(legacy)), `${legacy} should be removed`);
  for (const file of ['frontend/public/sw.js', 'backend/src/bootstrap.mjs', 'backend/src/start.mjs', 'backend/legacy/index.mjs', 'frontend/vite.config.js', 'frontend/preview/vite.config.mjs']) assert.ok(exists(at(file)), file);
  for (const old of ['src', 'rebuild', 'public']) assert.ok(!existsSync(at(old)), old);
  assert.deepEqual(readdirSync(at('server')), ['index.mjs']);
  assert.ok(read(at('server/index.mjs')).includes('import "../backend/src/bootstrap.mjs"'));
});

test('relative imports, aliases, declared packages and boundaries', () => {
  const errors = [];
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const dir of sourceDirs) for (const file of walk(at(dir))) {
    const source = read(file);
    const matches = source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|@import\s*)["']([@a-zA-Z0-9_./:-]+)["']/g);
    for (const [, spec] of matches) {
      const target = localImport(file, spec);
      const label = `${relative(root, file)} -> ${spec}`;
      if (target) {
        if (!exists(target)) errors.push(`Unresolved: ${label}`);
        if (inDir(file, 'frontend') && inDir(target, 'backend')) errors.push(`Frontend imports backend: ${label}`);
        if (inDir(file, 'backend') && inDir(target, 'frontend')) errors.push(`Backend imports frontend: ${label}`);
        if (inDir(file, 'shared') && !inDir(target, 'shared')) errors.push(`Shared imports app: ${label}`);
      } else if (!spec.startsWith('node:') && !spec.startsWith('/') && !spec.startsWith('http')) {
        const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
        if (!deps[name]) errors.push(`Undeclared dependency: ${label}`);
      }
    }
  }
  assert.deepEqual(errors, []);
});

test('npm manifest and lock root agree; npm script paths exist', () => {
  for (const group of ['dependencies', 'devDependencies']) assert.deepEqual(pkg[group], lock.packages[''][group]);
  for (const [name, command] of Object.entries(pkg.scripts)) {
    for (const arg of command.split(/\s+/).filter(x => /^(backend|frontend|scripts|tests)\//.test(x))) assert.ok(exists(at(arg)), `${name}: ${arg}`);
  }
});
