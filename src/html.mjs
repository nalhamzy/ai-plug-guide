// Layout and shared pieces. Plain template strings, no framework.
import { GA_SNIPPET } from './analytics.mjs';
import { SITE, ADS, LEADS } from './config.mjs';
import { CSS } from './css.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const abs = (path) => SITE.url + path;
const BASE = new URL(SITE.url).pathname.replace(/\/$/, ''); // '' at a domain root
export const href = (path) => BASE + path;

/** Plain text with `backticks` -> escaped HTML with <code>. */
export const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

export const TITLE_MAX = 60, DESC_MAX = 155;
/** Trim a description to 155 characters at a word boundary. */
export function fitDescription(d) {
  if (d.length <= DESC_MAX) return d;
  return `${d.slice(0, DESC_MAX - 1).replace(/[\s,.;:–-]+\S*$/, '')}…`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-13' or an ISO time -> '13 Dec 2026' (UTC). */
export function fmtDate(d) {
  const s = String(d).slice(0, 10);
  const [y, m, day] = s.split('-').map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
}

let JS_V = '1';
export const setAssetVersion = (v) => { JS_V = v; };

// Our own mark: a plug. No vendor logos anywhere on the site (honesty rule 6).
const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0b6e52"/><path d="M12 6v6M20 6v6" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M9 12h14v4a7 7 0 0 1-14 0z" fill="#fff"/><path d="M16 23v4" stroke="#9fe3c8" stroke-width="2.6" stroke-linecap="round"/></svg>`;

export const NAV = [['Claude', '/claude/'], ['ChatGPT', '/chatgpt/'], ['Cursor', '/cursor/'], ['Status', '/status/'], ['What is MCP?', '/what-is-mcp/']];

/**
 * jsonld: extra schema.org objects (WebPage is always added). crumbs: [[name, path], ...] incl. the page.
 * modified: 'YYYY-MM-DD', the day this page's data last changed (not the build day).
 */
export function layout({ title, description, path, body, crumbs = [], jsonld = [], data = null, modified, built, noindex = false }) {
  if (title.length > TITLE_MAX) throw new Error(`title over ${TITLE_MAX} chars (${title.length}): ${title}`);
  description = fitDescription(description);
  const canonical = abs(path);
  const graph = [{ '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description, isPartOf: { '@type': 'WebSite', name: SITE.name, url: abs('/') }, ...(modified ? { dateModified: modified } : {}) }];
  if (crumbs.length > 1) graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) })) });
  graph.push(...jsonld);
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
  const ads = ADS.adsenseClient ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADS.adsenseClient)}" crossorigin="anonymous"></script>` : '';
  const crumbHtml = crumbs.length > 1
    ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map(([name, p], i) => (i === crumbs.length - 1 ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${href(p)}">${esc(name)}</a>`)).join(' › ')}</nav>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${GA_SNIPPET}<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${SITE.googleVerification ? `<meta name="google-site-verification" content="${esc(SITE.googleVerification)}">\n` : ''}<meta name="theme-color" content="#0b6e52">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:image" content="${esc(abs('/assets/og.png'))}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${href('/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${href('/assets/icon-180.png')}">
<style>${CSS}</style>
${ld}${ads}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap top-in">
<a class="brand" href="${href('/')}">${LOGO}${esc(SITE.name)}</a>
<nav class="nav" aria-label="Main">${NAV.map(([n, p]) => `<a href="${href(p)}">${esc(n)}</a>`).join('')}</nav>
</div></header>
<main id="main" class="wrap">
${crumbHtml}
${body}
</main>
<footer class="foot"><div class="wrap">
<nav aria-label="Footer"><a href="${href('/')}">All apps</a><a href="${href('/claude/')}">Claude</a><a href="${href('/claude-code/')}">Claude Code</a><a href="${href('/chatgpt/')}">ChatGPT</a><a href="${href('/cursor/')}">Cursor</a><a href="${href('/vs-code/')}">VS Code</a><a href="${href('/status/')}">Status</a><a href="${href('/what-is-mcp/')}">What is MCP?</a><a href="${href('/how-we-check/')}">How we check</a><a href="${href('/about/')}">About</a><a href="${href('/privacy/')}">Privacy</a>${LEADS.enabled ? `<a href="${href('/contact/')}">Contact</a>` : ''}</nav>
<p>${esc(SITE.name)} is an independent guide. It is not affiliated with, endorsed by or sponsored by any app or assistant named here. App and product names belong to their owners and are used only to say what each guide is about.</p>
<p>Setup steps come from each maker's own documentation, with the source and the date we read it. Check the source before you rely on a step.</p>
<p>© ${new Date(built).getUTCFullYear()} Ideal Intelligence.</p>
</div></footer>
${data ? `<script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n` : ''}<script src="${href('/assets/site.js')}?v=${JS_V}" defer></script>
</body>
</html>`;
}

/** At most two per page. Fixed min-height (in CSS) so the page never shifts when the ad loads. Empty while ads are off. */
export function adSlot(which) {
  const slot = ADS.slots[which];
  if (!ADS.adsenseClient || !slot) return '';
  return `<div class="ad" aria-label="Advertisement"><ins class="adsbygoogle" style="display:block;min-height:280px" data-ad-client="${esc(ADS.adsenseClient)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
}

/** "Want this set up for your business?" Empty while the lead box is off. */
export function leadBox(appName) {
  if (!LEADS.enabled) return '';
  return `<aside class="card lead-box"><h2>Want this set up for your business?</h2><p>We can connect ${esc(appName)} and your other apps to your assistant for you, and show your team how to use it.</p><p><a href="${href('/contact/')}?app=${encodeURIComponent(appName)}">Ask about a setup</a></p></aside>`;
}

/** A copyable block. The button appears only when the script is running. */
export function codeBox(code, lang = 'text') {
  return `<div class="codebox"><pre><code data-lang="${esc(lang)}">${esc(code)}</code></pre><button class="copy" type="button">Copy</button></div>`;
}

/** The two labels of honesty rule 2, never mixed up. */
export function sourceLine(label, maker, source) {
  const link = `<a href="${esc(source.url)}" rel="nofollow noopener">${esc(new URL(source.url).hostname.replace(/^www\./, ''))}</a>`;
  if (label === 'own-run') return `<p class="src">We connected it ourselves on ${fmtDate(source.read)}. Notes: ${link}</p>`;
  return `<p class="src">Steps from ${esc(maker)}'s docs, read on ${fmtDate(source.read)}. Source: ${link}</p>`;
}
export function factSource(source, what = 'Source') {
  return `<p class="src">${esc(what)}: <a href="${esc(source.url)}" rel="nofollow noopener">${esc(new URL(source.url).hostname.replace(/^www\./, ''))}</a>, read on ${fmtDate(source.read)}.</p>`;
}

export function stepsHtml(steps) {
  return `<ol class="steps">${steps.map((s) => `<li>${rich(s.text)}${s.code ? codeBox(s.code, s.lang) : ''}</li>`).join('')}</ol>`;
}

export const faqLd = (qa) => ({ '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
export const faqHtml = (qa) => `<dl class="faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${rich(a)}</dd>`).join('')}</dl>`;
