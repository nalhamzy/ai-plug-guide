// Polite network helpers: at most a few requests in flight, retry with backoff, and a User-Agent that names the site.
import { SITE } from './config.mjs';

export const USER_AGENT = `AIPlugGuide-check/1.0 (+${SITE.url}/how-we-check/)`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Run fn over items with at most `size` running at once. Keeps the input order. */
export async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return out;
}

/**
 * One request, retried on network errors, 429 and 5xx. Never throws.
 * Returns {status, headers, text, error}. `error` is set (and status is 0) when nothing answered.
 */
export async function politeFetch(url, { method = 'GET', headers = {}, body, tries = 3, timeout = 15000, wantText = false, backoff = 1500 } = {}) {
  let last = { status: 0, headers: new Headers(), text: '', error: 'not tried' };
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(backoff * 2 ** (i - 1));
    try {
      const res = await fetch(url, {
        method, body, redirect: 'follow', signal: AbortSignal.timeout(timeout),
        headers: { 'User-Agent': USER_AGENT, Accept: '*/*', ...headers },
      });
      let text = '';
      if (wantText) text = await res.text();
      else res.body?.cancel().catch(() => {});
      last = { status: res.status, headers: res.headers, text, error: '' };
      if (res.status !== 429 && res.status < 500) return last;
    } catch (e) {
      last = { status: 0, headers: new Headers(), text: '', error: e.cause?.code || e.name || String(e) };
    }
  }
  return last;
}
