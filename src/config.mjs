// Everything an owner may need to change without touching templates.
// IndexNow key (public by design: it is served at /<key>.txt). tools/indexnow.mjs pings with it after a deploy.
export const INDEXNOW_KEY = '5d1c0b7e9a3f4e62b8d47c1a6f0e2935';

export const SITE = {
  // Render's own address for now. Set SITE_URL once a domain is bought: every canonical URL,
  // the sitemap and the Open Graph tags use it.
  url: (process.env.SITE_URL || 'https://ai-plug-guide.onrender.com').replace(/\/$/, ''),
  name: 'AI Plug Guide', // working name, not final. No vendor name in it, on purpose.
  tagline: 'Connect your apps to your AI assistant',
  // Search Console meta-tag token (content="..."), once the property exists.
  googleVerification: process.env.GSC_TOKEN || '',
};

// Display ads. SWITCHED OFF: empty = no ad code at all on the site. At most 2 slots a page, each with a
// fixed reserved height so nothing shifts. If you set it, update /privacy/ first: it says "no ads".
export const ADS = {
  adsenseClient: process.env.ADSENSE_CLIENT || '',
  slots: { top: process.env.ADSENSE_SLOT_1 || '', bottom: process.env.ADSENSE_SLOT_2 || '' },
};

// Affiliate links, one optional link per app slug. SWITCHED OFF: all empty, and no program has been joined.
// Which apps run a program, the rate and the payout: ops\growth\ai-plug-guide\AFFILIATES.md in the studio repo.
// When a link is set here, the app page shows it with a visible "affiliate link" label and rel="sponsored".
export const AFF = {
  // shopify: 'https://shopify.pxf.io/...',
};

// "Want this set up for your business?" box. SWITCHED OFF. The owner decides whether and when to switch it on:
// set LEADS_ENABLED=1 and LEADS_EMAIL in the Render environment. Someone has to answer the leads.
export const LEADS = {
  enabled: process.env.LEADS_ENABLED === '1',
  email: process.env.LEADS_EMAIL || '',
};

// Nightly check. CHECK=off builds from the saved history without touching the network (tests, quick previews).
export const CHECK = {
  mode: process.env.CHECK || 'on',
  githubToken: process.env.GITHUB_TOKEN || '', // optional, raises GitHub's hourly limit. Never commit one.
  concurrency: 4,
};
