// Server-rendered HTML shells with per-handle OG/Twitter meta tags.
import { SITE_URL, BADGE_KEY } from './config.mjs';
import { fmtCount } from './analyze.mjs';

export function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForScript(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function truncate(s, max) {
  const str = String(s ?? '').replace(/\s+/g, ' ').trim();
  return str.length <= max ? str : str.slice(0, max - 1).trimEnd() + '…';
}

export function badgeTag() {
  if (!BADGE_KEY || BADGE_KEY === 'REPLACE_WITH_BADGE_KEY') return '';
  return `<script src="https://api.mindcase.co/badge.js" data-key="${escHtml(BADGE_KEY)}" defer></script>`;
}

export function headerHtml() {
  return `
  <header class="site-header">
    <a class="brand" href="/" aria-label="X Rewind 2026 home">
      <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2.5"/>
        <path d="M 11 16 A 10 10 0 1 1 13 29" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M 9 8 L 11.5 16.5 L 19.5 14.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span class="brand-text">X REWIND <span class="brand-year">2026</span></span>
    </a>
    <nav class="site-nav" aria-label="Main navigation">
      <a href="/#how">How it works</a>
      <a href="/compare">Compare</a>
      <a href="/#leaderboard">Leaderboard</a>
      <a class="nav-cta" href="/#rewind">Rewind yours <span aria-hidden="true">→</span></a>
    </nav>
  </header>`;
}

export function footerHtml() {
  return `
  <footer class="site-footer">
    <div class="footer-top">
      <div class="footer-brand">
        <svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2.5"/>
          <path d="M 11 16 A 10 10 0 1 1 13 29" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M 9 8 L 11.5 16.5 L 19.5 14.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div>
          <p class="footer-title">X Rewind 2026</p>
          <p class="footer-sub">Your year on X, in one card. Free, no login.</p>
        </div>
      </div>
      <div class="footer-links">
        <a href="/#how">How it works</a>
        <a href="/compare">Compare two handles</a>
        <a href="/#leaderboard">Leaderboard</a>
        <a href="/privacy">Privacy</a>
        <a href="https://mindcase.co/break-the-feed" target="_blank" rel="noopener">Break the Feed ↗</a>
        <a href="https://mindcase.co" target="_blank" rel="noopener">Mindcase ↗</a>
      </div>
    </div>
    <p class="footer-note">
      Built for <a href="https://mindcase.co/break-the-feed" target="_blank" rel="noopener">Mindcase Break the Feed</a>.
      Live public X data via Mindcase APIs (twitter/profiles + twitter/tweets). Not affiliated with X Corp.
      Feedbreak Score is a fun composite of reach, engagement quality, consistency and originality — not a ranking of human worth.
      The Mindcase badge runs a quick bot check and stores a scrambled IP address; we never ask for a login.
    </p>
  </footer>`;
}

function baseHead({ title, description, canonical, image, extraHead = '' }) {
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  <link rel="canonical" href="${escHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="X Rewind 2026">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:url" content="${escHtml(canonical)}">
  <meta property="og:image" content="${escHtml(image)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escHtml(title)}">
  <meta name="twitter:description" content="${escHtml(description)}">
  <meta name="twitter:image" content="${escHtml(image)}">
  <meta name="theme-color" content="#07070f">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/Inter.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/InstrumentSerif-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
  ${extraHead}
</head>`;
}

export function renderResultPage({ handle, summary, fresh }) {
  const canonical = `${SITE_URL}/u/${handle}`;
  const image = `${SITE_URL}/api/og/${handle}`;
  let title, description;
  if (summary) {
    const name = summary.profile?.displayName || `@${handle}`;
    title = `@${handle} (${name}) on X Rewind 2026 — ${summary.archetype.title} · ${summary.score.total}/100`;
    const top = summary.topTweet?.text ? ` Top post: “${truncate(summary.topTweet.text, 110)}”` : '';
    description = `${summary.oneLiner}${top} See your own 2026 on X in one card — free, no login.`;
  } else {
    title = `@${handle}'s 2026 on X — X Rewind 2026`;
    description = `Rewinding @${handle}'s 2026 on X: archetype, top banger, posting clock, word of the year and Feedbreak Score. Get yours free — no login.`;
  }
  const initial = summary ? { status: 'done', data: summary, stale: !fresh } : null;
  const noscript = summary
    ? `<noscript><h1>@${escHtml(handle)} — ${escHtml(summary.archetype.title)} (${summary.score.total}/100)</h1><p>${escHtml(description)}</p></noscript>`
    : `<noscript><h1>@${escHtml(handle)} — X Rewind 2026</h1><p>Enable JavaScript to rewind this handle.</p></noscript>`;

  return `<!doctype html>
<html lang="en">
${baseHead({ title, description, canonical, image })}
<body data-page="result" data-handle="${escHtml(handle)}">
  <div class="bg-glow" aria-hidden="true"></div>
  ${headerHtml()}
  <main id="app" class="result-main" aria-live="polite">
    ${noscript}
  </main>
  ${footerHtml()}
  ${initial ? `<script id="initial-data" type="application/json">${jsonForScript(initial)}</script>` : ''}
  <script src="/app.js" type="module"></script>
  ${badgeTag()}
</body>
</html>`;
}

export function renderComparePage({ a, b, summaryA, summaryB }) {
  const canonical = `${SITE_URL}/c/${a}/${b}`;
  const image = `${SITE_URL}/api/og/vs/${a}/${b}`;
  let title = `@${a} vs @${b} — who had the bigger 2026 on X?`;
  let description = `Head-to-head X Rewind 2026: archetype, Feedbreak Score, likes, bangers and top posts for @${a} and @${b}. Settle it free — no login.`;
  if (summaryA && summaryB) {
    title = `@${a} (${summaryA.score.total}) vs @${b} (${summaryB.score.total}) — X Rewind 2026`;
    description = `@${a}: ${summaryA.archetype.title} · ${summaryA.score.total}/100. @${b}: ${summaryB.archetype.title} · ${summaryB.score.total}/100. Who had the bigger 2026? Settle it on X Rewind 2026.`;
  }
  const initial = (summaryA || summaryB) ? { a: summaryA || null, b: summaryB || null } : null;
  return `<!doctype html>
<html lang="en">
${baseHead({ title, description, canonical, image })}
<body data-page="compare" data-a="${escHtml(a)}" data-b="${escHtml(b)}">
  <div class="bg-glow" aria-hidden="true"></div>
  ${headerHtml()}
  <main id="app" class="compare-main" aria-live="polite">
    <noscript><h1>@${escHtml(a)} vs @${escHtml(b)} — X Rewind 2026</h1><p>${escHtml(description)}</p></noscript>
  </main>
  ${footerHtml()}
  ${initial ? `<script id="initial-data" type="application/json">${jsonForScript(initial)}</script>` : ''}
  <script src="/app.js" type="module"></script>
  ${badgeTag()}
</body>
</html>`;
}


export function renderChallengePage({ handle, summary }) {
  const canonical = `${SITE_URL}/vs/${handle}`;
  const image = `${SITE_URL}/api/og/${handle}`;
  let title, description;
  if (summary) {
    const name = summary.profile?.displayName || `@${handle}`;
    title = `Can you beat @${handle}’s ${summary.score.total}/100? — X Rewind 2026`;
    description = `@${handle} (${name}) scored ${summary.score.total}/100 as ${summary.archetype.title} — ${fmtCount(summary.totals?.likes || 0)} likes, ${fmtCount(summary.totals?.views || 0)} views. Enter any public X handle to get your 2026 archetype and settle who had the bigger year. Free, no login.`;
  } else {
    title = `Can you beat @${handle} on X Rewind 2026?`;
    description = `Enter any public X handle to get your 2026 archetype, Feedbreak Score and top posts — then settle who had the bigger year. Free, no login.`;
  }
  const initial = summary ? { status: 'done', data: summary } : null;
  return `<!doctype html>
<html lang="en">
${baseHead({ title, description, canonical, image })}
<body data-page="challenge" data-handle="${escHtml(handle)}">
  <div class="bg-glow" aria-hidden="true"></div>
  ${headerHtml()}
  <main id="app" class="challenge-main" aria-live="polite">
    <noscript><h1>Can you beat @${escHtml(handle)}? — X Rewind 2026</h1><p>${escHtml(description)}</p></noscript>
  </main>
  ${footerHtml()}
  ${initial ? `<script id="initial-data" type="application/json">${jsonForScript(initial)}</script>` : ''}
  <script src="/app.js" type="module"></script>
  ${badgeTag()}
</body>
</html>`;
}

export function renderErrorPage({ title, message, status = 500 }) {
  return `<!doctype html>
<html lang="en">
${baseHead({ title: `${title} — X Rewind 2026`, description: message, canonical: SITE_URL, image: `${SITE_URL}/og-home.png` })}
<body data-page="error">
  <div class="bg-glow" aria-hidden="true"></div>
  ${headerHtml()}
  <main class="error-main">
    <p class="eyebrow">ERROR ${status}</p>
    <h1 class="display-xl">${escHtml(title)}</h1>
    <p class="lead">${escHtml(message)}</p>
    <a class="btn-primary" href="/">Rewind a handle →</a>
  </main>
  ${footerHtml()}
  ${badgeTag()}
</body>
</html>`;
}
