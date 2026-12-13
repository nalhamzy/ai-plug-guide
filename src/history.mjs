// Where the check history lives.
//   data/history/<connector-id>.json   the copy in the repo (one small file per connector)
//   <site>/data/history.json           the copy the live site serves, written by every build
// A host like Render builds from a clean checkout, so last night's result is not on disk. Each build
// therefore reads the live site's own history file first and carries it forward. The repo copy is the
// seed for the very first build and the backup if the live file cannot be read.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { SITE } from './config.mjs';
import { politeFetch } from './net.mjs';

const root = new URL('../', import.meta.url);
const dir = new URL('data/history/', root);

const lastTouched = (rec) => [rec?.endpoint?.checked, rec?.package?.checked, rec?.repo?.checked, rec?.docs?.checked, rec?.first].filter(Boolean).sort().pop() ?? '';

export function loadSeed() {
  const connectors = {};
  if (!existsSync(dir)) return { connectors };
  for (const f of readdirSync(dir)) if (f.endsWith('.json')) connectors[f.replace('.json', '')] = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  return { connectors };
}

/** Writes one file per connector and removes the files of connectors that are no longer in the data. */
export function saveSeed(state) {
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (f.endsWith('.json') && !(f.replace('.json', '') in state.connectors)) rmSync(new URL(f, dir));
  for (const [id, rec] of Object.entries(state.connectors)) writeFileSync(new URL(`${id}.json`, dir), `${JSON.stringify(rec, null, 1)}\n`);
}

/** The live site's history, or null if it cannot be read (first deploy, site down, not JSON). */
export async function loadLive() {
  const r = await politeFetch(`${SITE.url}/data/history.json`, { wantText: true, tries: 2, timeout: 15000 });
  if (r.status !== 200) return null;
  try {
    const j = JSON.parse(r.text);
    return j && typeof j.connectors === 'object' ? j : null;
  } catch { return null; }
}

/** Per connector, keep whichever copy was checked more recently. */
export function mergeHistories(seed, live) {
  const connectors = { ...seed.connectors };
  for (const [id, rec] of Object.entries(live?.connectors ?? {})) {
    if (!connectors[id] || lastTouched(rec) >= lastTouched(connectors[id])) connectors[id] = rec;
  }
  return { connectors };
}
