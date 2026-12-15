// The honesty rules, as code. Every data file goes through here before a page is written.
// A missing source URL or read date fails the build (rule 7). Banned safety words fail it too (rule 4).

export const JOBS = {
  marketing: 'Marketing',
  'online-stores': 'Online stores',
  'sales-support': 'Sales and support',
  'notes-docs': 'Notes and docs',
  'code-data': 'Code and data',
};
export const ASSISTANT_IDS = ['claude', 'claude-code', 'chatgpt', 'cursor', 'vscode'];
export const CONNECTOR_TYPES = ['hosted', 'package', 'builtin'];
export const LABELS = ['vendor-docs', 'own-run'];

// Rule 4: no safety verdicts. These words may not appear in any data text or any generated page.
export const BANNED = /\b(safe|safer|safest|safely|unsafe|risky|riskier|risk-free|malicious|dangerous|harmless|secure|securely|insecure|trustworthy|untrustworthy|trusted|untrusted|sketchy|shady)\b/i;

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isUrl = (s) => typeof s === 'string' && /^https:\/\/[^\s"<>]+$/.test(s);
const isText = (s, min = 1) => typeof s === 'string' && s.trim().length >= min;

function checkSource(src, where, errs) {
  if (!src || typeof src !== 'object') { errs.push(`${where}: missing source {url, read}`); return; }
  if (!isUrl(src.url)) errs.push(`${where}: source.url must be an https URL`);
  if (!isDate(src.read)) errs.push(`${where}: source.read must be a YYYY-MM-DD date`);
}

/** Every string in the object, with its path, so the banned-word check sees all of it. Code blocks and URLs are skipped. */
function* strings(v, path = '') {
  if (typeof v === 'string') yield [path, v];
  else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* strings(v[i], `${path}[${i}]`);
  else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (['code', 'url', 'repo', 'docs', 'notes', 'name', 'id', 'slug'].includes(k)) continue;
      yield* strings(x, path ? `${path}.${k}` : k);
    }
  }
}

function checkList(block, where, min, errs) {
  if (!block || !Array.isArray(block.items)) { errs.push(`${where}: needs {items: [...], source}`); return; }
  if (block.items.length < min) errs.push(`${where}: needs at least ${min} items`);
  block.items.forEach((it, i) => {
    const text = typeof it === 'string' ? it : it?.does ?? it?.text;
    if (!isText(text, 3)) errs.push(`${where}.items[${i}]: empty`);
  });
  checkSource(block.source, where, errs);
}

function checkSteps(steps, where, errs) {
  if (!Array.isArray(steps) || steps.length < 1) { errs.push(`${where}: needs at least 1 step`); return; }
  steps.forEach((s, i) => {
    if (!isText(s?.text, 3)) errs.push(`${where}[${i}]: step needs text`);
    if (s.code !== undefined && !isText(s.code)) errs.push(`${where}[${i}]: empty code block`);
  });
}

/** Returns a list of problems. Empty list = the file may become a page. */
export function validateApp(a) {
  const errs = [];
  if (!a || typeof a !== 'object') return ['not an object'];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug ?? '')) errs.push('slug: lowercase words joined by hyphens');
  if (!isText(a.name)) errs.push('name: missing');
  if (!['ok', 'dropped'].includes(a.status)) errs.push('status: "ok" or "dropped"');
  if (a.status === 'dropped') {
    if (!isText(a.dropReason, 10)) errs.push('dropReason: say why, in one or two sentences');
    return errs;
  }
  if (!isText(a.about, 20)) errs.push('about: one sentence on what the app is');
  if (!isText(a.summary, 40)) errs.push('summary: one or two sentences on what connecting it gives you');
  if (!Array.isArray(a.jobs) || !a.jobs.length || a.jobs.some((j) => !JOBS[j])) errs.push(`jobs: one or two of ${Object.keys(JOBS).join(', ')}`);

  const ids = new Set();
  if (!Array.isArray(a.connectors) || !a.connectors.length) errs.push('connectors: at least one');
  for (const [i, c] of (a.connectors ?? []).entries()) {
    const w = `connectors[${i}]`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id ?? '')) errs.push(`${w}.id: lowercase-hyphen id`);
    if (ids.has(c.id)) errs.push(`${w}.id: duplicate ${c.id}`);
    ids.add(c.id);
    if (!isText(c.name)) errs.push(`${w}.name: missing`);
    if (!['official', 'community'].includes(c.kind)) errs.push(`${w}.kind: "official" or "community"`);
    if (!isText(c.maker)) errs.push(`${w}.maker: who makes it`);
    if (!CONNECTOR_TYPES.includes(c.type)) errs.push(`${w}.type: one of ${CONNECTOR_TYPES.join(', ')}`);
    if (c.type === 'hosted' && !isUrl(c.url)) errs.push(`${w}.url: a hosted connector needs its https endpoint`);
    // An address with a part the reader fills in (their own store or account) cannot be checked at night.
    if (c.type === 'hosted' && /[{}]|%7B|\/\/example\./i.test(c.url ?? '') && c.perAccount !== true) errs.push(`${w}.perAccount: this address has a part the reader replaces; set "perAccount": true`);
    if (c.type === 'package') {
      if (!c.package && !c.repo) errs.push(`${w}: a package connector needs package {registry, name} or repo`);
      if (c.package && (!['npm', 'pypi', 'docker', 'other'].includes(c.package.registry) || !isText(c.package.name))) errs.push(`${w}.package: {registry: npm|pypi|docker|other, name}`);
    }
    if (c.type === 'builtin' && !ASSISTANT_IDS.includes(c.assistant)) errs.push(`${w}.assistant: a builtin connector names its assistant`);
    if (c.repo !== undefined && !/^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(c.repo)) errs.push(`${w}.repo: https://github.com/<owner>/<repo> with nothing after it`);
    if (!isUrl(c.docs)) errs.push(`${w}.docs: the page a reader should open for this connector`);
    if (!isText(c.auth)) errs.push(`${w}.auth: oauth | api-key | token | none | other`);
    checkSource(c.source, w, errs);
  }

  checkList(a.can, 'can', 3, errs);
  checkList(a.access, 'access', 1, errs);
  if (a.tools) checkList(a.tools, 'tools', 1, errs);
  if (a.prompts) checkList(a.prompts, 'prompts', 1, errs);
  if (a.limits) checkList(a.limits, 'limits', 1, errs);

  if (!Array.isArray(a.steps) || !a.steps.length) errs.push('steps: at least one assistant block (rule 5)');
  for (const [i, s] of (a.steps ?? []).entries()) {
    const w = `steps[${i}]`;
    if (!ASSISTANT_IDS.includes(s.assistant)) errs.push(`${w}.assistant: one of ${ASSISTANT_IDS.join(', ')}`);
    if (!ids.has(s.connector)) errs.push(`${w}.connector: must be one of this file's connector ids`);
    if (!LABELS.includes(s.label)) errs.push(`${w}.label: "vendor-docs" or "own-run"`);
    if (s.docsBy !== undefined && !isText(s.docsBy)) errs.push(`${w}.docsBy: whose docs the steps come from, or leave it out`);
    checkSteps(s.steps, `${w}.steps`, errs);
    checkSource(s.source, w, errs);
  }
  for (const [i, f] of (a.fixes ?? []).entries()) {
    if (!isText(f.problem, 5) || !isText(f.fix, 5)) errs.push(`fixes[${i}]: needs problem and fix`);
    checkSource(f.source, `fixes[${i}]`, errs);
  }
  for (const [path, s] of strings(a)) {
    const m = s.match(BANNED);
    if (m) errs.push(`${path}: banned safety word "${m[0]}" (rule 4: list the access as a fact, no verdicts)`);
    if (/[—]/.test(s)) errs.push(`${path}: no em dashes; use a comma, colon or full stop`);
  }
  return errs;
}

export function validateAssistant(a) {
  const errs = [];
  if (!ASSISTANT_IDS.includes(a?.id)) errs.push(`id: one of ${ASSISTANT_IDS.join(', ')}`);
  if (!isText(a.name)) errs.push('name: missing');
  if (!isText(a.maker)) errs.push('maker: missing');
  if (a.longName !== undefined && !isText(a.longName)) errs.push('longName: text or leave it out');
  if (!isText(a.intro, 40)) errs.push('intro: two or three plain sentences');
  if (!a.supports || typeof a.supports.hosted !== 'boolean' || typeof a.supports.local !== 'boolean') errs.push('supports: {hosted: bool, local: bool, note, source}');
  else checkSource(a.supports.source, 'supports', errs);
  if (!Array.isArray(a.methods) || !a.methods.length) errs.push('methods: at least one');
  for (const [i, m] of (a.methods ?? []).entries()) {
    const w = `methods[${i}]`;
    if (!isText(m.title)) errs.push(`${w}.title: missing`);
    if (!['hosted', 'local', 'directory'].includes(m.type)) errs.push(`${w}.type: hosted | local | directory`);
    checkSteps(m.steps, `${w}.steps`, errs);
    checkSource(m.source, w, errs);
  }
  for (const key of ['facts', 'fixes']) {
    for (const [i, f] of (a[key] ?? []).entries()) {
      if (key === 'facts' && !isText(f.text, 5)) errs.push(`facts[${i}]: needs text`);
      if (key === 'fixes' && (!isText(f.problem, 5) || !isText(f.fix, 5))) errs.push(`fixes[${i}]: needs problem and fix`);
      checkSource(f.source, `${key}[${i}]`, errs);
    }
  }
  for (const [path, s] of strings(a)) {
    const m = s.match(BANNED);
    if (m) errs.push(`${path}: banned safety word "${m[0]}"`);
    if (/[—]/.test(s)) errs.push(`${path}: no em dashes`);
  }
  return errs;
}
