// 1200x630 share cards rendered to PNG with resvg-wasm (no native deps).
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { RESVG_WASM_B64, FONT_B64 } from './embedded-assets.mjs';
import { fmtCount, APP_NAME } from './analyze.mjs';

const SITE = process.env.SITE_URL || 'https://xrewind2026.netlify.app';
const SITE_LABEL = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');

let wasmReady = null;
const fontBuffers = () => Object.values(FONT_B64).map((b64) => new Uint8Array(Buffer.from(b64, 'base64')));

async function ensureWasm() {
  if (!wasmReady) {
    wasmReady = initWasm(new Uint8Array(Buffer.from(RESVG_WASM_B64, 'base64'))).catch((err) => {
      wasmReady = null;
      throw err;
    });
  }
  await wasmReady;
}

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncate(s, max) {
  const str = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (str.length <= max) return str;
  return str.slice(0, max - 1).trimEnd() + '…';
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w.length > maxChars ? w.slice(0, maxChars - 1) + '…' : w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines) {
    const joinedLen = lines.join(' ').length;
    if (joinedLen < String(text ?? '').replace(/\s+/g, ' ').trim().length) {
      lines[maxLines - 1] = truncate(lines[maxLines - 1] + '…', maxChars);
    }
  }
  return lines;
}

function svgShell(inner, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
  <radialGradient id="g1" cx="8%" cy="-10%" r="85%">
    <stop offset="0%" stop-color="#6d4dff" stop-opacity="0.62"/>
    <stop offset="55%" stop-color="#6d4dff" stop-opacity="0.14"/>
    <stop offset="100%" stop-color="#6d4dff" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="g2" cx="100%" cy="112%" r="75%">
    <stop offset="0%" stop-color="#ff4fc8" stop-opacity="0.5"/>
    <stop offset="55%" stop-color="#ff4fc8" stop-opacity="0.1"/>
    <stop offset="100%" stop-color="#ff4fc8" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="g3" cx="72%" cy="8%" r="45%">
    <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.2"/>
    <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#8b7bff"/>
    <stop offset="55%" stop-color="#c26bff"/>
    <stop offset="100%" stop-color="#ff5cc8"/>
  </linearGradient>
  <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#a78bfa"/>
    <stop offset="100%" stop-color="#ff5cc8"/>
  </linearGradient>
  <linearGradient id="topLine" x1="0%" y1="0%" x2="100%" y2="0%">
    <stop offset="0%" stop-color="#8b7bff" stop-opacity="0"/>
    <stop offset="30%" stop-color="#a78bfa" stop-opacity="0.9"/>
    <stop offset="70%" stop-color="#ff5cc8" stop-opacity="0.9"/>
    <stop offset="100%" stop-color="#ff5cc8" stop-opacity="0"/>
  </linearGradient>
  <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
    <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(255,255,255,0.04)" stroke-width="1"/>
  </pattern>
  ${defs}
</defs>
<rect width="1200" height="630" fill="#07070f"/>
<rect width="1200" height="630" fill="url(#grid)"/>
<rect width="1200" height="630" fill="url(#g1)"/>
<rect width="1200" height="630" fill="url(#g2)"/>
<rect width="1200" height="630" fill="url(#g3)"/>
<rect x="0" y="0" width="1200" height="4" fill="url(#topLine)"/>
${inner}
</svg>`;
}

function brandBar() {
  return `
  <g>
    <circle cx="70" cy="52" r="16" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2.5"/>
    <path d="M 61 48 A 10 10 0 1 1 63 61" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M 59 40 L 61.5 48.5 L 69.5 46.5" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="100" y="59" font-family="Inter" font-weight="800" font-size="18" letter-spacing="3.2" fill="#ffffff">X REWIND 2026</text>
    <text x="1136" y="58" text-anchor="end" font-family="Inter" font-weight="600" font-size="14" fill="rgba(255,255,255,0.55)">Break the Feed · Mindcase live data</text>
  </g>`;
}

function footer(cta = 'Check yours →') {
  return `
  <g>
    <rect x="844" y="506" width="284" height="56" rx="28" fill="#ffffff"/>
    <text x="986" y="541" text-anchor="middle" font-family="Inter" font-weight="800" font-size="20" fill="#07070f">${esc(cta)}</text>
    <text x="64" y="606" font-family="Inter" font-weight="600" font-size="15" fill="rgba(255,255,255,0.45)">${esc(SITE_LABEL)}</text>
    <text x="1136" y="606" text-anchor="end" font-family="Inter" font-weight="600" font-size="15" fill="rgba(255,255,255,0.45)">X Rewind 2026 · free · no login</text>
  </g>`;
}

function avatarNode(avatar, avatarDataUri) {
  if (avatarDataUri) {
    return `<clipPath id="avClip"><circle cx="120" cy="152" r="56"/></clipPath>
    <image href="${avatarDataUri}" x="64" y="96" width="112" height="112" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/>
    <circle cx="120" cy="152" r="57.5" fill="none" stroke="url(#ringGrad)" stroke-width="3"/>`;
  }
  const ch = (String(avatar || '?').trim()[0] || '?').toUpperCase();
  return `<circle cx="120" cy="152" r="56" fill="rgba(255,255,255,0.12)" stroke="url(#ringGrad)" stroke-width="3"/>
  <text x="120" y="170" text-anchor="middle" font-family="Inter" font-weight="800" font-size="44" fill="#ffffff">${esc(ch)}</text>`;
}

export function buildSummarySvg(summary, avatarDataUri = null) {
  const p = summary.profile || {};
  const s = summary.stats || {};
  const t = summary.totals || {};
  const score = summary.score || { total: 0, grade: '' };
  const arch = summary.archetype || { title: '', tagline: '' };
  const name = truncate(p.displayName || p.username || 'Unknown', 22);
  const nameWidth = Math.round(name.length * 23.6);
  const checkX = 196 + nameWidth + 22;
  const handle = '@' + (p.username || summary.handle || '');
  const followers = fmtCount(p.followers || 0);
  const ringCx = 1010, ringCy = 208, ringR = 92;
  const C = 2 * Math.PI * ringR;
  const pct = Math.max(0, Math.min(100, score.total || 0)) / 100;
  const dash = (C * pct).toFixed(2);
  const taglineLines = wrapLines(arch.tagline || '', 44, 2);
  const topLines = wrapLines(summary.topTweet?.text || 'No top post in this window.', 60, 2);
  const pillLabel = truncate(String(arch.title || 'Feedbreaker').toUpperCase(), 30);
  const pillWidth = Math.max(220, 36 + pillLabel.length * 12.4);
  const followersLabel = `${followers} follower${Number(p.followers) === 1 ? '' : 's'}`;

  const inner = `
  ${brandBar()}
  ${avatarNode(p.avatar, avatarDataUri)}
  <text x="196" y="142" font-family="Inter" font-weight="800" font-size="38" fill="#ffffff">${esc(name)}</text>
  ${p.blueVerified ? `<circle cx="${checkX}" cy="129" r="12" fill="#3b9dff"/><path d="M ${checkX - 5.5} 129 l 4 4 l 7 -8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  <text x="196" y="176" font-family="Inter" font-weight="600" font-size="21" fill="#bcbce0">${esc(handle)} · ${esc(followersLabel)}</text>
  <rect x="196" y="194" width="${pillWidth.toFixed(0)}" height="38" rx="19" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
  <circle cx="218" cy="213" r="5" fill="#ff5cc8"/>
  <text x="232" y="220" font-family="Inter" font-weight="800" font-size="16" letter-spacing="1.2" fill="#ffffff">${esc(pillLabel)}</text>
  ${taglineLines.map((line, i) => `<text x="196" y="${266 + i * 30}" font-family="Inter" font-weight="400" font-size="22" fill="#dcdcf5">${esc(line)}</text>`).join('\n')}

  <text x="${ringCx}" y="88" text-anchor="middle" font-family="Inter" font-weight="800" font-size="12" letter-spacing="2.4" fill="rgba(255,255,255,0.55)">FEEDBREAK SCORE</text>
  <circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)" stroke-width="16"/>
  <circle cx="${ringCx}" cy="${ringCy}" r="${ringR}" fill="none" stroke="url(#scoreGrad)" stroke-width="16" stroke-linecap="round"
    stroke-dasharray="${dash} ${C.toFixed(2)}" transform="rotate(-90 ${ringCx} ${ringCy})"/>
  <text x="${ringCx}" y="${ringCy + 14}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="72" fill="#ffffff">${score.total}</text>
  <text x="${ringCx}" y="${ringCy + 42}" text-anchor="middle" font-family="Inter" font-weight="600" font-size="18" fill="#bcbce0">out of 100</text>
  <text x="${ringCx}" y="336" text-anchor="middle" font-family="Inter" font-weight="800" font-size="14" letter-spacing="1.6" fill="#d9d9f5">${esc(String(score.grade || '').toUpperCase())}</text>

  ${[
    ['LIKES', fmtCount(t.likes)],
    ['VIEWS', fmtCount(t.views)],
    ['BANGERS', String(s.bangerCount ?? 0)],
    ['PEAK TIME', `${String(s.peakHour ?? 12).padStart(2, '0')}:00 UTC`],
  ].map(([label, value], i) => {
    const x = 64 + i * 270;
    return `<g>
      <rect x="${x}" y="360" width="254" height="100" rx="18" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.11)" stroke-width="1.5"/>
      <text x="${x + 22}" y="393" font-family="Inter" font-weight="800" font-size="12.5" letter-spacing="2" fill="rgba(255,255,255,0.55)">${label}</text>
      <text x="${x + 22}" y="440" font-family="Inter" font-weight="800" font-size="36" fill="#ffffff">${esc(value)}</text>
    </g>`;
  }).join('\n')}

  <text x="64" y="498" font-family="Inter" font-weight="800" font-size="12.5" letter-spacing="2" fill="#a5a0ff">TOP POST</text>
  ${topLines.map((line, i) => `<text x="64" y="${528 + i * 27}" font-family="Inter" font-weight="600" font-size="20" fill="#f4f4ff">${esc(line)}</text>`).join('\n')}
  ${footer()}`;
  return svgShell(inner);
}

export function buildGenericSvg(handle = null) {
  const title = handle ? `@${handle} on X Rewind 2026` : 'Your 2026 on X, in one card.';
  const inner = `
  ${brandBar()}
  <text x="64" y="238" font-family="Inter" font-weight="800" font-size="70" fill="#ffffff">${esc(title.length > 34 ? truncate(title, 34) : title)}</text>
  <text x="64" y="306" font-family="Inter" font-weight="400" font-size="30" fill="#d9d9f5">Archetype, top banger, posting clock, word of the year</text>
  <text x="64" y="352" font-family="Inter" font-weight="400" font-size="30" fill="#d9d9f5">and your Feedbreak Score. Any public handle. No login.</text>
  <g>
    <rect x="64" y="420" width="560" height="76" rx="38" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
    <text x="100" y="467" font-family="Inter" font-weight="600" font-size="26" fill="rgba(255,255,255,0.65)">@enter any handle</text>
    <rect x="648" y="420" width="230" height="76" rx="38" fill="#ffffff"/>
    <text x="763" y="467" text-anchor="middle" font-family="Inter" font-weight="800" font-size="25" fill="#07070f">Rewind it →</text>
  </g>
  <text x="64" y="560" font-family="Inter" font-weight="600" font-size="22" fill="rgba(255,255,255,0.6)">${esc(SITE_LABEL)}</text>
  <text x="1136" y="560" text-anchor="end" font-family="Inter" font-weight="600" font-size="22" fill="rgba(255,255,255,0.6)">Built with Mindcase live data</text>`;
  return svgShell(inner);
}

async function fetchAvatarDataUri(url) {
  if (!url) return null;
  const candidates = [url.replace(/_normal(\.\w+)$/i, '_400x400$1'), url];
  for (const u of candidates) {
    try {
      const res = await fetch(u, { signal: AbortSignal.timeout(3500), headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) continue;
      const type = res.headers.get('content-type') || '';
      if (!/image\/(jpeg|jpg|png|webp)/i.test(type) && !/\.(jpe?g|png|webp)(\?|$)/i.test(u)) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 2_000_000) continue;
      const mime = /png/i.test(type) || /\.png/i.test(u) ? 'image/png' : 'image/jpeg';
      return `data:${mime};base64,${buf.toString('base64')}`;
    } catch { /* try next */ }
  }
  return null;
}

async function renderSvgToPng(svg) {
  await ensureWasm();
  const resvg = new Resvg(svg, {
    font: { fontBuffers: fontBuffers(), defaultFontFamily: 'Inter', sansSerifFamily: 'Inter', defaultFontSize: 18 },
    fitTo: { mode: 'original' },
    logLevel: 'error',
  });
  const png = resvg.render().asPng();
  try { resvg.free?.(); } catch { /* ignore */ }
  return Buffer.from(png);
}

export async function renderSummaryCard(summary) {
  const avatarDataUri = await fetchAvatarDataUri(summary?.profile?.avatar);
  const svg = buildSummarySvg(summary, avatarDataUri);
  return renderSvgToPng(svg);
}

export async function renderGenericCard(handle = null) {
  return renderSvgToPng(buildGenericSvg(handle));
}
