// The core page: /connect/<app>/. Everything on it comes from the app's data file and last night's check.
import { layout, esc, rich, href, fmtDate, codeBox, stepsHtml, sourceLine, factSource, faqHtml, faqLd, adSlot, leadBox, TITLE_MAX } from './html.mjs';
import { AFF } from './config.mjs';
import { JOBS, ASSISTANT_IDS } from './schema.mjs';
import { mainConnector, standing, relatedApps, readDates, ASSISTANT_PATH } from './data.mjs';
import { checkLines, worst, lastChanged } from './status.mjs';

const list = (names, and = '&') => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${and} ${names.at(-1)}`);
const TITLE_ORDER = ['claude', 'chatgpt', 'cursor', 'vscode', 'claude-code'];

/** Assistants this app has a route to, in the order people search for them. */
export function routes(app, assistants) {
  return TITLE_ORDER.map((id) => assistants.find((a) => a.id === id)).filter((a) => a && standing(app, a) !== 'none');
}

/** "<App> MCP: Connect <App> to Claude, ChatGPT & Cursor", shortened until it fits 60 characters. */
export function appTitle(app, assistants) {
  const names = routes(app, assistants).map((a) => a.name);
  const n = app.name, three = list(names.slice(0, 3)), two = list(names.slice(0, 2));
  const tries = [
    `${n} MCP: Connect ${n} to ${three}`,
    `${n} MCP: Connect to ${three}`,
    `${n} MCP: Setup for ${three}`,
    `${n} MCP: Connect ${n} to ${two}`,
    `${n} MCP: Connect to ${two}`,
    `${n} MCP: Setup for ${two}`,
    `${n} MCP: Setup Guide`,
  ];
  return tries.find((t) => t.length <= TITLE_MAX && !t.endsWith(' to ') && !t.endsWith(' for ')) ?? `${n} MCP`;
}

const KIND = { official: ['off', 'Official'], community: ['com', 'Community'] };
// A connector that ships inside an assistant is made by the assistant's maker: neither the app's own nor community.
const badge = (c) => (c.type === 'builtin' ? '<span class="badge in">Built in</span>' : `<span class="badge ${KIND[c.kind][0]}">${KIND[c.kind][1]}</span>`);
const TYPE_WORDS = {
  hosted: 'Hosted: you give your assistant an address',
  package: 'Runs on your own computer',
  builtin: 'Built into the assistant',
};
const AUTH_WORDS = { oauth: 'Sign in with your account (OAuth)', 'api-key': 'API key', token: 'Access token', none: 'No sign-in', other: 'Other' };
const STAGE_WORDS = { ga: 'Generally available', beta: 'Beta', preview: 'Preview', deprecated: 'Deprecated', unknown: '' };
const REG = { npm: 'npm', pypi: 'PyPI', docker: 'Docker', other: 'Package' };
const host = (u) => new URL(u).hostname.replace(/^www\./, '');
/** host plus the last part of the path, so two pages on one site can be told apart. */
const pageName = (u) => { const x = new URL(u); const last = x.pathname.split('/').filter(Boolean).pop(); return last && /\/issues\/\d+$/.test(x.pathname) ? `${host(u)}: issue ${last}` : last ? `${host(u)}: ${decodeURIComponent(last).replace(/\.(md|html?)$/, '')}` : host(u); };
const ext = (u, text) => `<a href="${esc(u)}" rel="nofollow noopener">${esc(text ?? host(u))}</a>`;

function connectorCard(c, assistants) {
  const rows = [];
  rows.push(['Made by', esc(c.maker)]);
  rows.push(['Kind', c.type === 'builtin' ? `Built into ${esc(assistants.find((a) => a.id === c.assistant)?.name ?? c.assistant)}` : TYPE_WORDS[c.type]]);
  if (c.type === 'hosted') rows.push(['Address', `${codeBox(c.url)}${c.perAccount ? '<span class="small muted">Replace the marked part with your own account or store.</span>' : ''}`]);
  for (const alt of c.altUrls ?? []) rows.push(['Other address', `<code>${esc(alt.url)}</code>${alt.note ? `<br><span class="small muted">${rich(alt.note)}</span>` : ''}`]);
  if (c.package) rows.push([REG[c.package.registry], `<code>${esc(c.package.name)}</code>`]);
  if (c.repo) rows.push(['Code', ext(c.repo, c.repo.replace('https://github.com/', 'github.com/'))]);
  rows.push(['Sign-in', `${esc(AUTH_WORDS[c.auth] ?? c.auth)}${c.authNote ? `<br><span class="small">${rich(c.authNote)}</span>` : ''}`]);
  const stage = STAGE_WORDS[c.stage] ?? '';
  if (stage || c.stageNote) rows.push(['Stage', `${esc(stage)}${stage && c.stageNote ? '<br>' : ''}${c.stageNote ? `<span class="small">${rich(c.stageNote)}</span>` : ''}`]);
  if (c.cost) rows.push(['Plan and price', rich(c.cost)]);
  rows.push(['Docs', ext(c.docs)]);
  return `<div class="card" id="c-${esc(c.id)}"><h3>${esc(c.name)} ${badge(c)}</h3>
<div class="scroll"><table class="facts"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>
${factSource(c.source)}</div>`;
}

function checkCard(app, state, today) {
  const blocks = app.connectors.map((c) => ({ c, lines: checkLines(c, state.connectors[c.id], today) }));
  const tone = worst(blocks.flatMap((b) => b.lines));
  return `<section class="card check ${tone}" aria-label="Nightly check"><h2>Last check</h2>
${blocks.map(({ c, lines }) => `${app.connectors.length > 1 ? `<p><b>${esc(c.name)}</b></p>` : ''}<ul>${lines.map((l) => `<li class="${l.tone}">${esc(l.text)}</li>`).join('')}</ul>`).join('')}
<p class="src">One request a night, with no sign-in and no tool calls. It shows the connector is reachable, not that it works with your account. <a href="${href('/how-we-check/')}">How we check</a></p></section>`;
}

/** Questions answered only with this page's own facts. */
export function appFaq(app, assistants) {
  const main = mainConnector(app);
  const official = app.connectors.filter((c) => c.kind === 'official' && c.type !== 'builtin');
  const community = app.connectors.filter((c) => c.kind === 'community' && c.type !== 'builtin');
  const builtin = app.connectors.filter((c) => c.type === 'builtin');
  const read = fmtDate(main.source.read);
  const qa = [];
  const where = (c) => (c.type === 'hosted' ? `a hosted connector at ${c.url}` : c.package ? `the ${REG[c.package.registry]} package ${c.package.name}` : `code at ${c.repo ?? c.docs}`);
  if (official.length) {
    qa.push([`Is there an official ${app.name} MCP server?`, `Yes. ${official[0].maker} publishes ${official[0].name}: ${where(official[0])}.${official.length > 1 ? ` It also publishes ${list(official.slice(1).map((c) => c.name), 'and')}.` : ''}${official[0].stage === 'deprecated' ? ' Its own docs mark it as deprecated.' : ''}`]);
  } else {
    const parts = [];
    if (community.length) parts.push(`The community-made ${community.length > 1 ? 'connectors' : 'connector'} on this page: ${list(community.map((c) => `${c.name} by ${c.maker}`), 'and')}.`);
    if (builtin.length) parts.push(`Built into an assistant: ${list(builtin.map((c) => `${c.name} by ${c.maker}`), 'and')}.`);
    qa.push([`Is there an official ${app.name} MCP server?`, `Not one from ${app.name}'s own maker that we found when we read the docs on ${read}. ${parts.join(' ')}`]);
  }
  const gpt = assistants.find((a) => a.id === 'chatgpt');
  if (gpt) {
    const st = standing(app, gpt);
    const gptNeeds = gpt.methods.find((m) => m.type === 'hosted')?.needs ?? '';
    const withSteps = ASSISTANT_IDS.filter((id) => app.steps.some((s) => s.assistant === id)).map((id) => assistants.find((a) => a.id === id)?.name).filter(Boolean);
    const a = st === 'steps' ? `Yes. The steps for ChatGPT are on this page, taken from ${app.steps.find((s) => s.assistant === 'chatgpt').source.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]}.`
      : st === 'builtin' ? `ChatGPT has its own ${app.name} connector built in, so you do not add an address yourself.`
        : st === 'general' ? `The docs we read give steps for ${list(withSteps, 'and')}, not for ChatGPT. ChatGPT's own docs say it can add a hosted connector by address, so the general ChatGPT method should apply, but we have not seen it written down for ${app.name}.${gptNeeds ? ` For that method OpenAI's docs say you need: ${gptNeeds}` : ''}`
          : `Not with the connectors on this page. They run on your own computer, and ChatGPT's own docs describe adding connectors by address only.`;
    qa.push([`Does ${app.name} MCP work with ChatGPT?`, a]);
  }
  if (main.type === 'hosted') qa.push([`What is the ${app.name} MCP server URL?`, `${main.url} is the address ${main.maker}'s docs give${main.altUrls?.length ? `. They also list ${main.altUrls[0].url}` : ''}. We last read it there on ${read}.`]);
  else if (main.package) qa.push([`How do I install the ${app.name} MCP server?`, `It is the ${REG[main.package.registry]} package ${main.package.name}, made by ${main.maker}. It runs on your own computer. The exact command for each assistant is in the steps on this page.`]);
  if (main.cost) qa.push([`Is the ${app.name} MCP server free?`, main.cost]);
  else if (main.authNote) qa.push([`How does the ${app.name} connector sign in?`, main.authNote]);
  return qa;
}

export function appPage({ app, apps, assistants, state, today, built }) {
  const main = mainConnector(app);
  const title = appTitle(app, assistants);
  const routeNames = routes(app, assistants).map((a) => a.name);
  const hasOfficial = app.connectors.some((c) => c.kind === 'official' && c.type !== 'builtin');
  const description = `How to connect ${app.name} to ${list(routeNames.slice(0, 3), 'and')} with MCP: ${hasOfficial ? `the official connector from ${main.maker}` : 'the connectors that exist'}, setup steps, what it can do, and last night's check.`;
  const modified = lastChanged(app, state, readDates(app));
  const byId = new Map(app.connectors.map((c) => [c.id, c]));

  // ---- quick facts
  const quick = [];
  quick.push(['Official connector', hasOfficial ? `Yes: ${esc(app.connectors.filter((c) => c.kind === 'official' && c.type !== 'builtin').map((c) => c.name).join(', '))}` : `None found from ${esc(app.name)}'s own maker.`]);
  if (main.type === 'hosted') quick.push(['Address', codeBox(main.url)]);
  else if (main.package) quick.push([REG[main.package.registry], `<code>${esc(main.package.name)}</code>`]);
  quick.push(['Sign-in', esc(AUTH_WORDS[main.auth] ?? main.auth)]);
  const withSteps = TITLE_ORDER.filter((id) => app.steps.some((s) => s.assistant === id)).map((id) => assistants.find((a) => a.id === id)).filter(Boolean);
  quick.push(['Maker\'s steps for', withSteps.map((a) => `<a href="#${a.id}">${esc(a.name)}</a>`).join(', ')]);
  if (AFF[app.slug]) quick.push([`Get ${esc(app.name)}`, `<a href="${esc(AFF[app.slug])}" rel="sponsored nofollow noopener">${esc(app.name)}</a> <span class="small muted">(affiliate link: we may earn a commission)</span>`]);

  // ---- one section per assistant, in the order people search for them
  const ordered = TITLE_ORDER.map((id) => assistants.find((x) => x.id === id)).filter(Boolean);
  const setupSections = ordered.map((a) => {
    const blocks = app.steps.filter((s) => s.assistant === a.id);
    const general = `<a href="${href(ASSISTANT_PATH[a.id])}">how ${esc(a.name)} adds a connector</a>`;
    const head = `<section id="${a.id}"><h3>${esc(app.name)} in ${esc(a.longName ?? a.name)}</h3>`;
    if (blocks.length) {
      return `${head}
${blocks.map((s) => {
    const c = byId.get(s.connector);
    return `${app.connectors.length > 1 ? `<p class="small muted">Using ${esc(c.name)} (${c.type === 'builtin' ? 'built in' : `${c.kind}, ${c.type === 'hosted' ? 'hosted' : 'on your computer'}`}).</p>` : ''}
${s.needs ? `<p><b>You need:</b> ${rich(s.needs)}</p>` : ''}
${stepsHtml(s.steps)}
${sourceLine(s.label, s.docsBy ?? c.maker, s.source)}`;
  }).join('\n')}
<p class="small"><a href="${href(ASSISTANT_PATH[a.id])}">How ${esc(a.name)} adds any connector</a></p></section>`;
    }
    // No steps from the maker for this assistant: say so, and point at the assistant's own general method.
    const st = standing(app, a);
    let p;
    if (st === 'builtin') {
      const c = app.connectors.find((x) => x.type === 'builtin' && x.assistant === a.id);
      p = `${esc(a.name)} has its own ${esc(app.name)} connector built in: ${esc(c.name)}. See ${ext(c.docs, `${c.maker}'s help page`)}.`;
    } else if (st === 'general') {
      const usable = app.connectors.filter((c) => c.stage !== 'deprecated' && c.type !== 'builtin');
      const hosted = usable.find((c) => c.type === 'hosted' && a.supports.hosted);
      const needs = a.methods.find((m) => m.type === (hosted ? 'hosted' : 'local'))?.needs;
      const needsHtml = needs ? ` ${esc(a.maker)}'s docs say you need: ${rich(needs)}` : '';
      p = hosted
        ? `The docs we read have no ${esc(a.name)} steps. ${esc(a.name)} can add a connector by address: use <code>${esc(hosted.url)}</code> and follow ${general}.${needsHtml}`
        : `The docs we read have no ${esc(a.name)} steps. ${esc(a.name)} can run connectors on your computer: follow ${general} with the package details above.${needsHtml}`;
    } else {
      p = `No route found. The connectors here run on your own computer, and ${esc(a.name)}'s docs describe adding connectors by address only (${general}).`;
    }
    return `${head}<p>${p}</p></section>`;
  }).join('\n');

  // ---- history
  const events = app.connectors.flatMap((c) => (state.connectors[c.id]?.events ?? []).map((e) => ({ ...e, c }))).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 8);
  const firsts = app.connectors.map((c) => state.connectors[c.id]?.first).filter(Boolean).sort();
  const historyHtml = events.length
    ? `<ul>${events.map((e) => `<li>${fmtDate(e.date)}: ${esc(e.text)}${app.connectors.length > 1 ? ` (${esc(e.c.name)})` : ''}</li>`).join('')}</ul>`
    : `<p>${firsts.length ? `No changes recorded since we started checking on ${fmtDate(firsts[0])}.` : 'No checks recorded yet.'}</p>`;

  const qa = appFaq(app, assistants);
  const related = relatedApps(app, apps);
  const fixSources = [...new Map((app.fixes ?? []).map((f) => [f.source.url, f.source])).values()];

  const body = `
<h1>${esc(app.name)} MCP: connect ${esc(app.name)} to ${esc(list(routeNames.slice(0, 3), 'and'))}</h1>
<p class="lead">${esc(app.about)} ${esc(app.summary)}</p>
<div class="card"><div class="scroll"><table class="facts"><tbody>${quick.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div></div>
${checkCard(app, state, today)}
${adSlot('top')}
<h2 id="connectors">${app.connectors.length > 1 ? `The ${app.connectors.length} connectors for ${esc(app.name)}` : `The connector for ${esc(app.name)}`}</h2>
${app.connectors.map((c) => connectorCard(c, assistants)).join('\n')}

<h2 id="setup">Set it up</h2>
<ul class="jump">${ordered.map((a) => `<li><a href="#${a.id}">${esc(a.name)}</a></li>`).join('')}</ul>
${setupSections}

<h2 id="can">What your assistant can do in ${esc(app.name)}</h2>
<ul>${app.can.items.map((i) => `<li>${rich(i)}</li>`).join('')}</ul>
${app.tools ? `<details><summary>The connector's tools, by name (${app.tools.items.length})</summary><div class="scroll"><table><thead><tr><th>Tool</th><th>What it does</th></tr></thead><tbody>${app.tools.items.map((t) => `<tr><td><code>${esc(t.name)}</code></td><td>${rich(t.does)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
${factSource(app.can.source)}
${app.prompts ? `<h3>Things to ask, from the docs</h3><ul>${app.prompts.items.map((p) => `<li>“${esc(p)}”</li>`).join('')}</ul>${factSource(app.prompts.source)}` : ''}

<h2 id="access">What access it asks for</h2>
<ul>${app.access.items.map((i) => `<li>${rich(i)}</li>`).join('')}</ul>
${factSource(app.access.source)}
${app.limits ? `<h2 id="limits">Limits</h2><ul>${app.limits.items.map((i) => `<li>${rich(i)}</li>`).join('')}</ul>${factSource(app.limits.source)}` : ''}

${app.fixes?.length ? `<h2 id="fixes">Common problems and fixes</h2>
<dl class="faq">${app.fixes.map((f) => `<dt>${rich(f.problem)}</dt><dd>${rich(f.fix)}</dd>`).join('')}</dl>
<p class="src">From ${fixSources.map((s) => `${ext(s.url, pageName(s.url))}, read on ${fmtDate(s.read)}`).join('; ')}.</p>` : ''}

<h2 id="history">What changed</h2>
${historyHtml}
${adSlot('bottom')}
<h2 id="faq">Questions</h2>
${faqHtml(qa)}
${leadBox(app.name)}
<h2>Related</h2>
<p>${app.jobs.map((j) => `<a class="chip" href="${href(`/for/${j}/`)}">${esc(JOBS[j])}</a>`).join(' ')} ${routes(app, assistants).map((a) => `<a class="chip" href="${href(ASSISTANT_PATH[a.id])}">${esc(a.name)} connectors</a>`).join(' ')}</p>
<ul class="grid">${related.map((r) => `<li><a class="tile" href="${href(r.path)}"><b>${esc(r.name)} MCP</b><span>${esc(r.about)}</span></a></li>`).join('')}</ul>`;

  return {
    modified,
    html: layout({
      title, description, path: app.path, body, built, modified,
      crumbs: [['Home', '/'], ...app.jobs.slice(0, 1).map((j) => [JOBS[j], `/for/${j}/`]), [`${app.name} MCP`, app.path]],
      jsonld: [faqLd(qa.map(([q, a]) => [q, a.replace(/`/g, '')]))],
    }),
  };
}
