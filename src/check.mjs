// The nightly check. For each connector, with NO sign-in and NO tool calls:
//   hosted  -> one request to the endpoint: does it answer, and does it ask for sign-in?
//   package -> latest version and release date (npm or PyPI); is the GitHub repository archived?
//   docs    -> does the docs link still open?
// The pure functions at the top turn raw answers into plain facts; tests feed them saved fixtures.
// Rule: when OUR side is the problem (no network, rate limit, a site that refuses scripts), the result is
// "not checked", never "down".
import { CHECK } from './config.mjs';
import { pool, politeFetch } from './net.mjs';

// The first message any MCP client sends. It asks the server who it is; it calls no tool and needs no sign-in.
export const HANDSHAKE = JSON.stringify({
  jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'aiplugguide-check', version: '1.0' } },
});

/**
 * One answer from a hosted endpoint -> what we may say about it.
 * state: 'sign-in' (answers, asks for sign-in) | 'open' (answers without sign-in) | 'answering' (answers, turned
 * our request shape away) | 'no-answer' (gone, server error, or nothing came back) | 'unchecked' (our side).
 */
export function classifyHosted({ status = 0, wwwAuthenticate = '', error = '', networkOk = true }) {
  if (!status) return networkOk ? { state: 'no-answer', why: error || 'no reply' } : { state: 'unchecked', why: 'our network' };
  if (status === 429) return { state: 'unchecked', why: 'rate limited (429)' };
  if (status === 401 || (status === 403 && wwwAuthenticate)) return { state: 'sign-in', http: status };
  if (status >= 200 && status < 300) return { state: 'open', http: status };
  if (status === 404 || status === 410) return { state: 'no-answer', http: status, why: `address not found (${status})` };
  if (status >= 500) return { state: 'no-answer', http: status, why: `server error (${status})` };
  return { state: 'answering', http: status }; // 3xx, 400, 403, 405, 406, 415...
}

/** npm packument -> {version, released}. Throws if the shape is not what npm documents. */
export function parseNpm(doc) {
  const version = doc?.['dist-tags']?.latest;
  const released = doc?.time?.[version];
  if (typeof version !== 'string' || typeof released !== 'string') throw new Error('npm: no dist-tags.latest or time');
  return { version, released: released.slice(0, 10) };
}

/** PyPI JSON -> {version, released}. */
export function parsePypi(doc) {
  const version = doc?.info?.version;
  const files = doc?.releases?.[version] ?? doc?.urls ?? [];
  const times = files.map((f) => f.upload_time_iso_8601 ?? f.upload_time).filter(Boolean).sort();
  if (typeof version !== 'string' || !times.length) throw new Error('pypi: no info.version or upload time');
  return { version, released: times[0].slice(0, 10) };
}

/** GitHub repository JSON -> the four facts we show. */
export function parseGithub(doc) {
  if (typeof doc?.archived !== 'boolean' || typeof doc?.pushed_at !== 'string') throw new Error('github: no archived or pushed_at');
  return { archived: doc.archived, pushed: doc.pushed_at.slice(0, 10), stars: doc.stargazers_count ?? 0, license: doc.license?.spdx_id && doc.license.spdx_id !== 'NOASSERTION' ? doc.license.spdx_id : '' };
}

/** A docs page answer -> ok | gone | unchecked. A site that refuses scripts is "unchecked", not "gone". */
export function classifyDocs({ status = 0 }) {
  if (status >= 200 && status < 300) return { state: 'ok', http: status };
  if (status === 404 || status === 410) return { state: 'gone', http: status };
  return { state: 'unchecked', http: status };
}

const DOWN = (s) => s === 'no-answer';
const UP = (s) => ['sign-in', 'open', 'answering'].includes(s);

/**
 * Merge tonight's raw results into yesterday's record and write down what changed.
 * prev/next records: { endpoint, package, repo, docs, events: [{date, type, text}], first }
 * `today` is 'YYYY-MM-DD'. Returns the new record. Pure: no clock, no network.
 */
export function mergeRecord(prev, tonight, today) {
  const rec = { first: prev?.first ?? today, events: [...(prev?.events ?? [])] };
  const say = (type, text) => rec.events.push({ date: today, type, text });

  if (tonight.endpoint) {
    const t = tonight.endpoint, p = prev?.endpoint;
    if (t.state === 'unchecked') rec.endpoint = p ? { ...p, missed: today } : { state: 'unchecked', missed: today };
    else {
      const sameSide = p && p.state === t.state;
      rec.endpoint = { state: t.state, http: t.http ?? 0, why: t.why ?? '', since: sameSide ? p.since : today, checked: today };
      if (p && p.state !== 'unchecked') {
        if (UP(p.state) && DOWN(t.state)) say('down', 'Stopped answering our check');
        else if (DOWN(p.state) && UP(t.state)) say('up', 'Answering again');
        else if (p.state === 'open' && t.state === 'sign-in') say('sign-in', 'Now asks for sign-in');
        else if (p.state === 'sign-in' && t.state === 'open') say('sign-in', 'No longer asks for sign-in on the first request');
      }
    }
  }
  if (tonight.package) {
    const t = tonight.package, p = prev?.package;
    if (t.unchecked) rec.package = p ? { ...p, missed: today } : { missed: today };
    else if (t.gone) {
      rec.package = { ...(p ?? {}), gone: true, checked: today };
      if (p && !p.gone) say('package-gone', 'Package no longer found in its registry');
    } else {
      rec.package = { version: t.version, released: t.released, checked: today };
      if (p?.version && p.version !== t.version) say('version', `New version ${t.version}`);
    }
  }
  if (tonight.repo) {
    const t = tonight.repo, p = prev?.repo;
    if (t.unchecked) rec.repo = p ? { ...p, missed: today } : { missed: today };
    else if (t.gone) {
      rec.repo = { ...(p ?? {}), gone: true, checked: today };
      if (p && !p.gone) say('repo-gone', 'Repository no longer found');
    } else {
      rec.repo = { archived: t.archived, pushed: t.pushed, stars: t.stars, license: t.license, checked: today };
      if (p && p.archived === false && t.archived) say('archived', 'Repository archived');
      if (p && p.archived === true && !t.archived) say('unarchived', 'Repository no longer archived');
    }
  }
  if (tonight.docs) {
    const t = tonight.docs, p = prev?.docs;
    if (t.state === 'unchecked') rec.docs = p ? { ...p, missed: today, http: p.http } : { state: 'unchecked', missed: today, http: t.http ?? 0 };
    else {
      rec.docs = { state: t.state, http: t.http, since: p?.state === t.state ? p.since : today, checked: today };
      if (p?.state === 'ok' && t.state === 'gone') say('docs-gone', 'Docs page no longer found');
      if (p?.state === 'gone' && t.state === 'ok') say('docs-back', 'Docs page opens again');
    }
  }
  rec.events = rec.events.slice(-30);
  return rec;
}

// ---------------------------------------------------------------------------------------------------------
// The network part.

const ghHeaders = () => ({ Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(CHECK.githubToken ? { Authorization: `Bearer ${CHECK.githubToken}` } : {}) });

/** True when the outside world answers. Two well-known hosts; one is enough. */
export async function networkUp() {
  const r = await Promise.all(['https://registry.npmjs.org/-/ping', 'https://www.iana.org/'].map((u) => politeFetch(u, { tries: 2, timeout: 10000 })));
  return r.some((x) => x.status > 0 && x.status < 500);
}

/**
 * Run the check for every connector. `prev` = { connectors: {id: record} } from the last run.
 * Returns { ran, today, connectors: {id: record}, stats }. Throws if our own network is down,
 * so the build fails and the host keeps serving the last good build.
 */
export async function runCheck(connectors, prev, { now = Date.now(), log = () => {} } = {}) {
  const today = new Date(now).toISOString().slice(0, 10);
  if (!(await networkUp())) throw new Error('nightly check: our own network is down; nothing was checked');
  const stats = { hosted: 0, packages: 0, repos: 0, reposSkipped: 0, docs: 0, requests: 0 };
  const tonight = new Map(connectors.map((c) => [c.id, {}]));

  // GitHub allows 60 unauthenticated requests an hour per address. Check the repositories we have waited
  // longest on first, stop before the limit, and say "not checked today" for the rest.
  const repoBudget = CHECK.githubToken ? Infinity : 50;
  const withRepo = connectors.filter((c) => c.repo)
    .sort((a, b) => String(prev.connectors?.[a.id]?.repo?.checked ?? '').localeCompare(String(prev.connectors?.[b.id]?.repo?.checked ?? '')));
  const repoTurn = new Set(withRepo.slice(0, repoBudget).map((c) => c.id));
  let githubLimited = false;
  const repoCache = new Map(); // several connectors can share one repository

  const jobs = [];
  for (const c of connectors) {
    const t = tonight.get(c.id);
    if (c.type === 'hosted' && !c.perAccount) {
      jobs.push(async () => {
        const r = await politeFetch(c.url, { method: 'POST', body: HANDSHAKE, tries: 3, timeout: 15000, headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' } });
        stats.hosted++; stats.requests++;
        t.endpoint = classifyHosted({ status: r.status, wwwAuthenticate: r.headers.get('www-authenticate') ?? '', error: r.error });
      });
    }
    if (c.package && ['npm', 'pypi'].includes(c.package.registry)) {
      jobs.push(async () => {
        const url = c.package.registry === 'npm'
          ? `https://registry.npmjs.org/${c.package.name.replace('/', '%2F')}`
          : `https://pypi.org/pypi/${encodeURIComponent(c.package.name)}/json`;
        const r = await politeFetch(url, { wantText: true, timeout: 30000 });
        stats.packages++; stats.requests++;
        if (r.status === 404) { t.package = { gone: true }; return; }
        if (r.status !== 200) { t.package = { unchecked: true }; return; }
        try { t.package = (c.package.registry === 'npm' ? parseNpm : parsePypi)(JSON.parse(r.text)); } catch { t.package = { unchecked: true }; }
      });
    }
    if (c.repo) {
      jobs.push(async () => {
        if (!repoTurn.has(c.id) || githubLimited) { stats.reposSkipped++; t.repo = { unchecked: true }; return; }
        const api = c.repo.replace('https://github.com/', 'https://api.github.com/repos/');
        if (!repoCache.has(api)) {
          repoCache.set(api, politeFetch(api, { wantText: true, tries: 2, headers: ghHeaders() }));
          stats.repos++; stats.requests++;
        }
        const r = await repoCache.get(api);
        if (r.status === 404) { t.repo = { gone: true }; return; }
        if (r.status === 403 || r.status === 429) githubLimited = true;
        if (r.status !== 200) { t.repo = { unchecked: true }; return; }
        try { t.repo = parseGithub(JSON.parse(r.text)); } catch { t.repo = { unchecked: true }; }
      });
    }
    jobs.push(async () => {
      const r = await politeFetch(c.docs.split('#')[0], { tries: 2, timeout: 20000 });
      stats.docs++; stats.requests++;
      t.docs = classifyDocs({ status: r.status });
    });
  }
  await pool(jobs, CHECK.concurrency, (job) => job());

  const out = {};
  for (const c of connectors) out[c.id] = mergeRecord(prev.connectors?.[c.id], tonight.get(c.id), today);
  log(`check: ${stats.requests} requests · ${stats.hosted} hosted, ${stats.packages} packages, ${stats.repos} repositories (${stats.reposSkipped} left for another night${githubLimited ? ', GitHub limit reached' : ''}), ${stats.docs} docs links`);
  return { ran: new Date(now).toISOString(), today, connectors: out, stats };
}
