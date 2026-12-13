// Short hand-written pages. Facts about MCP itself come from modelcontextprotocol.io, read on the date in MCP_READ.
import { layout, esc, href, fmtDate } from './html.mjs';
import { SITE, LEADS, ADS, AFF } from './config.mjs';
import { ASSISTANT_PATH } from './data.mjs';

const MCP_READ = '2026-12-13';
const STATIC_MODIFIED = '2026-12-13'; // change when the words on these pages change

const page = (path, crumb, title, description, body, built, extra = {}) => layout({ title, description, path, body, built, modified: STATIC_MODIFIED, crumbs: [['Home', '/'], [crumb, path]], ...extra });
const out = (url, text) => `<a href="${url}" rel="nofollow noopener">${text}</a>`;

export function whatIsMcpPage({ built, apps, assistants }) {
  const pick = (slug) => apps.find((a) => a.slug === slug);
  const examples = ['notion', 'gmail', 'shopify', 'google-ads', 'slack', 'github'].map(pick).filter(Boolean);
  const qa = [
    ['What does MCP stand for?', 'Model Context Protocol. A protocol is an agreed way for two programs to talk. This one is for AI assistants talking to other apps.'],
    ['Do I need to be a developer to use MCP?', 'Not for hosted connectors. You paste an address into your assistant, or pick the app from a list, and sign in. Connectors that run on your own computer do need a few developer steps: a config file and usually Node.js or Python.'],
    ['Is MCP only for Claude?', 'No. It is an open standard run as a Linux Foundation project. Claude, ChatGPT, Cursor and VS Code can all add MCP connectors, each in its own way.'],
    ['What is the difference between an MCP server and a connector?', 'They are the same thing. "MCP server" is the technical name. Claude and ChatGPT call it a connector or an app in their menus.'],
  ];
  return page('/what-is-mcp/', 'What is MCP?', 'What Is MCP? Model Context Protocol in Plain English',
    'MCP (Model Context Protocol) is the common plug that lets AI assistants like Claude and ChatGPT use your apps. What it is, how it works, and how to start.', `
<h1>What is MCP? The Model Context Protocol in plain English</h1>
<p class="lead">MCP is a common plug between AI assistants and other apps. With it, an assistant like Claude or ChatGPT can look things up in your Notion, your Gmail or your online store, and do things there for you, instead of only chatting.</p>
<p>The project's own site puts it this way: “MCP (Model Context Protocol) is an open-source standard for connecting AI applications to external systems.” It compares MCP to “a USB-C port for AI applications”: one plug shape, so any assistant can connect to any app that has the plug.</p>

<h2>Why it exists</h2>
<p>An assistant on its own only knows what it was trained on and what you type. To answer “which orders shipped late last week?” it has to reach your store. Before MCP, every assistant needed its own custom link to every app. With MCP, the app's maker builds one connector, and every assistant that speaks MCP can use it.</p>

<h2>The three parts</h2>
<div class="scroll"><table><thead><tr><th>Part</th><th>In plain words</th><th>Example</th></tr></thead><tbody>
<tr><td>Host</td><td>The AI app you talk to. It manages the connections.</td><td>Claude, ChatGPT, Cursor</td></tr>
<tr><td>Client</td><td>The piece inside the host that holds one connection to one server. You never see it.</td><td>Built into the assistant</td></tr>
<tr><td>Server</td><td>The connector. A small program, usually made by the app's own company, that offers the app's data and actions to the assistant.</td><td>The Notion connector</td></tr>
</tbody></table></div>

<h2>What a connector can offer</h2>
<ul>
<li><b>Tools:</b> actions the assistant can run, such as “search pages” or “create an invoice”.</li>
<li><b>Resources:</b> data the assistant can read for context, such as a file or a record.</li>
<li><b>Prompts:</b> ready-made templates for common requests.</li>
</ul>
<p>Most connectors today are mainly tools. Each app page on this site lists what its connector can do, taken from the maker's docs.</p>

<h2>Two kinds of connector</h2>
<div class="cols">
<div><h3>Hosted (an address)</h3>
<p>The app's company runs the connector on its own servers. You give your assistant an address that starts with <code>https://</code> and sign in to the app in your browser. Nothing to install. In the standard this way of talking is called Streamable HTTP.</p></div>
<div><h3>On your computer</h3>
<p>You run the connector as a small program on your own machine, and the assistant starts it for you. This needs a config file and often an API key or token. In the standard this is called stdio. Coding assistants use it a lot.</p></div>
</div>
<p>You may also see addresses that end in <code>/sse</code>. That is an older way to reach hosted connectors (HTTP+SSE). The standard has marked it deprecated since its 2025-03-26 version, in favour of Streamable HTTP.</p>

<h2>Signing in</h2>
<p>Hosted connectors usually sign in with OAuth: a browser window opens, you log in to the app as yourself, and you approve what the assistant may reach. The assistant never sees your password. The standard makes sign-in optional, so a few connectors for public data need none. Connectors on your computer normally read a key or token from their settings instead.</p>
<p>A connector can do whatever your sign-in allows it to do. Each app page here lists the access its connector asks for, as the maker describes it.</p>

<h2>Who runs MCP</h2>
<p>MCP is an open project under the Linux Foundation: its governance page says it is established as “Model Context Protocol a Series of LF Projects, LLC”. The current version of the standard is dated 2026-07-28.</p>
<p class="src">Facts on this page: ${out('https://modelcontextprotocol.io/docs/getting-started/intro', 'introduction')}, ${out('https://modelcontextprotocol.io/docs/learn/architecture', 'architecture')}, ${out('https://modelcontextprotocol.io/specification/2026-07-28/basic/transports', 'transports')}, ${out('https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization', 'authorization')}, ${out('https://modelcontextprotocol.io/specification/2026-07-28/deprecated', 'deprecated features')} and ${out('https://modelcontextprotocol.io/community/governance', 'governance')} on modelcontextprotocol.io, read on ${fmtDate(MCP_READ)}.</p>

<h2>How to start</h2>
<ol>
<li>Pick your assistant and see how it adds a connector: ${assistants.map((a) => `<a href="${href(ASSISTANT_PATH[a.id])}">${esc(a.name)}</a>`).join(', ')}.</li>
<li>Pick an app${examples.length ? `: ${examples.map((a) => `<a href="${href(a.path)}">${esc(a.name)}</a>`).join(', ')}, or <a href="${href('/')}#all">all ${apps.length}</a>` : ''}.</li>
<li>Follow the steps for your assistant. Start with one app and one small request, such as “find my notes from Monday”.</li>
</ol>

<h2>Questions</h2>
<dl class="faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>`, built, {
      jsonld: [{ '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
    });
}

export function howWeCheckPage({ built, counts }) {
  return page('/how-we-check/', 'How we check', 'How We Check Connectors Every Night',
    'What our nightly check does and does not prove, where every setup step comes from, and the rules this site follows.', `
<h1>How we check</h1>
<p class="lead">Two things on every app page need explaining: where the steps come from, and what “checked on” means.</p>

<h2>Where the steps come from</h2>
<ul>
<li>Every setup step comes from the connector maker's own documentation. Under each block you see the source and the date we read it: “Steps from the maker's docs, read on a date”.</li>
<li>If we connect something ourselves, the block says so instead: “We connected it ourselves on a date”. We never mix the two labels. Today every block is from the maker's docs.</li>
<li>If a maker has written no steps for an assistant, we do not make some up. The page says so and links to that assistant's general method.</li>
<li>MCP changes fast. If a step here no longer matches the maker's page, the maker's page is right. Follow the source link.</li>
</ul>

<h2>What the nightly check does</h2>
<p>Once a night our script looks at each of the ${counts.connectors} connectors on the site. It signs in to nothing and runs none of a connector's tools.</p>
<div class="scroll"><table><thead><tr><th>Connector kind</th><th>What we do</th><th>What the page then says</th></tr></thead><tbody>
<tr><td>Hosted (an address)</td><td>Send one message to the address: the opening “hello” that every MCP assistant sends first.</td><td>“Answered and asked for sign-in”, “answered without asking for sign-in”, or “not answering since” a date.</td></tr>
<tr><td>Runs on your computer</td><td>Look up the package on npm or PyPI, and the repository on GitHub.</td><td>Latest version and its release date. Whether the repository is archived, and its last commit date.</td></tr>
<tr><td>All</td><td>Open the docs link.</td><td>“Docs link opened”, or “not found since” a date.</td></tr>
</tbody></table></div>

<h2>What the check does not prove</h2>
<ul>
<li>It does not prove the connector works with your account or your plan.</li>
<li>It does not test any tool. We do not sign in, so we cannot.</li>
<li>It does not judge a connector. We list what access a connector asks for, as its maker states it. Whether to grant that access is your decision.</li>
</ul>

<h2>When a check fails on our side</h2>
<p>If our own network is down, or a site turns scripts away, or a rate limit stops us, the page says “not checked today” and keeps the last real result with its date. It never says a connector is down because of a problem on our side. GitHub limits how many repositories we can look up in an hour, so some repositories are looked up every second night.</p>

<h2>Official or community</h2>
<p>“Official” means the connector is made and published by the app's own company. Everything else is “community”, however well known. If we cannot tell, we label it community.</p>

<h2>Found a mistake?</h2>
<p>Each block links to its source. If a page here is out of date, the source link is the fastest way to the current steps.</p>`, built);
}

export function aboutPage({ built, counts }) {
  return page('/about/', 'About', `About ${SITE.name}`,
    `${SITE.name} is an independent set of setup guides for connecting apps to AI assistants with MCP, made by Ideal Intelligence.`, `
<h1>About ${esc(SITE.name)}</h1>
<p class="lead">${esc(SITE.name)} answers one question per page: how do I connect this app to my AI assistant?</p>
<p>There are ${counts.apps} app guides covering ${counts.connectors} connectors. Each one shows which connector is the official one, the steps for each assistant, what the assistant can then do, what access it asks for, and the result of last night's check.</p>
<h2>Who makes it</h2>
<p>Ideal Intelligence, a small independent app and web studio. We are not affiliated with any app or assistant named on this site, and no maker pays to be listed.</p>
<h2>The rules we follow</h2>
<ul>
<li>Steps come from the maker's own docs, with the source and the date we read it. Nothing is written from memory.</li>
<li>An app with no connector we can verify gets no page.</li>
<li>We do not rate connectors or call them good or bad. We list facts.</li>
<li>We use app names as plain words to say what a guide is about. We use no logos.</li>
</ul>
<p><a href="${href('/how-we-check/')}">How we check</a> explains the nightly check in full.</p>
<h2>How the site is paid for</h2>
<p>${ADS.adsenseClient || Object.keys(AFF).length ? 'Some pages carry ads or links that pay us a commission. Those links are labelled where they appear.' : 'Today the site carries no ads and no paid links.'} If that changes, this page and the <a href="${href('/privacy/')}">privacy page</a> will say so first.</p>`, built);
}

export function privacyPage({ built }) {
  return page('/privacy/', 'Privacy', `Privacy: ${SITE.name}`,
    `What ${SITE.name} collects: anonymous visit statistics through Google Analytics, no accounts, no forms, no ads.`, `
<h1>Privacy</h1>
<p class="lead">This site has no accounts and no sign-in. You never give us access to any of your apps: you connect them inside your own assistant.</p>
<h2>What we collect</h2>
<ul>
<li><b>Visit statistics.</b> We use Google Analytics 4 to count page views and see which guides are read. Ad features are switched off. For visitors in the EEA, the UK and Switzerland, analytics cookies stay off and only cookieless pings are sent.</li>
<li><b>Nothing you type.</b> The search box on the home page filters the list inside your browser. It sends nothing to us.</li>
<li><b>Copy buttons</b> work inside your browser only.</li>
</ul>
<h2>What we do not do</h2>
<ul>
<li>${ADS.adsenseClient ? 'This site shows ads from Google AdSense, which may use cookies. See Google\'s ad settings to control that.' : 'No ads and no ad trackers.'}</li>
<li>No selling or sharing of visitor data.</li>
<li>${LEADS.enabled ? 'If you write to us through the contact page, we use your message and address only to reply.' : 'No contact forms and no email collection.'}</li>
</ul>
<h2>Our nightly check</h2>
<p>Our script sends one unsigned request to each connector's public address and reads public package listings. It carries no visitor data.</p>
<h2>Who we are</h2>
<p>${esc(SITE.name)} is run by Ideal Intelligence. Last updated ${fmtDate(STATIC_MODIFIED)}.</p>`, built);
}

/** Only written when the lead box is switched on. */
export function contactPage({ built }) {
  return page('/contact/', 'Contact', 'Get Your Apps Connected to Your AI Assistant',
    'Ask Ideal Intelligence to connect your business apps to your AI assistant for you.', `
<h1>Want this set up for your business?</h1>
<p class="lead">We connect your apps to your assistant, check that each one works with your accounts, and show your team how to use it.</p>
<p>Tell us which apps and which assistant you use: <a href="mailto:${esc(LEADS.email)}">${esc(LEADS.email)}</a></p>`, built);
}

export function notFoundPage({ built }) {
  return layout({
    title: 'Page not found', description: 'That page does not exist.', path: '/404.html', built, noindex: true,
    body: `<h1>Page not found</h1><p>That page does not exist. Try the <a href="${href('/')}">list of all apps</a>.</p>`,
  });
}
