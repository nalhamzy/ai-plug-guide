// node tools/validate.mjs                 -> checks every file in data/apps and data/assistants
// node tools/validate.mjs data/apps/x.json -> checks the files named
import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { validateApp, validateAssistant } from '../src/schema.mjs';

const root = new URL('../', import.meta.url);
let files = process.argv.slice(2);
if (!files.length) {
  for (const dir of ['data/apps/', 'data/assistants/']) {
    for (const f of readdirSync(new URL(dir, root))) if (f.endsWith('.json')) files.push(new URL(dir + f, root));
  }
}
let bad = 0, ok = 0, dropped = 0;
for (const f of files) {
  const label = typeof f === 'string' ? f : `${f.pathname.split('/').slice(-2).join('/')}`;
  let obj;
  try { obj = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`${label}: not valid JSON: ${e.message}`); bad++; continue; }
  const isAssistant = String(f).replace(/\\/g, '/').includes('/assistants/');
  const errs = isAssistant ? validateAssistant(obj) : validateApp(obj);
  const stem = basename(String(f), '.json');
  if ((obj.slug ?? obj.id) !== stem) errs.push(`file name ${stem}.json must match ${isAssistant ? 'id' : 'slug'}`);
  if (errs.length) { bad++; console.error(`${label}:\n  - ${errs.join('\n  - ')}`); }
  else if (obj.status === 'dropped') dropped++;
  else ok++;
}
console.log(`${ok} ok, ${dropped} dropped, ${bad} with problems`);
process.exit(bad ? 1 : 0);
