// Loads the data files, refuses bad ones (the honesty rules), and works out what each page needs.
import { readFileSync, readdirSync } from 'node:fs';
import { validateApp, validateAssistant, ASSISTANT_IDS } from './schema.mjs';

const root = new URL('../', import.meta.url);

// US monthly searches for "<app> mcp", Google Keyword Planner ranges, pulled 2026-12-13.
// 3 = 10K-100K, 2 = 1K-10K, 1 = 100-1K. Only used to order lists ("popular"); never shown as a number.
const TIER3 = ['figma', 'playwright', 'context7'];
const TIER2 = ['google-ads', 'gmail', 'zapier', 'slack', 'supabase', 'notion', 'shopify', 'obsidian', 'stripe', 'wordpress', 'github', 'jira', 'postgres', 'n8n', 'blender', 'home-assistant', 'hubspot', 'meta-ads', 'salesforce', 'snowflake', 'sentry', 'linear', 'vercel', 'cloudflare', 'confluence', 'google-drive', 'linkedin', 'discord', 'unity', 'chrome-devtools', 'firecrawl', 'aws'];
export const rankOf = (slug) => {
  let i = TIER3.indexOf(slug);
  if (i >= 0) return i;
  i = TIER2.indexOf(slug);
  if (i >= 0) return 100 + i;
  return 1000;
};
export const tierOf = (slug) => (TIER3.includes(slug) ? 3 : TIER2.includes(slug) ? 2 : 1);

export const ASSISTANT_PATH = { claude: '/claude/', 'claude-code': '/claude-code/', chatgpt: '/chatgpt/', cursor: '/cursor/', vscode: '/vs-code/' };

const readDir = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort()
  .map((f) => ({ file: f, obj: JSON.parse(readFileSync(new URL(dir + f, root), 'utf8')) }));

/** Throws with every problem listed if any data file breaks a rule. */
export function loadAll({ appsDir = 'data/apps/', assistantsDir = 'data/assistants/' } = {}) {
  const problems = [];
  const apps = [], dropped = [];
  for (const { file, obj } of readDir(appsDir)) {
    const errs = validateApp(obj);
    if (obj.slug !== file.replace('.json', '')) errs.push('file name must match slug');
    if (errs.length) problems.push(`${appsDir}${file}:\n  - ${errs.join('\n  - ')}`);
    else if (obj.status === 'dropped') dropped.push(obj);
    else apps.push(obj);
  }
  const assistants = [];
  for (const { file, obj } of readDir(assistantsDir)) {
    const errs = validateAssistant(obj);
    if (obj.id !== file.replace('.json', '')) errs.push('file name must match id');
    if (errs.length) problems.push(`${assistantsDir}${file}:\n  - ${errs.join('\n  - ')}`);
    else assistants.push(obj);
  }
  const seen = new Map();
  for (const a of apps) for (const c of a.connectors) {
    if (seen.has(c.id)) problems.push(`connector id ${c.id} is used by both ${seen.get(c.id)} and ${a.slug}`);
    seen.set(c.id, a.slug);
  }
  if (problems.length) throw new Error(`data files break the rules:\n${problems.join('\n')}`);
  assistants.sort((x, y) => ASSISTANT_IDS.indexOf(x.id) - ASSISTANT_IDS.indexOf(y.id));
  apps.sort((x, y) => rankOf(x.slug) - rankOf(y.slug) || x.name.localeCompare(y.name));
  for (const a of apps) a.path = `/connect/${a.slug}/`;
  return { apps, dropped, assistants };
}

/** The connector a reader should look at first: official before community, hosted before package, not deprecated. */
export function mainConnector(app) {
  const score = (c) => (c.type === 'builtin' ? 20 : c.kind === 'official' ? 0 : 10) + (c.stage === 'deprecated' ? 5 : 0) + ({ hosted: 0, builtin: 1, package: 2 }[c.type]);
  return [...app.connectors].sort((a, b) => score(a) - score(b))[0];
}

/**
 * How an app stands with one assistant:
 *   'steps'   the maker's docs give steps for this assistant (they are on the app page)
 *   'builtin' the assistant ships its own connector for the app
 *   'general' no steps from the maker, but the assistant's own docs say it can add this kind of connector
 *   'none'    the assistant's own docs say it cannot use this kind of connector
 */
export function standing(app, assistant) {
  if (app.steps.some((s) => s.assistant === assistant.id)) return 'steps';
  if (app.connectors.some((c) => c.type === 'builtin' && c.assistant === assistant.id)) return 'builtin';
  const usable = app.connectors.filter((c) => c.stage !== 'deprecated' && c.type !== 'builtin');
  if (usable.some((c) => c.type === 'hosted') && assistant.supports.hosted) return 'general';
  if (usable.some((c) => c.type === 'package') && assistant.supports.local) return 'general';
  return 'none';
}

/** Apps to link at the foot of an app page: same job first, then by rank. Never the app itself. */
export function relatedApps(app, apps, n = 6) {
  if (app.related?.length) return app.related.map((s) => apps.find((a) => a.slug === s)).filter(Boolean).slice(0, n);
  const same = apps.filter((a) => a !== app && a.jobs.some((j) => app.jobs.includes(j)));
  const i = apps.indexOf(app);
  // Rotate by the app's own position so the top few apps do not collect every link.
  const rotated = [...same.slice(i % Math.max(same.length, 1)), ...same.slice(0, i % Math.max(same.length, 1))];
  return rotated.slice(0, n);
}

/** Every 'YYYY-MM-DD' "read" date inside a data object. */
export function readDates(obj) {
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      if (v.source?.read) out.push(v.source.read);
      Object.values(v).forEach(walk);
    }
  };
  walk(obj);
  return out;
}
