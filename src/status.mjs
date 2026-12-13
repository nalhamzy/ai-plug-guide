// A check record -> plain words. Says exactly what was checked and nothing more (honesty rule 3).
import { fmtDate } from './html.mjs';

const REGISTRY = { npm: 'npm', pypi: 'PyPI' };

/**
 * lines: [{tone: 'ok'|'warn'|'bad'|'none', text}] for one connector.
 * `today` is the date of the run that built the page; a part that was not reached tonight says so.
 */
export function checkLines(c, rec, today) {
  const lines = [];
  if (!rec) return [{ tone: 'none', text: 'Not checked yet.' }];
  const missed = (part) => part?.missed === today;

  if (c.type === 'hosted' && c.perAccount) lines.push({ tone: 'none', text: 'The address is different for each account, so we do not check it.' });
  else if (c.type === 'hosted') {
    const e = rec.endpoint;
    if (!e || e.state === 'unchecked') lines.push({ tone: 'none', text: 'Address: not checked today.' });
    else {
      const on = `Checked on ${fmtDate(e.checked)}`;
      const late = missed(e) ? ' Not checked today.' : '';
      if (e.state === 'sign-in') lines.push({ tone: 'ok', text: `${on}: the address answered and asked for sign-in (HTTP ${e.http}).${late}` });
      else if (e.state === 'open') lines.push({ tone: 'ok', text: `${on}: the address answered our first message without asking for sign-in (HTTP ${e.http}).${late}` });
      else if (e.state === 'answering') lines.push({ tone: 'ok', text: `${on}: the address answered (HTTP ${e.http}) but did not accept our unsigned test message.${late}` });
      else lines.push({ tone: 'bad', text: `Not answering our check since ${fmtDate(e.since)}${e.why ? ` (${e.why})` : ''}. Last tried on ${fmtDate(e.checked)}.${late}` });
    }
  }
  if (c.package && REGISTRY[c.package.registry]) {
    const p = rec.package;
    if (!p || (!p.version && !p.gone)) lines.push({ tone: 'none', text: `Package on ${REGISTRY[c.package.registry]}: not checked today.` });
    else if (p.gone) lines.push({ tone: 'bad', text: `Package not found on ${REGISTRY[c.package.registry]} when we looked on ${fmtDate(p.checked)}.` });
    else lines.push({ tone: 'ok', text: `Latest version ${p.version}, released ${fmtDate(p.released)} (${REGISTRY[c.package.registry]}, looked up on ${fmtDate(p.checked)}).${missed(p) ? ' Not checked today.' : ''}` });
  }
  if (c.repo) {
    const r = rec.repo;
    if (!r || (!r.pushed && !r.gone)) lines.push({ tone: 'none', text: 'Repository: not checked today.' });
    else if (r.gone) lines.push({ tone: 'bad', text: `Repository not found when we looked on ${fmtDate(r.checked)}.` });
    else if (r.archived) lines.push({ tone: 'warn', text: `Repository archived by its owner (read-only). Last commit ${fmtDate(r.pushed)}. Looked up on ${fmtDate(r.checked)}.` });
    else lines.push({ tone: 'ok', text: `Repository open, last commit ${fmtDate(r.pushed)}${r.license ? `, licence ${r.license}` : ''} (looked up on ${fmtDate(r.checked)}).` });
  }
  const d = rec.docs;
  if (!d || d.state === 'unchecked') lines.push({ tone: 'none', text: 'Docs link: not checked today (the site did not let our script in).' });
  else if (d.state === 'ok') lines.push({ tone: 'ok', text: `Docs link opened on ${fmtDate(d.checked)}.${missed(d) ? ' Not checked today.' : ''}` });
  else lines.push({ tone: 'bad', text: `Docs link not found since ${fmtDate(d.since)}.` });
  return lines;
}

/** One short phrase and a tone, for tables. */
export function checkBrief(c, rec) {
  if (!rec) return { tone: 'none', text: 'Not checked yet' };
  if (c.type === 'hosted' && !c.perAccount) {
    const e = rec.endpoint;
    if (!e || e.state === 'unchecked') return { tone: 'none', text: 'Not checked today' };
    if (e.state === 'no-answer') return { tone: 'bad', text: `Not answering since ${fmtDate(e.since)}` };
    return { tone: 'ok', text: e.state === 'sign-in' ? 'Answering, asks for sign-in' : 'Answering' };
  }
  if (c.repo && rec.repo?.archived) return { tone: 'warn', text: 'Repository archived' };
  if (rec.package?.gone) return { tone: 'bad', text: 'Package not found' };
  if (rec.repo?.gone) return { tone: 'bad', text: 'Repository not found' };
  if (rec.package?.version) return { tone: 'ok', text: `Version ${rec.package.version}, ${fmtDate(rec.package.released)}` };
  if (rec.repo?.pushed) return { tone: 'ok', text: `Last commit ${fmtDate(rec.repo.pushed)}` };
  if (rec.docs?.state === 'ok') return { tone: 'ok', text: 'Docs link opens' };
  if (rec.docs?.state === 'gone') return { tone: 'bad', text: 'Docs link not found' };
  return { tone: 'none', text: 'Not checked today' };
}

/** The most recent day any part of this connector was really checked. */
export const lastChecked = (rec) => [rec?.endpoint?.checked, rec?.package?.checked, rec?.repo?.checked, rec?.docs?.checked].filter(Boolean).sort().pop() ?? '';

/** The worst tone among a connector's lines, for the card border. */
export const worst = (lines) => (lines.some((l) => l.tone === 'bad') ? 'bad' : lines.some((l) => l.tone === 'warn') ? 'warn' : '');

/**
 * Changes for the "changed this week" lists: our own recorded events, plus package releases, which the
 * registries date themselves (so they show even before our history is a week old).
 */
export function recentChanges(apps, state, today, days = 7) {
  const from = new Date(Date.parse(today) - days * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const app of apps) for (const c of app.connectors) {
    const rec = state.connectors[c.id];
    if (!rec) continue;
    for (const e of rec.events ?? []) if (e.date > from) out.push({ date: e.date, app, c, text: e.text, type: e.type });
    const p = rec.package;
    if (p?.released > from && !(rec.events ?? []).some((e) => e.type === 'version' && e.text.includes(p.version))) out.push({ date: p.released, app, c, text: `Version ${p.version} released`, type: 'version' });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.app.name.localeCompare(b.app.name));
}

/** The day an app page's data last changed: newest source read, newest event, newest release. Not the build day. */
export function lastChanged(app, state, readDates) {
  const dates = [...readDates];
  for (const c of app.connectors) {
    const rec = state.connectors[c.id];
    for (const e of rec?.events ?? []) dates.push(e.date);
    if (rec?.package?.released) dates.push(rec.package.released);
    if (rec?.endpoint?.since) dates.push(rec.endpoint.since);
  }
  return dates.sort().pop();
}
