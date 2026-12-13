// node --test     (offline: everything here reads saved fixtures or the repo's own data files)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateApp, validateAssistant, BANNED } from '../src/schema.mjs';
import { classifyHosted, classifyDocs, parseNpm, parsePypi, parseGithub, mergeRecord } from '../src/check.mjs';
import { checkLines, checkBrief, recentChanges, lastChanged } from '../src/status.mjs';
import { loadAll, standing, mainConnector, readDates } from '../src/data.mjs';
import { loadSeed, mergeHistories } from '../src/history.mjs';
import { appPage, appTitle, appFaq } from '../src/page-app.mjs';
import { homePage, assistantPage, jobPage, statusPage } from '../src/page-hubs.mjs';
import { whatIsMcpPage, howWeCheckPage, aboutPage, privacyPage } from '../src/page-static.mjs';
import { layout, fitDescription, TITLE_MAX, DESC_MAX } from '../src/html.mjs';
import { JOBS } from '../src/schema.mjs';

const fx = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const acme = () => { const a = fx('app-acme-notes.json'); a.path = `/connect/${a.slug}/`; return a; };
const assistants = fx('assistants.json');
const built = Date.parse('2026-12-13T03:00:00Z');

/** What a reader can see: no scripts, styles, code blocks or outside-link host names. */
const visibleText = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<pre>[\s\S]*?<\/pre>/g, '').replace(/<code>[\s\S]*?<\/code>/g, '')
  .replace(/<a [^>]*rel="[^"]*nofollow[^"]*"[^>]*>[\s\S]*?<\/a>/g, '').replace(/<[^>]+>/g, ' ');
const meta = (html) => ({
  title: html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"),
  description: html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"),
  canonical: html.match(/<link rel="canonical" href="([^"]*)"/)[1],
  ld: JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]),
});

// ------------------------------------------------------------------ honesty rules
test('the fixture app passes the rules', () => {
  assert.deepEqual(validateApp(acme()), []);
  for (const a of assistants) assert.deepEqual(validateAssistant(a), []);
});

test('rule 7: a missing source URL or read date fails', () => {
  const a = acme(); delete a.steps[0].source;
  assert.match(validateApp(a).join('\n'), /steps\[0\]: missing source/);
  const b = acme(); b.steps[1].source.read = 'last week';
  assert.match(validateApp(b).join('\n'), /steps\[1\]: source\.read/);
  const c = acme(); c.can.source.url = 'docs.acme.example';
  assert.match(validateApp(c).join('\n'), /can: source\.url/);
  const d = acme(); delete d.connectors[0].source;
  assert.match(validateApp(d).join('\n'), /connectors\[0\]: missing source/);
  const e = acme(); delete e.fixes[0].source.read;
  assert.match(validateApp(e).join('\n'), /fixes\[0\]: source\.read/);
});

test('rule 4: safety verdicts are refused in data', () => {
  for (const word of ['safe', 'unsafe', 'risky', 'malicious', 'secure', 'dangerous', 'trusted']) {
    const a = acme(); a.access.items[0] = `This connector is ${word} to use.`;
    assert.match(validateApp(a).join('\n'), /banned safety word/, word);
  }
  const ok = acme(); ok.access.items[0] = 'The maker runs a safety review before each release.'; // "safety" as a noun is a fact, not a verdict
  assert.deepEqual(validateApp(ok), []);
});

test('rule 5: no page without substance', () => {
  const a = acme(); a.steps = [];
  assert.match(validateApp(a).join('\n'), /steps: at least one assistant block/);
  const b = acme(); b.can.items = ['Search'];
  assert.match(validateApp(b).join('\n'), /can: needs at least 3 items/);
  const d = { slug: 'acme-notes', name: 'Acme Notes', status: 'dropped' };
  assert.match(validateApp(d).join('\n'), /dropReason/);
  assert.deepEqual(validateApp({ ...d, dropReason: 'No connector found that we could verify.' }), []);
});

test('rule 2: the two labels are the only ones, and steps must point at a real connector', () => {
  const a = acme(); a.steps[0].label = 'tested';
  assert.match(validateApp(a).join('\n'), /label: "vendor-docs" or "own-run"/);
  const b = acme(); b.steps[0].connector = 'someone-elses';
  assert.match(validateApp(b).join('\n'), /must be one of this file's connector ids/);
});

test('every real data file passes, and every step block has a source URL and a date', () => {
  const { apps, assistants: real } = loadAll(); // throws with the full list if any file breaks a rule
  assert.ok(apps.length >= 1);
  for (const app of apps) {
    for (const s of app.steps) {
      assert.match(s.source.url, /^https:\/\//, `${app.slug} step source`);
      assert.match(s.source.read, /^\d{4}-\d{2}-\d{2}$/, `${app.slug} step date`);
    }
    for (const c of app.connectors) assert.match(c.source.read, /^\d{4}-\d{2}-\d{2}$/, `${app.slug} connector date`);
  }
  for (const a of real) for (const m of a.methods) assert.match(m.source.url, /^https:\/\//);
});

// ------------------------------------------------------------------ 60 / 155
test('titles stay within 60 characters and descriptions within 155', () => {
  for (const name of ['Notion', 'Google Search Console', 'Home Assistant', 'A Very Long Product Name For Business Teams', 'X']) {
    const a = acme(); a.name = name;
    const t = appTitle(a, assistants);
    assert.ok(t.length <= TITLE_MAX, `${t} (${t.length})`);
    assert.ok(t.startsWith(`${name} MCP`), t);
  }
  assert.equal(appTitle(acme(), assistants), 'Acme Notes MCP: Connect Acme Notes to Claude, ChatGPT & Cursor'.length <= 60 ? 'Acme Notes MCP: Connect Acme Notes to Claude, ChatGPT & Cursor' : 'Acme Notes MCP: Connect to Claude, ChatGPT & Cursor');
  const long = 'word '.repeat(60).trim();
  assert.ok(fitDescription(long).length <= DESC_MAX);
  assert.throws(() => layout({ title: 'x'.repeat(61), description: 'd', path: '/', body: '', built }), /title over 60/);
});

test('every real page keeps the limits', () => {
  const { apps, assistants: real } = loadAll();
  if (real.length < 5) return; // assistants not written yet
  const state = loadSeed();
  const ctx = { apps, assistants: real, state, today: '2026-12-13', built };
  const pages = [
    ...apps.map((app) => appPage({ app, ...ctx }).html),
    homePage({ ...ctx, modified: '2026-12-13' }),
    ...real.map((assistant) => assistantPage({ assistant, ...ctx, modified: '2026-12-13' })),
    ...Object.keys(JOBS).filter((job) => apps.some((a) => a.jobs.includes(job))).map((job) => jobPage({ job, ...ctx, modified: '2026-12-13' })),
    statusPage({ ...ctx, ran: '2026-12-13T03:00:00Z' }),
    whatIsMcpPage({ ...ctx, counts: { apps: apps.length, connectors: 1 } }), howWeCheckPage({ ...ctx, counts: { apps: 1, connectors: 1 } }),
    aboutPage({ ...ctx, counts: { apps: 1, connectors: 1 } }), privacyPage(ctx),
  ];
  for (const html of pages) {
    const m = meta(html);
    assert.ok(m.title.length <= TITLE_MAX, `${m.title} (${m.title.length})`);
    assert.ok(m.description.length <= DESC_MAX, `${m.description} (${m.description.length})`);
    const bad = visibleText(html).match(BANNED);
    assert.equal(bad, null, `banned safety word "${bad?.[0]}" on ${m.canonical}`);
    assert.equal(visibleText(html).match(/undefined|NaN|\[object Object\]/), null, `template hole on ${m.canonical}`);
  }
});

// ------------------------------------------------------------------ the check parser, from saved answers
test('hosted answers: sign-in, open, gone, and our own side', () => {
  const h = fx('hosted-answers.json');
  assert.deepEqual(classifyHosted(h.notion), { state: 'sign-in', http: 401 });
  assert.deepEqual(classifyHosted(h.context7), { state: 'open', http: 200 });
  assert.equal(classifyHosted(h.gone).state, 'no-answer');
  assert.equal(classifyHosted({ status: 405 }).state, 'answering');
  assert.equal(classifyHosted({ status: 403 }).state, 'answering');
  assert.equal(classifyHosted({ status: 403, wwwAuthenticate: 'Bearer' }).state, 'sign-in');
  assert.equal(classifyHosted({ status: 503 }).state, 'no-answer');
  assert.equal(classifyHosted({ status: 0, error: 'ETIMEDOUT' }).state, 'no-answer');
  // our side: never "down"
  assert.equal(classifyHosted({ status: 0, error: 'ENOTFOUND', networkOk: false }).state, 'unchecked');
  assert.equal(classifyHosted({ status: 429 }).state, 'unchecked');
});

test('package and repository answers', () => {
  const npm = parseNpm(fx('npm-notion-mcp-server.json'));
  assert.match(npm.version, /^\d+\.\d+\.\d+/);
  assert.match(npm.released, /^\d{4}-\d{2}-\d{2}$/);
  const pypi = parsePypi(fx('pypi-mcp-server-fetch.json'));
  assert.match(pypi.version, /^\d{4}\.\d+\.\d+$/);
  assert.match(pypi.released, /^\d{4}-\d{2}-\d{2}$/);
  const live = parseGithub(fx('github-notion-mcp-server.json'));
  assert.equal(live.archived, false);
  assert.match(live.pushed, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(parseGithub(fx('github-archived.json')).archived, true);
  assert.throws(() => parseNpm({ name: 'x' }), /npm/);
  assert.throws(() => parseGithub({ message: 'API rate limit exceeded' }), /github/);
  assert.equal(classifyDocs({ status: 200 }).state, 'ok');
  assert.equal(classifyDocs({ status: 404 }).state, 'gone');
  assert.equal(classifyDocs({ status: 403 }).state, 'unchecked'); // a site that refuses scripts is not "gone"
  assert.equal(classifyDocs({ status: 0 }).state, 'unchecked');
});

test('history: what changed is written down, and a missed night is not a change', () => {
  const day1 = mergeRecord(undefined, { endpoint: { state: 'sign-in', http: 401 }, docs: { state: 'ok', http: 200 } }, '2026-12-13');
  assert.equal(day1.events.length, 0, 'the first check is not a change');
  assert.equal(day1.endpoint.since, '2026-12-13');

  const day2 = mergeRecord(day1, { endpoint: { state: 'sign-in', http: 401 }, docs: { state: 'ok', http: 200 } }, '2026-12-14');
  assert.equal(day2.events.length, 0);
  assert.equal(day2.endpoint.since, '2026-12-13');
  assert.equal(day2.endpoint.checked, '2026-12-14');

  const missed = mergeRecord(day2, { endpoint: { state: 'unchecked' }, docs: { state: 'unchecked', http: 403 } }, '2026-12-15');
  assert.equal(missed.endpoint.state, 'sign-in', 'keeps the last real result');
  assert.equal(missed.endpoint.checked, '2026-12-14');
  assert.equal(missed.endpoint.missed, '2026-12-15');
  assert.equal(missed.events.length, 0);

  const down = mergeRecord(missed, { endpoint: { state: 'no-answer', http: 503, why: 'server error (503)' }, docs: { state: 'gone', http: 404 } }, '2026-12-16');
  assert.deepEqual(down.events.map((e) => e.type), ['down', 'docs-gone']);
  assert.equal(down.endpoint.since, '2026-12-16');
  const stillDown = mergeRecord(down, { endpoint: { state: 'no-answer', http: 503 }, docs: { state: 'gone', http: 404 } }, '2026-12-17');
  assert.equal(stillDown.endpoint.since, '2026-12-16');
  assert.equal(stillDown.events.length, 2);
  const up = mergeRecord(stillDown, { endpoint: { state: 'sign-in', http: 401 }, docs: { state: 'ok', http: 200 } }, '2026-12-18');
  assert.deepEqual(up.events.map((e) => e.type), ['down', 'docs-gone', 'up', 'docs-back']);

  const p1 = mergeRecord(undefined, { package: { version: '1.0.0', released: '2026-11-01' }, repo: { archived: false, pushed: '2026-11-01', stars: 5, license: 'MIT' } }, '2026-12-13');
  const p2 = mergeRecord(p1, { package: { version: '1.1.0', released: '2026-12-14' }, repo: { archived: true, pushed: '2026-11-01', stars: 5, license: 'MIT' } }, '2026-12-14');
  assert.deepEqual(p2.events.map((e) => e.type), ['version', 'archived']);
  assert.match(p2.events[0].text, /New version 1\.1\.0/);
  const p3 = mergeRecord(p2, { package: { unchecked: true }, repo: { unchecked: true } }, '2026-12-15');
  assert.equal(p3.package.version, '1.1.0');
  assert.equal(p3.package.missed, '2026-12-15');
  assert.equal(p3.events.length, 2);
});

test('the check line says exactly what was checked', () => {
  const a = acme();
  const [hosted, local] = a.connectors;
  const rec = mergeRecord(undefined, { endpoint: classifyHosted(fx('hosted-answers.json').notion), docs: { state: 'ok', http: 200 } }, '2026-12-13');
  const lines = checkLines(hosted, rec, '2026-12-13').map((l) => l.text);
  assert.equal(lines[0], 'Checked on 13 Dec 2026: the address answered and asked for sign-in (HTTP 401).');
  assert.equal(lines[1], 'Docs link opened on 13 Dec 2026.');
  assert.deepEqual(checkBrief(hosted, rec), { tone: 'ok', text: 'Answering, asks for sign-in' });

  const down = mergeRecord(rec, { endpoint: { state: 'no-answer', http: 503, why: 'server error (503)' }, docs: { state: 'unchecked', http: 403 } }, '2026-12-14');
  assert.match(checkLines(hosted, down, '2026-12-14')[0].text, /^Not answering our check since 14 Dec 2026 \(server error \(503\)\)/);
  assert.equal(checkBrief(hosted, down).text, 'Not answering since 14 Dec 2026');

  const missed = mergeRecord(rec, { endpoint: { state: 'unchecked' }, docs: { state: 'unchecked' } }, '2026-12-14');
  assert.match(checkLines(hosted, missed, '2026-12-14')[0].text, /Checked on 13 Dec 2026.*Not checked today\.$/);

  const pk = mergeRecord(undefined, { package: { version: '2.6.2', released: '2026-12-10' }, repo: { archived: true, pushed: '2026-12-10', stars: 1, license: 'MIT' }, docs: { state: 'ok', http: 200 } }, '2026-12-13');
  const pl = checkLines(local, pk, '2026-12-13').map((l) => l.text);
  assert.match(pl[0], /^Latest version 2\.6\.2, released 10 Dec 2026 \(npm/);
  assert.match(pl[1], /^Repository archived by its owner/);
  assert.equal(checkBrief(local, pk).text, 'Repository archived');
  assert.equal(checkLines(hosted, undefined, '2026-12-13')[0].text, 'Not checked yet.');
});

test('history copies: the newer one wins per connector', () => {
  const seed = { connectors: { a: { first: '2026-12-01', endpoint: { checked: '2026-12-10' } }, b: { first: '2026-12-01', docs: { checked: '2026-12-12' } } } };
  const live = { connectors: { a: { first: '2026-12-01', endpoint: { checked: '2026-12-12' } }, b: { first: '2026-12-01', docs: { checked: '2026-12-11' } } } };
  const m = mergeHistories(seed, live);
  assert.equal(m.connectors.a.endpoint.checked, '2026-12-12');
  assert.equal(m.connectors.b.docs.checked, '2026-12-12');
  assert.deepEqual(mergeHistories(seed, null), seed);
});

// ------------------------------------------------------------------ one full page from a fixture
test('a full app page renders from the fixture', () => {
  const app = acme();
  const state = { connectors: {
    'acme-notes-official': mergeRecord(undefined, { endpoint: { state: 'sign-in', http: 401 }, docs: { state: 'ok', http: 200 } }, '2026-12-12'),
    'acme-notes-local': mergeRecord(mergeRecord(undefined, { package: { version: '1.0.0', released: '2026-11-01' }, repo: { archived: false, pushed: '2026-12-01', stars: 3, license: 'MIT' }, docs: { state: 'ok', http: 200 } }, '2026-12-12'),
      { package: { version: '1.1.0', released: '2026-12-13' }, repo: { archived: false, pushed: '2026-12-13', stars: 3, license: 'MIT' }, docs: { state: 'ok', http: 200 } }, '2026-12-13'),
  } };
  const { html, modified } = appPage({ app, apps: [app], assistants, state, today: '2026-12-13', built });
  const m = meta(html);
  assert.equal(m.title, appTitle(app, assistants));
  assert.ok(m.title.length <= 60 && m.description.length <= 155);
  assert.match(m.canonical, /\/connect\/acme-notes\/$/);
  const types = m.ld['@graph'].map((g) => g['@type']);
  assert.deepEqual(types, ['WebPage', 'BreadcrumbList', 'FAQPage']);
  assert.equal(m.ld['@graph'][0].dateModified, '2026-12-13');
  assert.equal(modified, '2026-12-13', 'the page changed when the new version came out, not on the build day');

  // the two labels, never mixed up
  assert.match(html, /Steps from Acme Inc\.'s docs, read on 1 Dec 2026\./);
  assert.match(html, /We connected it ourselves on 2 Dec 2026\./);
  assert.equal((html.match(/We connected it ourselves/g) ?? []).length, 1);
  // official and community
  assert.match(html, /<span class="badge off">Official<\/span>/);
  assert.match(html, /<span class="badge com">Community<\/span>/);
  // the check, the history and the copy buttons
  assert.match(html, /Checked on 12 Dec 2026: the address answered and asked for sign-in \(HTTP 401\)\. Not checked today\.|Checked on 12 Dec 2026: the address answered and asked for sign-in \(HTTP 401\)\./);
  assert.match(html, /13 Dec 2026: New version 1\.1\.0 \(acme-notes-mcp-server\)/);
  assert.ok((html.match(/class="copy"/g) ?? []).length >= 3);
  // an assistant the maker wrote no steps for gets the general method, not invented steps
  assert.match(html, /id="chatgpt"><h3>Acme Notes in ChatGPT<\/h3><p>The docs we read have no ChatGPT steps/);
  assert.equal(standing(app, assistants.find((a) => a.id === 'chatgpt')), 'general');
  assert.equal(standing(app, assistants.find((a) => a.id === 'claude')), 'steps');
  assert.equal(mainConnector(app).id, 'acme-notes-official');
  // every FAQ answer is on the page
  for (const [q] of appFaq(app, assistants)) assert.ok(html.includes(q.replace(/&/g, '&amp;')), q);
  // footer: independent, not affiliated
  assert.match(html, /independent guide\. It is not affiliated with/);
  // nothing a reader can see breaks rule 4 or leaks a template hole; money hooks are off
  assert.equal(visibleText(html).match(BANNED), null);
  assert.equal(visibleText(html).match(/undefined|NaN|\[object Object\]/), null);
  assert.ok(!html.includes('adsbygoogle') && !html.includes('class="card lead-box"') && !html.includes('rel="sponsored'));
  assert.deepEqual(readDates(app).sort().pop(), '2026-12-02');
  assert.equal(lastChanged(app, { connectors: {} }, readDates(app)), '2026-12-02');
  assert.equal(recentChanges([app], state, '2026-12-13').length, 1);
});

test('a connector that only runs on your computer has no ChatGPT route in the fixture', () => {
  const app = acme();
  app.connectors = [app.connectors[1]];
  app.steps = [{ ...app.steps[1], connector: 'acme-notes-local' }];
  assert.deepEqual(validateApp(app), []);
  const gpt = assistants.find((a) => a.id === 'chatgpt');
  assert.equal(standing(app, gpt), 'none');
  assert.ok(!appTitle(app, assistants).includes('ChatGPT'));
  const { html } = appPage({ app, apps: [app], assistants, state: { connectors: {} }, today: '2026-12-13', built });
  assert.match(html, /id="chatgpt"><h3>Acme Notes in ChatGPT<\/h3><p>No route found\. The connectors here run on your own computer/);
  assert.match(html, /Not checked yet\./);
});
