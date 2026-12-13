import { createServer } from 'node:http';
import { readdir, stat, readFile } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.argv[2] || process.cwd());
const port = Number(process.env.STREAM_PORT || 4178);
const ignored = new Set(['node_modules', '.git', '.codex', '.agents', '.aws', 'dist', 'dist-rebuild', 'playwright-report', 'test-results', 'build', 'coverage', 'artifacts', 'backups', '.backups.local']);
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.css', '.scss', '.html', '.vue', '.svelte', '.py', '.rs', '.go', '.java', '.cs', '.sql', '.md']);
const page = await readFile(join(dirname(fileURLToPath(import.meta.url)), 'stream-dashboard.html'));
let previous = new Map();
let ready = false;
let scanning = false;
let count = 0;
let events = [];
const started = Date.now();
const totals = { created: 0, updated: 0, deleted: 0 };

function category(path) {
  const ext = extname(path).toLowerCase();
  if (/(^|[\\/])[^\\/]*(test|spec)[^\\/]*$/i.test(path)) return 'Kiểm thử';
  if (['.css', '.scss', '.html', '.jsx', '.tsx', '.vue', '.svelte'].includes(ext)) return 'Giao diện';
  if (ext === '.md') return 'Tài liệu';
  if (ext === '.sql') return 'Dữ liệu';
  return 'Mã nguồn';
}
async function scan(dir, result) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    if (entry.name.startsWith('.') || ignored.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await scan(path, result);
    else if (entry.isFile() && extensions.has(extname(entry.name).toLowerCase())) {
      try { const info = await stat(path); result.set(path, `${info.mtimeMs}:${info.size}`); } catch { /* File may have moved. */ }
    }
  }
}
async function refresh() {
  if (scanning) return;
  scanning = true;
  try {
    const current = new Map();
    await scan(root, current);
    if (ready) {
      const changes = new Map();
      function record(path, action) {
        const type = category(path);
        const key = `${type}|${action}`;
        const item = changes.get(key) || { type, action, amount: 0 };
        item.amount++;
        changes.set(key, item);
      }
      for (const [path, value] of current) {
        if (!previous.has(path)) record(path, 'created');
        else if (previous.get(path) !== value) record(path, 'updated');
      }
      for (const path of previous.keys()) if (!current.has(path)) record(path, 'deleted');
      for (const { type, action, amount } of changes.values()) {
        count += amount;
        totals[action] += amount;
        events.unshift({ type, action, amount, time: Date.now() });
      }
      events = events.slice(0, 12);
    }
    previous = current;
    ready = true;
  } finally { scanning = false; }
}
await refresh();
setInterval(() => void refresh(), 2000);
createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ count, events, totals, started }));
  } else if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page);
  } else { res.writeHead(404); res.end(); }
}).listen(port, '127.0.0.1', () => {
  console.log(`Man hinh stream: http://127.0.0.1:${port}`);
  console.log(`Dang theo doi: ${root}`);
  console.log('Nhan Ctrl+C de dung.');
});
