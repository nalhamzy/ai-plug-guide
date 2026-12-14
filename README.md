# AI Plug Guide

A static site with one page per app that explains how to connect that app to Claude, ChatGPT, Cursor
and VS Code through MCP. Each page says which connector is the official one, gives the maker's own
setup steps with the source link and the date we read it, lists what the connector can do and what
access it asks for, and shows the result of a nightly check.

Version 1: 84 pages. 68 app pages at `/connect/<app>/`, 5 assistant hubs, 5 job hubs at `/for/<job>/`,
`/status/`, `/what-is-mcp/`, `/how-we-check/`, `/about/`, `/privacy/` and the home page.

Status on 2026-12-13: **live** at https://ai-plug-guide.onrender.com (the owner said yes to publishing).
Public repo https://github.com/nalhamzy/ai-plug-guide, Render static site, daily rebuild task on this PC.
In Google Search Console since 2026-12-14, with the sitemap submitted.

## Build

Plain Node (20 or newer), no packages to install.

```
node src/build.mjs        build into dist/ and run the nightly check (about 35 seconds)
CHECK=off node src/build.mjs   build from the saved check results, no network (under 1 second)
node --test               15 tests
node tools/validate.mjs   check every data file against the rules
node tools/check-links.mjs     open every source link once
```

The build stops with an error when:

- a data file has a block with no source link or no read date, or uses a safety word (safe, unsafe, risky, ...);
- a title is over 60 characters or a description is over 155;
- a page contains `undefined`, `NaN`, `Infinity` or `[object Object]`;
- an internal link points at a page that does not exist;
- two apps have the same "what it can do" list;
- our own network is down during the check (so the host keeps the last good build).

## Where things are

```
data/apps/<slug>.json        one file per app (steps, sources, connectors). data/SCHEMA.md has the format and rules.
data/assistants/<id>.json    claude, claude-code, chatgpt, cursor, vscode
data/history/<id>.json       last check result per connector (the repo copy)
data/dropped-research/       research kept for apps that did not get a page
src/                         build.mjs, page templates, check.mjs, schema.mjs (the rules), config.mjs (settings)
tools/                       validate, check-links, check, verify-code, page-grep, shots, indexnow
test/                        node --test, with saved answers as fixtures (runs offline)
```

The rebuild script and the business notes are in the studio repo:
`C:\Users\PC\Documents\GitHub\IdealIntelligenceMobileApps\ops\growth\ai-plug-guide\`
(`rebuild.ps1`, `AFFILIATES.md`, `BUILD_PROMPT.md`).

## Settings (environment variables)

| Name | What it does | Default |
|---|---|---|
| `SITE_URL` | The site's address, used in canonical links, the sitemap and the history read-back | `https://ai-plug-guide.onrender.com` |
| `GSC_TOKEN` | Google Search Console verification tag. Not needed: the site is verified through the GA tag | empty (no tag) |
| `CHECK` | `off` builds from saved results without any network | on |
| `GITHUB_TOKEN` | Optional. Lifts GitHub's limit of 60 lookups an hour. A secret: set it on the host, never in the repo | empty |
| `LEADS_ENABLED` | `1` shows the "want this set up for you?" box and the contact page | off |
| `LEADS_EMAIL` | Where the lead box sends people | empty |
| `ADSENSE_CLIENT` | AdSense publisher id | empty (no ads) |

The analytics tag is the studio's shared GA4 property `G-LGG5NC67BR` (in `src/analytics.mjs`).
The IndexNow key is in `src/config.mjs` and is written to `dist/<key>.txt`. It is a public value by design.

## Money hooks: all off

- Ads: `ADS.adsenseClient` is empty. No ad code is on any page.
- Affiliate links: the `AFF` map in `src/config.mjs` is empty. The programs that exist are listed in
  `ops\growth\ai-plug-guide\AFFILIATES.md` in the studio repo. None has been joined.
- Lead box: `LEADS.enabled` is false. No page shows it.

Turning any of these on needs the owner's yes.

## The honesty rules (enforced in `src/schema.mjs` and the tests)

1. Setup steps come from the maker's docs or from our own run, never from memory. Every block has
   the page it was read on and the date.
2. Two labels, never mixed: "Steps from <maker>'s docs, read on <date>" and "We connected it
   ourselves on <date>". Version 1 has no own-run steps: nobody signed in to anything.
3. The check line says exactly what was checked.
4. No safety verdicts about anyone's connector. The page states what access it asks for, as a fact.
5. No page without steps for at least one assistant and a list of what the connector can do.
   Apps that fail this are `"status": "dropped"` with the reason (LinkedIn and Google Maps in version 1).
6. App names are plain words. No logos. The footer says the site is independent.

## The nightly check

`src/check.mjs`, run by every build. Per connector it makes:

- one POST of the MCP `initialize` message to a hosted address, with no sign-in and no tool calls.
  401 means "answered and asked for sign-in", 2xx "answered", 404/410/5xx "not answering our check".
  Addresses that differ per account are not checked, and the page says so;
- one lookup of the latest version on npm or PyPI;
- one lookup of the repository on GitHub (archived or not, last commit, licence). GitHub allows 60 of
  these an hour without a token, so a run checks at most 50, the stalest first; the rest say "not
  checked today";
- one GET of the docs link.

About 250 requests a run. The page wording comes from `src/status.mjs`.

History: a host like Render builds from a clean checkout, so each build reads the live site's own
`/data/history.json` first, carries it forward and writes the new one. `data/history/` in the repo is
the seed for the first build and the backup. A local build refreshes it.

## Deploy

- Public GitHub repo `nalhamzy/ai-plug-guide`, branch `main`. A push deploys by itself.
- Render static site `ai-plug-guide`, service id `srv-dcfc7a8473hc73a65km0`. Build command
  `node --test && node src/build.mjs`, publish folder `dist`, `SITE_URL` and `NODE_VERSION=22` set
  as environment variables. A failed test or a failed check stops the build, and Render keeps the
  last good one.
- Daily rebuild: Windows task "AI Plug Guide nightly rebuild", every day at 12:20 local time, runs
  `ops\growth\ai-plug-guide\rebuild.ps1` in the studio repo. The script asks Render to deploy again
  and the build runs the check. Log: `%LOCALAPPDATA%\ai-plug-guide-rebuild.log`.
  **The task only runs while this PC is on.** A missed day is harmless: pages keep the last check with
  its real date.
- Search Console: the URL-prefix property `https://ai-plug-guide.onrender.com/` was added on
  2026-12-14 from the studio's main session. Google verified it through the Google Analytics tag, so
  **the GA tag must stay on the site** and `GSC_TOKEN` stays empty. `sitemap.xml` was submitted and
  Google found 84 pages.

Build minutes: the first Render deploy took 24 seconds from start to live (2026-12-13), which bills
as 1 minute. One rebuild a day is about 30 minutes a month, plus 1 minute per push. Render's free
plan gives 500 minutes a month, shared by all the studio's sites.

## Checking the content

- `node tools/verify-code.mjs --browser` looks for every copyable block on the page it cites, first
  by plain fetch, then in headless Chrome. On 2026-12-13: 367 blocks, 361 found on the cited page.
  The other 6 were read by hand: 5 are an address that the maker prints on a second page (Zoom,
  WhatsApp, Wix; the step text names that page) and 1 is QuickBooks' address, which Intuit prints
  without `https://`.
- `node tools/page-grep.mjs <url> <pattern>` reads a vendor page as a browser draws it.
- `node tools/shots.mjs <folder> /connect/notion/ /status/` saves phone and desktop screenshots in
  light and dark mode and reports anything wider than the screen.
- The last three need Node 22 and Chrome. They never sign in anywhere.
- Canva's help pages and one monday.com help page refuse scripts (403). They open in a normal
  browser, and the link check lists them as "blocked", not broken.

## Things found while building (2026-12-13)

- Cursor's site says "Cursor is now Grok Build" and its docs redirect to `docs.grok.com/build`. Pages
  call it "Cursor (now Grok Build)".
- ChatGPT: OpenAI's help page offers custom MCP servers to Business and Enterprise/Edu on the web only.
- Google no longer shows HowTo or FAQ rich results, so pages carry no HowTo markup.
- PayPal's docs give `https://mcp.paypal.com/http`; that address answered our request with 404.
  The page reports the answer and draws no conclusion.

## Keep or stop

Read at day 120 after launch. Keep working on the site if any one of these is true:

- 1,500 Google clicks in the last 28 days;
- 5 app pages on page 1 for their "<app> mcp" search;
- 5 setup leads (only counts if the lead box was switched on).

Otherwise freeze it: leave it live, stop the work.

Known risks: Claude and ChatGPT keep adding one-click connectors, which removes the need for a guide;
the vendor always ranks first and every one of these searches shows an AI Overview; income per
visitor is unknown.
