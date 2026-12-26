# X Rewind 2026

**Your 2026 on X, in one card.** Enter any public X handle and get a shareable 2026 year-in-review: archetype, Feedbreak Score, top bangers, posting clock, word of the year and a 1200×630 card. Free, no login.

- **Live:** https://xrewind2026.netlify.app
- **Challenge a friend:** https://xrewind2026.netlify.app/vs/mindcase_co
- **Compare two handles:** https://xrewind2026.netlify.app/compare
- **Built for:** [Mindcase Break the Feed](https://mindcase.co/break-the-feed)

![Example card](public/example-mindcase.png)

## What it does

- **2026 Archetype** — 12 rule-based archetypes (Reply Royalty, Midnight Oracle, Longform Philosopher, Main Character, …), each with its own accent colour and geometric emblem.
- **Feedbreak Score (0–100)** — transparent composite of Reach, Engagement quality, Consistency and Originality, with every component shown.
- **Top bangers** — the three best posts of 2026 by real engagement, with a direct link to each post.
- **24-hour activity fingerprint** — the signature visual: posting activity by UTC hour (square-root scale) on the card and result page, with peak hour and weekday.
- **Year in details** — word of the year, emoji of the year, most mentioned account, most replied-to handle, most linked site and posting rhythm.
- **Challenge links** — `/vs/:handle` asks “Can you beat @handle?” and sends the visitor through a head-to-head compare; the verdict page has challenge-specific share copy and a compare card.
- **Head-to-head compare** — `/c/:a/:b` settles who had the bigger 2026, with a shareable verdict and a 1200×630 compare card.
- **Dynamic share cards** — `/api/og/:handle.png` and `/api/og/vs/:a/:b.png` render PNGs from real analysis with resvg-wasm + embedded Inter fonts (no native binaries).
- **Public leaderboard** — highest Feedbreak Scores and recently rewound handles on the home page.
- **Native sharing** — Share on X intent, downloadable PNG, copy link and Web Share file sharing where supported.

## Data & APIs

Live public data via **Mindcase APIs** (server-side only; the key never reaches the browser):

- `twitter/profiles` — public profile, follower counts, avatar, account age.
- `twitter/tweets` — up to 80 of the most recent public posts from 2026 (text, timestamps, public engagement counts). Under $5 remaining balance the server drops to 40 tweets per new handle and the result page discloses the actual sample size.

Every result page states exactly how many posts were analyzed and the date window. Retweets are excluded from bangers and the top-post podium. Protected accounts, unknown handles and handles with zero 2026 posts get a clear message instead of a guess.

## Stack

- **Netlify Functions v2** (Node/ESM) — background generation job, SSR result/challenge/compare pages with OG meta tags, summary + compare OG image renderers, stats API, sitemap.
- **Netlify Blobs** — 14-day summary cache, job status, leaderboard, rate limiting (hashed IP), budget guard (850 new-handle cap + $1.25 balance floor), versioned OG PNG cache.
- **@resvg/resvg-wasm** — SVG → PNG share cards with embedded Inter fonts.
- **Vanilla JS/CSS** front end — no framework, no tracking pixels, no cookies.

## How user counting works

The official Mindcase badge (`https://api.mindcase.co/badge.js`) is on every page. `window.mindcase.start()` is queued when a visitor starts a rewind, challenge or compare, and `window.mindcase.finish()` is queued only when their result is rendered (never on error). The client queues badge calls until the deferred badge script is ready. Cached result pages opened from a shared link do not auto-count; only a fresh main action started by the visitor does. The badge runs Mindcase's bot check and stores a scrambled IP address (see `/privacy`).

## Local development

```bash
npm install
MINDCASE_API_KEY=mk_live_... SITE_URL=http://localhost:8888 netlify dev
```

Environment variables (production):

| Variable | Purpose |
| --- | --- |
| `MINDCASE_API_KEY` | Mindcase API key (server-side only) |
| `SITE_URL` | Canonical origin for OG/canonical URLs |
| `MINDCASE_BADGE_KEY` | Break the Feed badge key |
| `NEW_HANDLE_CAP` | Max new handles generated before pausing (default 850) |
| `MIN_BALANCE_USD` | Pause new generations if wallet falls below this (default 1.25) |

## Privacy

No login, no accounts, no ads, no analytics pixels. We cache public analyses and rate-limit by a one-way hash of the connection IP. See the in-app [privacy note](https://xrewind2026.netlify.app/privacy).

Not affiliated with X Corp. Feedbreak Score is a fun composite for bragging rights, not an objective ranking of human worth.
