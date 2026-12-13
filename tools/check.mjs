// The nightly check on its own, without building pages.
//   node tools/check.mjs          -> runs the check and saves the result in data/history/
//   node tools/check.mjs --pull   -> no check: copies the live site's history into data/history/ (a backup)
// Neither commits anything.
import { loadAll } from '../src/data.mjs';
import { runCheck } from '../src/check.mjs';
import { loadSeed, loadLive, mergeHistories, saveSeed } from '../src/history.mjs';
import { checkBrief } from '../src/status.mjs';

const seed = loadSeed();
const live = await loadLive();
const prev = mergeHistories(seed, live);
if (process.argv.includes('--pull')) {
  if (!live) { console.error('no live history file to pull (site not deployed yet, or not reachable)'); process.exit(1); }
  saveSeed(prev);
  console.log(`pulled history for ${Object.keys(prev.connectors).length} connectors (live run ${live.ran})`);
  process.exit(0);
}
const { apps } = loadAll();
const connectors = apps.flatMap((a) => a.connectors);
const t0 = Date.now();
const state = await runCheck(connectors, prev, { log: console.log });
saveSeed(state);
const tally = {};
for (const c of connectors) {
  const b = checkBrief(c, state.connectors[c.id]);
  tally[b.tone] = (tally[b.tone] ?? 0) + 1;
  if (b.tone !== 'ok') console.log(`${b.tone.padEnd(4)} ${c.id}: ${b.text}`);
}
const events = connectors.flatMap((c) => (state.connectors[c.id].events ?? []).filter((e) => e.date === state.today).map((e) => `${c.id}: ${e.text}`));
for (const e of events) console.log(`changed  ${e}`);
console.log(`checked ${connectors.length} connectors in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${JSON.stringify(tally)}, ${events.length} changes today`);
