// Link check: every source URL, docs link and repo link in the data must open.
//   node tools/check-links.mjs                      -> all data files
//   node tools/check-links.mjs data/apps/notion.json -> the files named
// Exit 1 if any link is broken (404, 410, 5xx or no answer after retries).
// A site that refuses scripts (401/403/429 even with a browser User-Agent) is listed as "blocked":
// open those by hand in a browser before trusting them. --strict makes blocked links fail too.
import { readFileSync, readdirSync } from 'node:fs';
import { pool, politeFetch } from '../src/net.mjs';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const strict = args.includes('--strict');
let files = args.filter((a) => !a.startsWith('--'));
if (!files.length) {
  for (const dir of ['data/apps/', 'data/assistants/']) {
    for (const f of readdirSync(new URL(dir, root))) if (f.endsWith('.json')) files.push(new URL(dir + f, root));
  }
}

const where = new Map(); // url -> [file labels]
const add = (url, label) => { if (typeof url === 'string' && url.startsWith('http')) where.set(url, [...(where.get(url) ?? []), label]); };
const walk = (v, label) => {
  if (Array.isArray(v)) v.forEach((x) => walk(x, label));
  else if (v && typeof v === 'object') {
    if (v.source?.url) add(v.source.url, label);
    if (v.docs) add(v.docs, label);
    if (v.repo) add(v.repo, label);
    Object.values(v).forEach((x) => walk(x, label));
  }
};
for (const f of files) {
  const label = String(f).replace(/\\/g, '/').split('/').slice(-1)[0];
  walk(JSON.parse(readFileSync(f, 'utf8')), label);
}

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const results = await pool([...where.keys()], 4, async (url) => {
  const clean = url.split('#')[0];
  let r = await politeFetch(clean, { tries: 3, timeout: 20000 });
  if ([401, 403, 406, 429].includes(r.status) || r.error) {
    const again = await politeFetch(clean, { tries: 2, timeout: 20000, headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml' } });
    if (again.status) r = again;
  }
  return { url, status: r.status, error: r.error };
});

const bad = results.filter((r) => !r.status || r.status === 404 || r.status === 410 || r.status >= 500);
const blocked = results.filter((r) => [401, 403, 406, 429].includes(r.status));
const odd = results.filter((r) => r.status && r.status !== 200 && !bad.includes(r) && !blocked.includes(r));
for (const r of bad) console.error(`BROKEN ${r.status ?? r.error}  ${r.url}  (${[...new Set(where.get(r.url))].join(', ')})`);
for (const r of blocked) console.warn(`blocked ${r.status}  ${r.url}  (${[...new Set(where.get(r.url))].join(', ')})`);
for (const r of odd) console.warn(`odd ${r.status}  ${r.url}`);
console.log(`${results.length} links: ${results.filter((r) => r.status === 200).length} ok, ${blocked.length} blocked to scripts, ${odd.length} odd, ${bad.length} broken`);
process.exit(bad.length || (strict && blocked.length) ? 1 : 0);
