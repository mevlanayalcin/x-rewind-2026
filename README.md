# X Rewind 2026

**Your year on X, in one card.** Enter any public X handle and get a shareable 2026 year-in-review: archetype, top bangers, posting clock, word of the year, Feedbreak Score and a 1200×630 card. Free, no login.

- **Live:** https://xrewind2026.netlify.app
- **Compare:** https://xrewind2026.netlify.app/compare
- **Built for:** [Mindcase Break the Feed](https://mindcase.co/break-the-feed)

![Example card](public/example-mindcase.png)

## What it does

- **2026 Archetype** — 12 archetypes derived from how someone actually posts (Reply Royalty, Midnight Oracle, Longform Philosopher, Main Character, etc.).
- **Feedbreak Score (0–100)** — transparent composite of Reach, Engagement quality, Consistency and Originality, with every component shown.
- **Top bangers** — the three best posts of 2026 by real engagement, with a direct link to each post.
- **Posting clock** — 24-hour UTC histogram, peak hour and most active weekday.
- **Year in details** — word of the year, emoji of the year, most mentioned account, most replied-to handle, most linked site and posting rhythm.
- **Head-to-head compare** — `/c/:a/:b` settles who had the bigger 2026, with a shareable verdict page.
- **Dynamic share cards** — `/api/og/:handle.png` renders a 1200×630 PNG from the real analysis (resvg-wasm, no native binaries).
- **Public leaderboard** — highest Feedbreak Scores and recently rewound handles on the home page.

## Data & APIs

Live public data via **Mindcase APIs** (server-side only; the key never reaches the browser):

- `twitter/profiles` — public profile, follower counts, avatar, account age.
- `twitter/tweets` — up to 80 of the most recent public posts from 2026 (text, timestamps, public engagement counts).

Every result page states exactly how many posts were analyzed and the date window. Retweets are excluded from bangers and the top-post podium. Protected accounts and unknown handles get a clear message instead of a guess.

## Stack

- **Netlify Functions v2** (Node/ESM) — background generation job, SSR result/compare pages with OG meta tags, OG image renderer, stats API, sitemap.
- **Netlify Blobs** — 24h summary cache, job status, leaderboard, rate limiting (hashed IP), budget guard, OG PNG cache.
- **@resvg/resvg-wasm** — SVG → PNG share cards with embedded Inter fonts (zero native deps).
- **Vanilla JS/CSS** front end — no framework, no tracking pixels, no cookies.

## How user counting works

The site includes the official Mindcase badge (`https://api.mindcase.co/badge.js`) on every page. `window.mindcase.start()` is called when a visitor starts a rewind or compare, and `window.mindcase.finish()` when their result is rendered. Cached result pages opened from a shared link do not auto-count; only a fresh main action started by the visitor does. The badge runs Mindcase's bot check and stores a scrambled IP address (see `/privacy`).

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
| `NEW_HANDLE_CAP` | Max new handles generated before pausing (budget guard) |
| `MIN_BALANCE_USD` | Pause new generations if wallet falls below this |

## Privacy

No login, no accounts, no ads, no analytics pixels. We cache public analyses and rate-limit by a one-way hash of the connection IP. See the in-app [privacy note](https://xrewind2026.netlify.app/privacy).

Not affiliated with X Corp. Feedbreak Score is a fun composite for bragging rights, not an objective ranking of human worth.
