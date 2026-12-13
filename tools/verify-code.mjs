// Editor's aid: does each copyable block in the data really appear on the page it cites?
//   node tools/verify-code.mjs [--browser] [slug ...]
// For every step with a `code` block it fetches the block's source page (also the page's .md twin and, for a
// GitHub repository, the raw README), strips tags, and looks for the block ignoring white space.
// With --browser, a block not found that way is looked for again in the page as headless Chrome draws it
// (text of every element, hidden tabs included, plus link addresses).
// "found" is strong evidence. "MISSING" means read that page by hand: pages drawn by scripts cannot be read this way.
import { readFileSync, readdirSync } from 'node:fs';
import { pool, politeFetch } from '../src/net.mjs';

const root = new URL('../', import.meta.url);
const useBrowser = process.argv.includes('--browser');
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const files = readdirSync(new URL('data/apps/', root)).filter((f) => f.endsWith('.json') && (!want.length || want.includes(f.replace('.json', ''))));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' };
const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\\u003c/g, '<').replace(/\\u003e/g, '>').replace(/\\"/g, '"').replace(/\\n/g, ' ');
const squash = (s) => s.replace(/\s+/g, '');
const cache = new Map();
async function pageText(url) {
  if (cache.has(url)) return cache.get(url);
  const clean = url.split('#')[0];
  const tries = [clean];
  const gh = clean.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/?$/);
  if (gh) tries.push(`https://raw.githubusercontent.com/${gh[1]}/${gh[2]}/HEAD/README.md`);
  const blob = clean.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
  if (blob) tries.push(`https://raw.githubusercontent.com/${blob[1]}/${blob[2]}/${blob[3]}`);
  if (!gh && !blob && !/\.(md|html?)$/.test(clean)) tries.push(`${clean.replace(/\/$/, '')}.md`);
  const p = (async () => {
    let all = '';
    for (const u of tries) {
      const r = await politeFetch(u, { wantText: true, tries: 2, timeout: 25000, headers: UA });
      if (r.status === 200) all += `\n${r.text}`;
    }
    return squash(decode(all)) + squash(all);
  })();
  cache.set(url, p);
  return p;
}
const jobs = [];
for (const f of files) {
  const app = JSON.parse(readFileSync(new URL(`data/apps/${f}`, root), 'utf8'));
  if (app.status !== 'ok') continue;
  app.steps.forEach((s, i) => s.steps.forEach((st, j) => { if (st.code) jobs.push({ slug: app.slug, where: `${s.assistant}[${i}].${j}`, code: st.code, url: s.source.url }); }));
}
let found = 0;
const missing = [];
await pool(jobs, 4, async (j) => {
  const text = await pageText(j.url);
  if (!text.length) { missing.push({ ...j, why: 'page unreadable' }); return; }
  if (text.includes(squash(j.code))) { found++; return; }
  // A long block may be split by the page into tabs; accept it when every non-trivial line is there.
  const lines = j.code.split('\n').map((l) => squash(l)).filter((l) => l.length > 8);
  const hit = lines.filter((l) => text.includes(l)).length;
  if (lines.length && hit === lines.length) { found++; return; }
  missing.push({ ...j, why: `${hit}/${lines.length} lines found` });
});
if (useBrowser && missing.length) {
  const { spawn } = await import('node:child_process');
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const port = 9400 + Math.floor(Math.random() * 50);
  const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'apg-'))}`, '--no-first-run', `--user-agent=${UA['User-Agent']}`, 'about:blank'], { stdio: 'ignore' });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let ver;
  for (let i = 0; i < 60 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(250); } }
  if (ver) {
    const ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    let id = 0; const pending = new Map();
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
    const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
    const drawn = new Map();
    for (const m of [...missing]) {
      const url = m.url.split('#')[0];
      if (!drawn.has(url)) {
        const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
        const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
        await send('Page.enable', {}, sessionId);
        await send('Page.navigate', { url }, sessionId);
        await sleep(9000);
        const { result } = await send('Runtime.evaluate', { expression: `document.title + ' ' + document.documentElement.textContent + ' ' + [...document.querySelectorAll('a[href]')].map(a => a.href).join(' ') + (function deep(root) { let out = ''; for (const el of root.querySelectorAll('*')) { if (el.shadowRoot) out += ' ' + el.shadowRoot.textContent + [...el.attributes].map(a => a.value).join(' ') + deep(el.shadowRoot); } return out; })(document)`, returnByValue: true }, sessionId);
        drawn.set(url, { text: squash(String(result?.result?.value ?? '')), title: '' });
        await send('Target.closeTarget', { targetId });
      }
      const text = drawn.get(url).text;
      const lines = m.code.split('\n').map((l) => squash(l)).filter((l) => l.length > 8);
      const whole = text.includes(squash(m.code));
      const hit = lines.filter((l) => text.includes(l)).length;
      if (whole || (lines.length && hit === lines.length)) { found++; missing.splice(missing.indexOf(m), 1); }
      else m.why += `; in Chrome ${hit}/${lines.length} lines, page text ${text.length} chars`;
    }
    ws.close();
  }
  ch.kill();
}
for (const m of missing.sort((a, b) => a.slug.localeCompare(b.slug))) console.log(`MISSING ${m.slug} ${m.where} (${m.why}) ${m.url}\n        ${m.code.replace(/\s+/g, ' ').slice(0, 110)}`);
console.log(`${jobs.length} code blocks: ${found} found on their source page, ${missing.length} to read by hand`);
