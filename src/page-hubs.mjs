// Home, assistant hubs, job hubs and the status page.
import { layout, esc, rich, href, fmtDate, stepsHtml, factSource, sourceLine } from './html.mjs';
import { SITE } from './config.mjs';
import { JOBS } from './schema.mjs';
import { mainConnector, standing, tierOf, ASSISTANT_PATH } from './data.mjs';
import { checkBrief, lastChecked, recentChanges } from './status.mjs';

const dot = (tone) => `<span class="dot ${tone === 'ok' ? '' : tone}"></span>`;
const kindWord = (app) => (app.connectors.some((c) => c.kind === 'official' && c.type !== 'builtin') ? 'Official' : app.connectors.some((c) => c.kind === 'community' && c.type !== 'builtin') ? 'Community' : 'Built-in');
const typeWord = (c) => ({ hosted: 'hosted', package: 'runs on your computer', builtin: 'built in' }[c.type]);
const tile = (a, extra) => `<li data-name="${esc(`${a.name} ${a.slug}`.toLowerCase())}"><a class="tile" href="${href(a.path)}"><b>${esc(a.name)}</b><span>${esc(extra ?? `${kindWord(a)} connector, ${typeWord(mainConnector(a))}`)}</span></a></li>`;

function changesHtml(changes, max = 12) {
  if (!changes.length) return '<p class="muted">No changes in the last 7 days.</p>';
  return `<ul>${changes.slice(0, max).map((c) => `<li>${fmtDate(c.date)}: <a href="${href(c.app.path)}">${esc(c.app.name)}</a> · ${esc(c.c.name)}: ${esc(c.text)}</li>`).join('')}</ul>`;
}

export function homePage({ apps, assistants, state, today, built, modified }) {
  const popular = apps.filter((a) => tierOf(a.slug) >= 2).slice(0, 12);
  const changes = recentChanges(apps, state, today);
  const body = `
<h1>Connect your apps to your AI assistant</h1>
<p class="lead">One plain guide per app: which connector is the official one, the steps for Claude, ChatGPT, Cursor and VS Code, what the assistant can then do, and what access it asks for. Every connector is checked each night.</p>
<label class="small muted" for="q">Find an app</label>
<input class="search" id="q" type="search" placeholder="Notion, Gmail, Shopify…" autocomplete="off">
<p class="small muted" id="q-none" hidden>No guide for that app yet.</p>

<h2>Popular</h2>
<ul class="grid" id="popular">${popular.map((a) => tile(a)).join('')}</ul>

<h2>By assistant</h2>
<p>${assistants.map((a) => `<a class="chip" href="${href(ASSISTANT_PATH[a.id])}">${esc(a.name)}</a>`).join(' ')}</p>

<h2>By job</h2>
<p>${Object.entries(JOBS).map(([j, n]) => `<a class="chip" href="${href(`/for/${j}/`)}">${esc(n)}</a>`).join(' ')}</p>

<h2>Changed this week</h2>
${changesHtml(changes, 8)}
<p class="small"><a href="${href('/status/')}">Every connector and its last check</a></p>

<h2 id="all">All ${apps.length} apps</h2>
<ul class="grid" id="all-apps">${[...apps].sort((x, y) => x.name.localeCompare(y.name)).map((a) => tile(a)).join('')}</ul>

<h2>New to this?</h2>
<p>MCP (Model Context Protocol) is the common plug that lets an AI assistant use your other apps. <a href="${href('/what-is-mcp/')}">What MCP is, in plain English</a>. Each page also says where every step came from and when we read it: <a href="${href('/how-we-check/')}">how we check</a>.</p>`;
  return layout({
    title: 'AI Plug Guide: Connect Your Apps to Claude & ChatGPT',
    description: `Setup guides for ${apps.length} apps: connect Notion, Gmail, Shopify and more to Claude, ChatGPT and Cursor with MCP. Official connectors, steps, nightly checks.`,
    path: '/', body, built, modified,
    jsonld: [{ '@type': 'WebSite', name: SITE.name, url: SITE.url + '/', description: SITE.tagline }],
  });
}

const STANDING_WORDS = {
  steps: 'Steps from the maker\'s docs',
  builtin: 'Built in',
  general: 'General method',
  none: 'No route found',
};

export function assistantPage({ assistant: a, apps, state, built, modified }) {
  const path = ASSISTANT_PATH[a.id];
  const rows = apps.map((app) => ({ app, st: standing(app, a), c: mainConnector(app) }));
  const order = { steps: 0, builtin: 1, general: 2, none: 3 };
  rows.sort((x, y) => order[x.st] - order[y.st] || 0);
  const count = (st) => rows.filter((r) => r.st === st).length;
  const kinds = [a.supports.hosted ? 'hosted connectors (you paste an address)' : '', a.supports.local ? 'connectors that run on your own computer' : ''].filter(Boolean);
  const body = `
<h1>${esc(a.longName ?? a.name)} MCP: how to add a connector</h1>
<p class="lead">${esc(a.intro)}</p>
<div class="card"><p><b>What ${esc(a.name)} can add:</b> ${esc(kinds.join(' and ') || 'see the note')}.</p>
<p>${rich(a.supports.note ?? '')}</p>${factSource(a.supports.source, `${a.maker}'s docs`)}</div>

<h2 id="methods">How to add a connector</h2>
${a.methods.map((m, i) => `<section class="card" id="m${i + 1}"><h3>${esc(m.title)}</h3>
${m.needs ? `<p><b>You need:</b> ${rich(m.needs)}</p>` : ''}
${stepsHtml(m.steps)}
${sourceLine('vendor-docs', a.maker, m.source)}</section>`).join('\n')}

${a.facts?.length ? `<h2 id="facts">Good to know</h2><ul>${a.facts.map((f) => `<li>${rich(f.text)} <span class="small muted">(<a href="${esc(f.source.url)}" rel="nofollow noopener">source</a>, read ${fmtDate(f.source.read)})</span></li>`).join('')}</ul>` : ''}

${a.fixes?.length ? `<h2 id="fixes">Common problems and fixes</h2><dl class="faq">${a.fixes.map((f) => `<dt>${rich(f.problem)}</dt><dd>${rich(f.fix)} <span class="small muted">(<a href="${esc(f.source.url)}" rel="nofollow noopener">source</a>, read ${fmtDate(f.source.read)})</span></dd>`).join('')}</dl>` : ''}

<h2 id="apps">Every app, and where it stands with ${esc(a.name)}</h2>
<p>${count('steps')} apps have ${esc(a.name)} steps written by the app's own maker. ${count('builtin') ? `${count('builtin')} are built into ${esc(a.name)}. ` : ''}${count('general')} have no ${esc(a.name)} steps from the maker, but the general method above should apply. ${count('none') ? `${count('none')} have no route we could find.` : ''}</p>
<div class="scroll"><table><thead><tr><th>App</th><th>Connector</th><th>${esc(a.name)}</th><th>Last check</th></tr></thead><tbody>
${rows.map(({ app, st, c }) => {
    const b = checkBrief(c, state.connectors[c.id]);
    return `<tr><td><a href="${href(app.path)}${st === 'steps' ? `#${a.id}` : ''}">${esc(app.name)}</a></td><td>${kindWord(app)}, ${typeWord(c)}</td><td>${STANDING_WORDS[st]}</td><td>${dot(b.tone)}${esc(b.text)}</td></tr>`;
  }).join('\n')}
</tbody></table></div>
<p class="small muted">"General method" means the app's maker has not written ${esc(a.name)} steps, and ${esc(a.name)}'s own docs say it can add that kind of connector. We have not connected these ourselves.</p>`;
  const titles = {
    claude: 'Claude MCP Connectors: How to Add One, App by App',
    'claude-code': 'Claude Code MCP: Add a Server, App by App',
    chatgpt: 'ChatGPT MCP Connectors: How to Add One, App by App',
    cursor: 'Cursor MCP: Add a Server, App by App',
    vscode: 'VS Code MCP: Add a Server, App by App',
  };
  return layout({
    title: titles[a.id],
    description: `How ${a.name} adds an MCP connector, from ${a.maker}'s own docs, and where ${apps.length} apps stand with ${a.name}: steps, built in, or the general method.`,
    path, body, built, modified,
    crumbs: [['Home', '/'], [a.name, path]],
  });
}

// Hand-written, one per job. Short on purpose: the list below each is the content.
const JOB_INTRO = {
  marketing: ['Marketing apps', 'Connect ad accounts, email tools, SEO tools and analytics to your assistant, so you can ask for a campaign report or a keyword list in plain words instead of opening five dashboards.', 'Ad and analytics connectors usually sign in with the same account you use in the app, and many are read-only. Each page says which.'],
  'online-stores': ['Online store and money apps', 'Connect your store, payments and bookkeeping to your assistant: look up orders, check payouts, draft product pages, pull an invoice list.', 'Several of these makers publish more than one connector: one for developers building on the platform and one for the business itself. Each page says who each connector is for.'],
  'sales-support': ['Sales and support apps', 'Connect your CRM, help desk and chat tools, so your assistant can find a customer, sum up a ticket thread or draft a reply with the real record in front of it.', 'On team plans an admin often has to allow the connector first. Each page lists what the maker says about that.'],
  'notes-docs': ['Notes, docs and work tracking apps', 'Connect the places your notes, documents and tasks live, so your assistant can find a page, sum up a project or add a task without you copying text back and forth.', 'Most of these sign in with your own account and can see what you can see. Each page lists the access the maker describes.'],
  'code-data': ['Code, data and developer tools', 'Connect code hosts, databases, cloud accounts, browsers and design tools to a coding assistant such as Claude Code, Cursor or VS Code.', 'Many of these run on your own computer and take a token or a database address. Each page gives the maker\'s own setup block to copy.'],
};

export function jobPage({ job, apps, state, built, modified }) {
  const [h, p1, p2] = JOB_INTRO[job];
  const mine = apps.filter((a) => a.jobs.includes(job));
  const path = `/for/${job}/`;
  const body = `
<h1>${esc(h)}: connect them to your AI assistant</h1>
<p class="lead">${esc(p1)}</p>
<p>${esc(p2)}</p>
<div class="scroll"><table><thead><tr><th>App</th><th>What your assistant can do</th><th>Connector</th><th>Last check</th></tr></thead><tbody>
${mine.map((app) => {
    const c = mainConnector(app);
    const b = checkBrief(c, state.connectors[c.id]);
    return `<tr><td><a href="${href(app.path)}">${esc(app.name)}</a></td><td>${esc(app.summary)}</td><td>${kindWord(app)}, ${typeWord(c)}</td><td>${dot(b.tone)}${esc(b.text)}</td></tr>`;
  }).join('\n')}
</tbody></table></div>
<h2>Other jobs</h2>
<p>${Object.entries(JOBS).filter(([j]) => j !== job).map(([j, n]) => `<a class="chip" href="${href(`/for/${j}/`)}">${esc(n)}</a>`).join(' ')}</p>`;
  const titles = {
    marketing: 'MCP for Marketing: Connect Ads, Email & SEO Tools to AI',
    'online-stores': 'MCP for Online Stores: Connect Your Shop & Payments',
    'sales-support': 'MCP for Sales & Support: Connect CRM & Help Desk',
    'notes-docs': 'MCP for Notes & Docs: Connect Your Workspace to AI',
    'code-data': 'MCP for Code & Data: Connect Dev Tools to AI',
  };
  return layout({
    title: titles[job],
    description: `${mine.length} ${h.toLowerCase()} you can connect to Claude, ChatGPT and Cursor with MCP: ${mine.slice(0, 5).map((a) => a.name).join(', ')} and more, each checked nightly.`,
    path, body, built, modified,
    crumbs: [['Home', '/'], [JOBS[job], path]],
  });
}

export function statusPage({ apps, state, today, built, ran }) {
  const changes = recentChanges(apps, state, today);
  const all = apps.flatMap((app) => app.connectors.map((c) => ({ app, c, rec: state.connectors[c.id] })));
  const briefs = all.map((x) => ({ ...x, b: checkBrief(x.c, x.rec) }));
  const n = (tone) => briefs.filter((x) => x.b.tone === tone).length;
  const body = `
<h1>Connector status: last night's check</h1>
<p class="lead">${all.length} connectors for ${apps.length} apps. Last run: ${fmtDate(ran)} (UTC). ${n('ok')} fine, ${n('warn') + n('bad')} with something to note, ${n('none')} not checked today.</p>
<p class="small muted">Each night we send one request per connector with no sign-in and no tool calls, look up the latest package version, and open the docs link. It shows a connector is reachable and still published. It does not show that it works with your account. <a href="${href('/how-we-check/')}">How we check</a></p>
<h2>Changes in the last 7 days</h2>
${changesHtml(changes, 60)}
<h2>All connectors</h2>
<div class="scroll"><table><thead><tr><th>App</th><th>Connector</th><th>Kind</th><th>Last check</th><th>Checked</th></tr></thead><tbody>
${briefs.sort((x, y) => x.app.name.localeCompare(y.app.name)).map(({ app, c, rec, b }) => `<tr><td><a href="${href(app.path)}">${esc(app.name)}</a></td><td>${esc(c.name)}</td><td>${c.type === 'builtin' ? 'Built in' : `${c.kind === 'official' ? 'Official' : 'Community'}, ${typeWord(c)}`}</td><td>${dot(b.tone)}${esc(b.text)}</td><td>${lastChecked(rec) ? fmtDate(lastChecked(rec)) : ''}</td></tr>`).join('\n')}
</tbody></table></div>`;
  return layout({
    title: 'MCP Server Status: Nightly Check of Every Connector',
    description: `Last night's check of ${all.length} MCP connectors for ${apps.length} apps: which answered, which ask for sign-in, new versions, and what changed this week.`,
    path: '/status/', body, built, modified: today,
    crumbs: [['Home', '/'], ['Status', '/status/']],
  });
}
