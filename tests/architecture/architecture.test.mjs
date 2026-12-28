import test from 'node:test';
import ts from '@typescript/typescript6';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const at = (...parts) => resolve(root, ...parts);
const read = (path) => readFileSync(path, 'utf8');
const pkg = JSON.parse(read(at('package.json')));
const lock = JSON.parse(read(at('package-lock.json')));
const sourceDirs = ['frontend', 'server', 'backend', 'shared', 'scripts', 'tests'];
function* walk(path) {
  for (const item of readdirSync(path, { withFileTypes: true })) {
    const file = join(path, item.name);
    if (item.isDirectory()) yield* walk(file);
    else if (/\.(?:mjs|js|jsx|css)$/.test(item.name)) yield file;
  }
}
function localImport(file, spec) {
  spec = spec.split(/[?#]/, 1)[0];
  if (spec.startsWith('@/')) return at('frontend/src', spec.slice(2));
  if (spec.startsWith('/src/')) return at('frontend', spec.slice(1));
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
  for (const file of ['frontend/public/sw.js', 'backend/src/bootstrap.mjs', 'backend/src/start.mjs', 'frontend/vite.config.js', 'frontend/preview/vite.config.mjs']) assert.ok(exists(at(file)), file);
  for (const old of ['src', 'rebuild', 'public']) assert.ok(!existsSync(at(old)), old);
  assert.deepEqual(readdirSync(at('server')), ['index.mjs']);
  assert.ok(read(at('server/index.mjs')).includes('import "../backend/src/bootstrap.mjs"'));
});

test('relative imports, aliases, declared packages and boundaries', () => {
  const errors = [];
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const files = [at('eslint.config.js'), ...sourceDirs.flatMap(dir => [...walk(at(dir))])];
  const reachable = new Set();
  const paths = new Set(files);
  const graph = new Map();
  for (const file of files) {
    if (inDir(file, 'frontend/src') && file.endsWith('.js')) {
      assert.doesNotMatch(file.split(sep).at(-1), /-/, 'Use camelCase for frontend helpers');
    }
    const edges = [];
    graph.set(file, edges);
    const source = read(file);
    const imports = file.endsWith('.css')
      ? [...source.matchAll(/@import\s*["']([^"']+)["']/g)].map(match => match[1])
      : ts.preProcessFile(source, true, true).importedFiles.map(item => item.fileName);
    for (const spec of imports) {
      const target = localImport(file, spec);
      const label = `${relative(root, file)} -> ${spec}`;
      if (target) {
        if (!exists(target)) errors.push(`Unresolved: ${label}`);
        const module = [target, target + '.js', target + '.jsx', target + '.mjs', join(target, 'index.js')].find(path => paths.has(path));
        const game = file.split(sep).join('/').match(/\/obs\/games\/([^/]+)\//)?.[1];
        const targetGame = target.split(sep).join('/').match(/\/obs\/games\/([^/]+)\//)?.[1];
        if (game && targetGame && game !== targetGame) errors.push(`Cross-game import: ${label}`);
        if (module) edges.push(module);
        if (['frontend/src', 'backend/src', 'shared'].some(dir => inDir(file, dir)) &&
            !file.endsWith('.test.mjs') && (inDir(target, 'tests') || inDir(target, 'scripts') || target.endsWith('.test.mjs'))) {
          errors.push(`Runtime imports tooling or tests: ${label}`);
        }
        if (inDir(file, 'frontend') && inDir(target, 'backend')) errors.push(`Frontend imports backend: ${label}`);
        if (inDir(file, 'backend') && inDir(target, 'frontend')) errors.push(`Backend imports frontend: ${label}`);
        if (inDir(file, 'backend/src/modules') && inDir(target, 'backend/src/http')) errors.push(`Domain imports HTTP: ${label}`);
        if (inDir(file, 'shared') && !inDir(target, 'shared')) errors.push(`Shared imports app: ${label}`);
      } else if (!spec.startsWith('node:') && !spec.startsWith('/') && !spec.startsWith('http')) {
        const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
        if (!deps[name]) errors.push(`Undeclared dependency: ${label}`);
      }
    }
  }
  function visit(file) {
    if (reachable.has(file)) return;
    reachable.add(file);
    for (const child of graph.get(file) || []) visit(child);
  }
  for (const root of ['server/index.mjs', 'frontend/src/main.jsx', 'frontend/preview/main.jsx']) visit(at(root));
  for (const file of files) {
    if (!file.endsWith('.test.mjs') && !reachable.has(file) &&
        ['backend/src', 'frontend/src', 'shared'].some(dir => inDir(file, dir))) {
      errors.push('Unreachable: ' + relative(root, file));
    }
  }
  assert.deepEqual(errors, []);
});

test('npm manifest and lock root agree; npm script paths exist', () => {
  for (const group of ['dependencies', 'devDependencies']) assert.deepEqual(pkg[group], lock.packages[''][group]);
  for (const [name, command] of Object.entries(pkg.scripts)) {
    for (const token of command.split(/\s+/)) {
      const arg = token.replace(/^"|"$/g, '');
      if (!/^(backend|frontend|scripts|tests|config)\//.test(arg)) continue;
      const directory = arg.split('/*')[0];
      if (directory !== arg || arg === 'tests/migrations' || arg === 'frontend/src/features/obs') {
        assert.ok(statSync(at(directory)).isDirectory(), name + ': ' + arg);
        if (arg.endsWith('.test.mjs')) {
          assert.ok([...walk(at(directory))].some(file => file.endsWith('.test.mjs')), arg);
        }
      } else {
        assert.ok(exists(at(arg)), name + ': ' + arg);
      }
    }
  }
});

test('deployment entry points, CLI aliases and overlay assets stay available', () => {
  const render = read(at('render.yaml'));
  assert.match(render, /buildCommand: npm ci && node scripts\/ops\/check-deployment\.mjs && npm run build/);
  const version = read(at('.nvmrc')).trim();
  assert.equal(render.match(/key: NODE_VERSION\s+value: (\S+)/)?.[1], version);
  const workflow = read(at('.github/workflows/validate.yml'));
  const versions = [...workflow.matchAll(/node-version: (\S+)/g)].map(match => match[1]);
  assert.ok(versions.length >= 3 && versions.every(value => value === version));
  assert.match(render, /startCommand: npm start/);
  assert.match(render, /healthCheckPath: \/ready/);
  assert.equal(pkg.scripts.start, 'node backend/src/bootstrap.mjs');
  for (const name of JSON.parse(read(at('frontend/src/features/obs/assets/illustrations.json')))) {
    assert.ok(exists(at('frontend/public/obs-art', name + '.png')), name);
  }
  for (const name of ['scripts/verify-archive.mjs', 'scripts/dev/stream-dashboard.html', 'scripts/ops/cleanup-collections.mjs']) {
    assert.ok(exists(at(name)), name);
  }
});
