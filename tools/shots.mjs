// Look at built pages the way a reader would, without leaving a server running.
//   node tools/shots.mjs <out-folder> /connect/notion/ /status/ ...
// Serves dist/ on a private local port for the length of the run, opens each path in headless Chrome at
// phone (375) and desktop (1280) width, in light and dark mode, saves a PNG of each, and reports any
// element wider than the screen. Same Chrome method as the studio's mobilecheck.mjs.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [outDir, ...paths] = process.argv.slice(2);
if (!outDir || !paths.length) { console.error('usage: node tools/shots.mjs <out-folder> <path> [path...]'); process.exit(1); }
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(dist, p));
  if (!file.startsWith(resolve(dist)) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9340 + Math.floor(Math.random() * 50);
const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'apg-'))}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 60 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); } }
if (!ver) { console.error('Chrome did not start'); server.close(); process.exit(1); }
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });

mkdirSync(outDir, { recursive: true });
const VIEWS = [['phone', 375, 812, true], ['desktop', 1280, 900, false]];
let problems = 0;
for (const path of paths) {
  for (const [name, width, height, mobile] of VIEWS) for (const scheme of ['light', 'dark']) {
    const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
    const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }, sessionId);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }, sessionId);
    await send('Page.enable', {}, sessionId);
    await send('Page.navigate', { url: origin + path }, sessionId);
    await sleep(1200);
    const expr = `(() => { const w = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth;
      const bad = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); if (r.width === 0) return false;
        let p = el.parentElement; while (p) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return false; p = p.parentElement; }
        return r.right > w + 1; }).slice(0, 3).map(el => el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : '') + ' right=' + Math.round(el.getBoundingClientRect().right));
      return JSON.stringify({ w, sw, bad, h: document.documentElement.scrollHeight, title: document.title, bg: getComputedStyle(document.body).backgroundColor, copy: document.querySelectorAll('.copy').length, js: document.documentElement.classList.contains('js') }); })()`;
    const { result } = await send('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId);
    const v = JSON.parse(result.result.value);
    const overflow = v.sw > v.w + 1 || v.bad.length;
    if (overflow) problems++;
    const full = process.env.FULL === '1';
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(full ? { clip: { x: 0, y: 0, width, height: Math.min(v.h, 6000), scale: 1 } } : {}) }, sessionId);
    const file = join(outDir, `${path.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home'}-${name}-${scheme}.png`);
    writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
    console.log(`${overflow ? 'OVERFLOW' : 'ok      '} ${path} ${name} ${scheme}  bg=${v.bg} copy-buttons=${v.copy} script=${v.js ? 'on' : 'off'}${v.bad.length ? `  ${v.bad.join(', ')}` : ''}${v.sw > v.w + 1 ? `  scrollWidth=${v.sw}` : ''}  -> ${file}`);
    await send('Target.closeTarget', { targetId });
  }
}
ws.close(); ch.kill(); server.close();
process.exit(problems ? 1 : 0);
