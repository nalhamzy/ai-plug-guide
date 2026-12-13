// Tell Bing, Yandex, Seznam, Naver and the other IndexNow engines that pages changed.
// Run AFTER the deploy is live (the engines fetch /<key>.txt from the site to check the ping is ours).
//   node tools/indexnow.mjs /guides/foo/ /guides/bar/      # specific paths
//   node tools/indexnow.mjs --all                           # every URL in the live sitemap
import { INDEXNOW_KEY, SITE } from '../src/config.mjs';

const host = new URL(SITE.url).host;
const args = process.argv.slice(2);
let urls;
if (args.includes('--all')) {
  const xml = await (await fetch(`${SITE.url}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
} else {
  urls = args.map((p) => (p.startsWith('http') ? p : SITE.url.replace(/\/$/, '') + p));
}
if (!urls.length) { console.error('no URLs'); process.exit(1); }

const keyCheck = await fetch(`${SITE.url}/${INDEXNOW_KEY}.txt`);
if (!keyCheck.ok || (await keyCheck.text()).trim() !== INDEXNOW_KEY) {
  console.error(`key file not live at ${SITE.url}/${INDEXNOW_KEY}.txt: deploy first`); process.exit(1);
}
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${SITE.url}/${INDEXNOW_KEY}.txt`, urlList: urls.slice(0, 10000) }),
});
// 200 = received, 202 = accepted pending key check. 4xx = something is wrong.
console.log(`IndexNow: ${res.status} for ${urls.length} URLs`);
if (res.status >= 400) { console.error(await res.text()); process.exit(1); }
