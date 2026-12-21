// node src/build.mjs  -> dist/   (nightly on the host)
// 1. Loads the data files and refuses any that break the honesty rules.
// 2. Runs the nightly check (CHECK=off skips the network and uses the saved history).
// 3. Writes the pages. If the check crashes or our network is down, the build fails on purpose,
//    and the host keeps serving the last good build.
import { mkdirSync, writeFileSync, cpSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadAll, readDates, ASSISTANT_PATH } from './data.mjs';
import { JOBS, BANNED, ASSISTANT_IDS } from './schema.mjs';
import { runCheck } from './check.mjs';
import { loadSeed, loadLive, mergeHistories, saveSeed } from './history.mjs';
import { lastChanged } from './status.mjs';
import { setAssetVersion, abs, DESC_MAX, TITLE_MAX } from './html.mjs';
import { CSS } from './css.mjs';
import { appPage } from './page-app.mjs';
import { homePage, assistantPage, jobPage, statusPage } from './page-hubs.mjs';
import { whatIsMcpPage, howWeCheckPage, aboutPage, privacyPage, contactPage, notFoundPage } from './page-static.mjs';
import { INDEXNOW_KEY, CHECK, LEADS, ADS, AFF } from './config.mjs';

const root = new URL('../', import.meta.url);
const out = new URL('dist/', root);
const t0 = Date.now();
const now = Number(process.env.BUILD_NOW) || Date.now();
const built = now;
const secs = (ms) => (ms / 1000).toFixed(1);

// ---- data
const { apps, dropped, assistants } = loadAll();
const missing = ASSISTANT_IDS.filter((id) => !assistants.some((a) => a.id === id));
if (missing.length) throw new Error(`missing data/assistants file for: ${missing.join(', ')}`);
const connectors = apps.flatMap((a) => a.connectors);

// Scaled-content guard: every app page must carry facts of its own.
const sigs = new Map();
for (const a of apps) {
  const sig = a.can.items.join('|');
  if (sigs.has(sig)) throw new Error(`${a.slug} and ${sigs.get(sig)} list identical capabilities: give each page its own facts or merge them`);
  sigs.set(sig, a.slug);
}

// ---- nightly check
const seed = loadSeed();
let state;
if (CHECK.mode === 'off') {
  const days = Object.values(seed.connectors).flatMap((r) => [r.endpoint?.checked, r.package?.checked, r.repo?.checked, r.docs?.checked]).filter(Boolean).sort();
  const today = days.pop() ?? new Date(now).toISOString().slice(0, 10);
  state = { ran: `${today}T00:00:00.000Z`, today, connectors: seed.connectors, stats: null };
  console.log(`check: skipped (CHECK=off), using saved history from ${today}`);
} else {
  const live = await loadLive();
  console.log(`check: history from ${live ? 'the live site and the repo' : 'the repo only (no live history file yet)'}`);
  state = await runCheck(connectors, mergeHistories(seed, live), { now, log: console.log });
  if (!process.env.RENDER) saveSeed(state); // a local run refreshes the repo copy; the host has nowhere to keep it
}
const tCheck = Date.now();
const today = state.today;

// ---- output
if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });
cpSync(new URL('assets/', root), new URL('assets/', out), { recursive: true });
cpSync(new URL('assets/favicon.svg', root), new URL('favicon.svg', out));
cpSync(new URL('assets/favicon.ico', root), new URL('favicon.ico', out)); // Googlebot asks for this path whatever the page says
setAssetVersion(createHash('sha1').update(readFileSync(new URL('assets/site.js', root))).digest('hex').slice(0, 8));
if (Buffer.byteLength(CSS) > 15000) throw new Error(`inline CSS is ${Buffer.byteLength(CSS)} bytes; keep it under 15 KB`);

const urls = [];
const write = (path, html, { sitemap = true, priority = 0.5, freq = 'weekly', lastmod = today } = {}) => {
  const file = path.endsWith('/') ? `${path}index.html` : path;
  const dest = new URL(`.${file}`, out);
  mkdirSync(new URL('./', dest), { recursive: true });
  writeFileSync(dest, html);
  if (sitemap) urls.push({ path, loc: abs(path), priority, freq, lastmod, file: dest });
};

const ctx = { apps, assistants, state, today, built };
const appMod = new Map();
for (const app of apps) {
  const { html, modified } = appPage({ app, ...ctx });
  appMod.set(app.slug, modified);
  write(app.path, html, { priority: 0.8, freq: 'daily', lastmod: modified });
}
const newest = (list) => list.map((a) => appMod.get(a.slug)).sort().pop() ?? today;
const allMod = newest(apps);
write('/', homePage({ ...ctx, modified: allMod }), { priority: 1, freq: 'daily', lastmod: allMod });
for (const assistant of assistants) {
  const mod = [allMod, ...readDates(assistant)].sort().pop();
  write(ASSISTANT_PATH[assistant.id], assistantPage({ assistant, ...ctx, modified: mod }), { priority: 0.9, lastmod: mod });
}
for (const job of Object.keys(JOBS)) {
  const mine = apps.filter((a) => a.jobs.includes(job));
  if (!mine.length) throw new Error(`job hub ${job} has no apps`);
  write(`/for/${job}/`, jobPage({ job, ...ctx, modified: newest(mine) }), { priority: 0.7, lastmod: newest(mine) });
}
write('/status/', statusPage({ ...ctx, ran: state.ran }), { priority: 0.7, freq: 'daily', lastmod: today });
const counts = { apps: apps.length, connectors: connectors.length };
const STATIC = '2026-12-13';
write('/what-is-mcp/', whatIsMcpPage({ ...ctx, counts }), { priority: 0.8, freq: 'monthly', lastmod: STATIC });
write('/how-we-check/', howWeCheckPage({ ...ctx, counts }), { priority: 0.4, freq: 'monthly', lastmod: STATIC });
write('/about/', aboutPage({ ...ctx, counts }), { priority: 0.3, freq: 'monthly', lastmod: STATIC });
write('/privacy/', privacyPage(ctx), { priority: 0.1, freq: 'yearly', lastmod: STATIC });
if (LEADS.enabled) {
  if (!LEADS.email) throw new Error('LEADS_ENABLED=1 needs LEADS_EMAIL');
  write('/contact/', contactPage(ctx), { priority: 0.3, freq: 'monthly', lastmod: STATIC });
}
write('/404.html', notFoundPage(ctx), { sitemap: false });

// The history the next build will read back from the live site (see src/history.mjs).
mkdirSync(new URL('data/', out), { recursive: true });
writeFileSync(new URL('data/history.json', out), JSON.stringify({ ran: state.ran, connectors: state.connectors }));

writeFileSync(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(new URL('robots.txt', out), `User-agent: *\nAllow: /\nSitemap: ${abs('/sitemap.xml')}\n`);
writeFileSync(new URL(`${INDEXNOW_KEY}.txt`, out), INDEXNOW_KEY);

// ---- refuse to deploy a broken page
const fail = (msg) => { console.error(msg); process.exit(1); };
const known = new Set([...urls.map((u) => u.path), '/404.html', '/favicon.svg', '/assets/site.js', '/assets/og.png', '/assets/icon-180.png']);
const base = new URL(abs('/')).pathname.replace(/\/$/, '');
let bytes = 0;
for (const u of [...urls, { path: '/404.html', file: new URL('404.html', out) }]) {
  const html = readFileSync(u.file, 'utf8');
  bytes += html.length;
  // Template holes. Code blocks are the makers' own text and may hold any word, so they are left out.
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<pre>[\s\S]*?<\/pre>/g, '').replace(/<code>[\s\S]*?<\/code>/g, '');
  const hole = visible.match(/undefined|NaN|\[object Object\]|Infinity/);
  if (hole) fail(`template hole "${hole[0]}" in ${u.path}`);
  const title = html.match(/<title>([^<]*)<\/title>/)[1].replace(/&[a-z#0-9]+;/g, 'x');
  if (title.length > TITLE_MAX) fail(`title over ${TITLE_MAX} chars in ${u.path}`);
  const desc = html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&[a-z#0-9]+;/g, 'x');
  if (desc.length > DESC_MAX) fail(`description over ${DESC_MAX} chars in ${u.path}`);
  if (!html.includes(`<link rel="canonical" href="${abs(u.path)}">`)) fail(`canonical missing or wrong in ${u.path}`);
  // Honesty rule 4: no safety verdicts anywhere a reader can see. Outside links show only a host name; skip those.
  const words = visible.replace(/<a [^>]*rel="[^"]*nofollow[^"]*"[^>]*>[\s\S]*?<\/a>/g, '').replace(/<[^>]+>/g, ' ');
  const verdict = words.match(BANNED);
  if (verdict) fail(`banned safety word "${verdict[0]}" in ${u.path}`);
  // Every internal link must lead to a page this build wrote.
  for (const m of html.matchAll(/href="([^"#?]+)[^"]*"/g)) {
    const h = m[1];
    if (!h.startsWith('/') || h.startsWith('//')) continue;
    const p = h.slice(base.length) || '/';
    if (!known.has(p)) fail(`dead internal link ${h} in ${u.path}`);
  }
}

console.log(`built ${urls.length} pages (+404) in ${secs(Date.now() - t0)}s (check ${secs(tCheck - t0)}s) · ${apps.length} apps, ${connectors.length} connectors, ${assistants.length} assistants, ${dropped.length} dropped · ads ${ADS.adsenseClient ? 'ON' : 'off'}, affiliate links ${Object.keys(AFF).length ? 'ON' : 'off'}, lead box ${LEADS.enabled ? 'ON' : 'off'} · avg page ${Math.round(bytes / (urls.length + 1) / 1024)} KB`);
for (const d of dropped) console.log(`dropped: ${d.slug}: ${d.dropReason}`);
