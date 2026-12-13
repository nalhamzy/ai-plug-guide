// Editor's aid: read a vendor page the way a browser draws it and print the parts that match a pattern.
//   node tools/page-grep.mjs <url> <pattern> [chars-of-context]
//   DUMP=<file> saves the whole page text as well, for a step-by-step re-read.
// For pages that plain fetch cannot read (drawn by scripts). Prints each match with the text around it,
// and every link address that matches. Reading only: it never signs in and never clicks.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, pattern, ctx = '300'] = process.argv.slice(2);
if (!url || !pattern) { console.error('usage: node tools/page-grep.mjs <url> <pattern> [context]'); process.exit(1); }
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const port = 9460 + Math.floor(Math.random() * 30);
const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'apg-'))}`, '--no-first-run', `--user-agent=${UA}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 60 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); } }
if (!ver) { console.error('Chrome did not start'); process.exit(1); }
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 2000, deviceScaleFactor: 1, mobile: false }, sessionId);
await send('Page.enable', {}, sessionId);
await send('Page.navigate', { url }, sessionId);
await sleep(Number(process.env.WAIT ?? 9000));
const expr = `JSON.stringify({ title: document.title, text: (function () { for (const el of document.querySelectorAll('[hidden]')) el.removeAttribute('hidden'); for (const el of document.querySelectorAll('devsite-selector section, [role=tabpanel]')) { el.style.display = 'block'; el.classList.add('devsite-active'); } return document.body.innerText; })(), hidden: [...document.querySelectorAll('pre, code')].map(e => e.textContent).join('\\n') + '\\n' + (function deep(root) { let out = ''; for (const el of root.querySelectorAll('*')) { if (el.shadowRoot) out += '\\n' + el.shadowRoot.textContent + [...el.attributes].map(a => a.value).join(' ') + deep(el.shadowRoot); } return out; })(document), links: [...document.querySelectorAll('a[href]')].map(a => a.innerText.trim().slice(0, 80) + ' -> ' + a.href) })`;
const { result } = await send('Runtime.evaluate', { expression: expr, returnByValue: true }, sessionId);
const page = JSON.parse(result.result.value);
if (process.env.DUMP) writeFileSync(process.env.DUMP, `${page.title}\n${url}\n\n${page.text}\n\n==== code blocks ====\n${page.hidden.slice(0, 60000)}`);
const re = new RegExp(pattern, 'gi');
const n = Number(ctx);
console.log(`TITLE ${page.title}  (${page.text.length} chars of text)`);
const seen = new Set();
for (const [label, body] of [['TEXT', page.text], ['CODE', page.hidden]]) {
  for (const m of body.matchAll(re)) {
    const cut = body.slice(Math.max(0, m.index - n), m.index + m[0].length + n).trim();
    if (seen.has(cut)) continue;
    seen.add(cut);
    console.log(`--- ${label} @${m.index}\n${cut}`);
    if (seen.size > 12) break;
  }
}
for (const l of new Set(page.links.filter((l) => new RegExp(pattern, 'i').test(l)))) console.log(`LINK ${l}`);
if (!seen.size) console.log('no match in the page text');
ws.close(); ch.kill();
