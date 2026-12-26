// 1200x630 share cards rendered to PNG with resvg-wasm (no native deps).
// Design v2 (Astra): archetype-led editorial card, oversized score, 24h activity fingerprint, lime CTA.
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { RESVG_WASM_B64, FONT_B64 } from './embedded-assets.mjs';
import { fmtCount } from './analyze.mjs';

const SITE = process.env.SITE_URL || 'https://xrewind2026.netlify.app';
const SITE_LABEL = SITE.replace(/^https?:\/\//, '').replace(/\/$/, '');

const C = {
  bg: '#090910',
  surface: '#11111B',
  ink: '#F7F6F2',
  ink2: '#C2C1D2',
  muted: '#AAA9BF',
  hairline: '#30303E',
  violet: '#A597FF',
  action: '#E0FF65',
  actionInk: '#101207',
  blue: '#3B9DFF',
};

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
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim();
  const words = raw.split(' ').filter(Boolean);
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
  if (lines.length === maxLines && lines.join(' ').length < raw.length) {
    lines[maxLines - 1] = truncate(lines[maxLines - 1] + '…', maxChars);
  }
  return lines;
}

// Simple geometric archetype emblems (52x52 coordinate space).
function symbolSvg(name, x, y, size, color) {
  const s = size / 52;
  const shapes = {
    crown: `<path d="M3 12 L15 24 L26 4 L37 24 L49 12 L43 39 H9 Z" fill="${color}"/><rect x="9" y="43" width="34" height="5" rx="2" fill="${color}"/>`,
    moon: `<path d="M33 3 A22 22 0 1 0 48 35 A18 18 0 1 1 33 3 Z" fill="${color}"/>`,
    sun: `<circle cx="26" cy="26" r="11" fill="${color}"/>${[0,45,90,135,180,225,270,315].map((deg) => { const r1 = 16, r2 = 23, a = deg * Math.PI / 180; return `<line x1="${(26 + r1 * Math.cos(a)).toFixed(1)}" y1="${(26 + r1 * Math.sin(a)).toFixed(1)}" x2="${(26 + r2 * Math.cos(a)).toFixed(1)}" y2="${(26 + r2 * Math.sin(a)).toFixed(1)}" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`; }).join('')}`,
    loop: `<path d="M41 18 A17 17 0 0 0 10 21" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/><path d="M6 12 L10 22 L20 18" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M11 34 A17 17 0 0 0 42 31" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/><path d="M46 40 L42 30 L32 34" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    quote: `<path d="M6 32 Q6 12 24 10 L24 21 Q15 22 15 32 Z" fill="${color}"/><path d="M28 32 Q28 12 46 10 L46 21 Q37 22 37 32 Z" fill="${color}"/>`,
    book: `<rect x="6" y="9" width="18" height="34" rx="3" fill="none" stroke="${color}" stroke-width="4"/><rect x="28" y="9" width="18" height="34" rx="3" fill="none" stroke="${color}" stroke-width="4"/><line x1="11" y1="18" x2="19" y2="18" stroke="${color}" stroke-width="3" stroke-linecap="round"/><line x1="33" y1="18" x2="41" y2="18" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`,
    bolt: `<path d="M31 2 L8 30 H23 L19 50 L44 21 H29 Z" fill="${color}"/>`,
    star: `<path d="M26 2 L32.8 18.6 L50 20.6 L37 32.4 L40.8 49.5 L26 40.5 L11.2 49.5 L15 32.4 L2 20.6 L19.2 18.6 Z" fill="${color}"/>`,
    rocket: `<path d="M26 3 C36 11 40 22 38 35 L30 31 H22 L14 35 C12 22 16 11 26 3 Z" fill="${color}"/><circle cx="26" cy="21" r="5" fill="${C.bg}"/><path d="M21 37 L18 49 H34 L31 37 Z" fill="${color}"/>`,
    flame: `<path d="M27 2 C35 14 43 21 43 33 A17 17 0 0 1 9 33 C9 25 15 20 18 11 C20 17 22 20 27 2 Z" fill="${color}"/>`,
    eye: `<path d="M3 26 Q26 6 49 26 Q26 46 3 26 Z" fill="none" stroke="${color}" stroke-width="4.5" stroke-linejoin="round"/><circle cx="26" cy="26" r="7.5" fill="${color}"/>`,
    steps: `<path d="M4 42 H15 V32 H27 V22 H39 V11 H48" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    default: `<circle cx="26" cy="26" r="18" fill="none" stroke="${color}" stroke-width="5"/><circle cx="26" cy="26" r="6" fill="${color}"/>`,
  };
  return `<g transform="translate(${x} ${y}) scale(${s.toFixed(4)})">${shapes[name] || shapes.default}</g>`;
}

function brandBar(rightLabel = 'BREAK THE FEED') {
  return `
  <g>
    <g transform="translate(48 29)">
      <path d="M0 14 L17 0 V28 Z" fill="${C.violet}"/>
      <path d="M17 14 L34 0 V28 Z" fill="${C.violet}"/>
    </g>
    <text x="94" y="53" font-family="Inter" font-weight="800" font-size="25" letter-spacing="-0.7" fill="${C.ink}">X REWIND 2026</text>
    <text x="1152" y="52" text-anchor="end" font-family="Inter" font-weight="600" font-size="18" letter-spacing="1.5" fill="${C.muted}">${esc(rightLabel)}</text>
  </g>`;
}

function footer(cta = 'Check yours', ctaWidth = 312, ctaX = 840) {
  const cx = ctaX + ctaWidth / 2;
  const arrowX = ctaX + ctaWidth - 62;
  return `
  <g>
    <rect x="0" y="530" width="1200" height="100" fill="${C.surface}"/>
    <line x1="0" y1="530" x2="1200" y2="530" stroke="${C.hairline}" stroke-width="1"/>
    <text x="48" y="592" font-family="Inter" font-weight="800" font-size="32" fill="${C.ink}">${esc(SITE_LABEL)}</text>
    <rect x="${ctaX}" y="545" width="${ctaWidth}" height="70" rx="35" fill="${C.action}"/>
    <text x="${(cx - 18).toFixed(1)}" y="590" text-anchor="middle" font-family="Inter" font-weight="800" font-size="30" fill="${C.actionInk}">${esc(cta)}</text>
    <path d="M${arrowX} 580 H${arrowX + 28} M${arrowX + 16} 568 L${arrowX + 28} 580 L${arrowX + 16} 592" fill="none" stroke="${C.actionInk}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
}

function avatarCircle(cx, cy, r, avatarDataUri, name, accent, ringWidth = 2.5, ringColor = null) {
  const color = ringColor || accent;
  if (avatarDataUri) {
    return `<clipPath id="avClip${cx}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
    <image href="${avatarDataUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip${cx})"/>
    <circle cx="${cx}" cy="${cy}" r="${r + ringWidth / 2}" fill="none" stroke="${color}" stroke-width="${ringWidth}"/>`;
  }
  const ch = (String(name || '?').trim()[0] || '?').toUpperCase();
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}33"/>
  <text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" font-family="Inter" font-weight="800" font-size="${Math.round(r * 0.8)}" fill="${C.ink}">${esc(ch)}</text>
  <circle cx="${cx}" cy="${cy}" r="${r + ringWidth / 2}" fill="none" stroke="${color}" stroke-width="${ringWidth}"/>`;
}

function fingerprint(hours, accent) {
  const hist = Array.isArray(hours) && hours.length === 24 ? hours : new Array(24).fill(0);
  const max = Math.max(0, ...hist.map((n) => Number(n) || 0));
  if (!max) return '';
  return hist.map((raw, i) => {
    const count = Number(raw) || 0;
    const h = count ? Math.round(6 + 40 * Math.sqrt(count / max)) : 2;
    const x = 48 + i * 33;
    return `<rect x="${x}" y="${504 - h}" width="28" height="${h}" rx="1" fill="${count ? accent : C.hairline}" fill-opacity="${count === max ? 1 : 0.55}"/>`;
  }).join('');
}

function svgShell(inner, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>${defs}</defs>
<rect width="1200" height="630" fill="${C.bg}"/>
${inner}
</svg>`;
}

export function buildSummarySvg(summary, avatarDataUri = null) {
  const p = summary.profile || {};
  const s = summary.stats || {};
  const t = summary.totals || {};
  const score = Math.max(0, Math.min(100, Number(summary.score?.total) || 0));
  const arch = summary.archetype || {};
  const accent = /^#[0-9a-fA-F]{6}$/.test(arch.accent || '') ? arch.accent : C.violet;
  const symbol = arch.symbol || 'default';
  const rawName = String(p.displayName || p.username || 'Unknown').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
  const name = truncate(rawName || ('@' + (p.username || summary.handle || 'unknown')), 22);
  const handle = '@' + (p.username || summary.handle || '');
  const nameWidth = Math.round(name.length * 21.2);
  const checkX = 154 + nameWidth + 14;

  const titleRaw = String(arch.title || 'Feedbreaker');
  let titleSize = 64;
  let titleLines = [titleRaw];
  const estWidth = (txt, sz) => txt.length * 0.56 * sz;
  if (estWidth(titleRaw, 64) > 696) {
    if (estWidth(titleRaw, 52) <= 696) titleSize = 52;
    else { titleSize = 46; titleLines = wrapLines(titleRaw, 28, 2); }
  }
  const twoLines = titleLines.length > 1;
  const titleSvg = titleLines.map((line, i) => `<text x="${twoLines ? 48 : 116}" y="${twoLines ? 222 + i * 46 : 255}" font-family="Inter" font-weight="800" font-size="${titleSize}" letter-spacing="-2.5" fill="${C.ink}">${esc(line)}</text>`).join('');
  const tagline = wrapLines(arch.tagline || '', 52, 1)[0] || '';
  const taglineY = twoLines ? 313 : 306;

  const likes = fmtCount(t.likes || 0);
  const hasViews = (Number(t.views) || 0) > 0;
  const metric2 = hasViews ? { label: 'VIEWS', value: fmtCount(t.views) } : { label: 'FOLLOWERS', value: fmtCount(p.followers || 0) };
  let metric3;
  if ((Number(s.bangerCount) || 0) > 0) metric3 = { label: 'BANGERS', value: String(s.bangerCount) };
  else if ((Number(t.replies) || 0) > 0) metric3 = { label: 'REPLIES', value: fmtCount(t.replies) };
  else metric3 = { label: 'POSTS', value: fmtCount(summary.window?.authored || 0) };

  const peakHour = Number.isFinite(Number(s.peakHour)) ? Number(s.peakHour) : null;
  const hasClock = Array.isArray(s.hourHistogram) && s.hourHistogram.some((n) => Number(n) > 0);
  const peakLabel = hasClock && peakHour !== null ? `PEAK ${String(peakHour).padStart(2, '0')}:00 UTC` : 'NO 2026 POSTS';

  const defs = `
  <radialGradient id="aglow" cx="80%" cy="-5%" r="75%">
    <stop offset="0%" stop-color="${accent}" stop-opacity="0.16"/>
    <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
  </radialGradient>`;

  const inner = `
  <rect width="1200" height="630" fill="url(#aglow)"/>
  ${brandBar()}
  ${avatarCircle(92, 132, 44, avatarDataUri, name, accent, 2.5)}
  <text x="154" y="125" font-family="Inter" font-weight="800" font-size="35" letter-spacing="-1" fill="${C.ink}">${esc(name)}</text>
  ${p.blueVerified ? `<circle cx="${checkX}" cy="113" r="12" fill="${C.blue}"/><path d="M ${checkX - 5.5} 113 l 4 4 l 7 -8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
  <text x="154" y="161" font-family="Inter" font-weight="400" font-size="26" fill="${C.ink2}">${esc(handle)}</text>

  ${symbolSvg(symbol, 48, 206, 52, accent)}
  ${titleSvg}
  <text x="48" y="${taglineY}" font-family="Inter" font-weight="400" font-size="29" fill="${C.ink2}">${esc(tagline)}</text>

  <text x="992" y="117" text-anchor="middle" font-family="Inter" font-weight="600" font-size="20" letter-spacing="1.5" fill="${C.muted}">FEEDBREAK SCORE</text>
  <text x="992" y="255" text-anchor="middle" font-family="Inter" font-weight="800" font-size="${score === 100 ? 130 : 148}" letter-spacing="-7" fill="${C.ink}">${score}</text>
  <text x="992" y="294" text-anchor="middle" font-family="Inter" font-weight="600" font-size="18" letter-spacing="1.2" fill="${C.muted}">OUT OF 100</text>
  <rect x="852" y="313" width="280" height="7" rx="3.5" fill="${C.hairline}"/>
  <rect x="852" y="313" width="${(280 * score / 100).toFixed(1)}" height="7" rx="3.5" fill="${accent}"/>

  <line x1="48" y1="343" x2="1152" y2="343" stroke="${C.hairline}" stroke-width="1"/>
  <text x="48" y="404" font-family="Inter" font-weight="800" font-size="53" letter-spacing="-2" fill="${C.ink}">${esc(likes)}</text>
  <text x="48" y="434" font-family="Inter" font-weight="600" font-size="19" letter-spacing="1.6" fill="${C.muted}">LIKES</text>
  <text x="425" y="404" font-family="Inter" font-weight="800" font-size="53" letter-spacing="-2" fill="${C.ink}">${esc(metric2.value)}</text>
  <text x="425" y="434" font-family="Inter" font-weight="600" font-size="19" letter-spacing="1.6" fill="${C.muted}">${metric2.label}</text>
  <text x="802" y="404" font-family="Inter" font-weight="800" font-size="53" letter-spacing="-2" fill="${C.ink}">${esc(metric3.value)}</text>
  <text x="802" y="434" font-family="Inter" font-weight="600" font-size="19" letter-spacing="1.6" fill="${C.muted}">${metric3.label}</text>
  <line x1="400" y1="365" x2="400" y2="435" stroke="${C.hairline}" stroke-width="1"/>
  <line x1="777" y1="365" x2="777" y2="435" stroke="${C.hairline}" stroke-width="1"/>

  ${fingerprint(s.hourHistogram, accent)}
  <text x="1152" y="493" text-anchor="end" font-family="Inter" font-weight="600" font-size="23" fill="${C.ink2}">${esc(peakLabel)}</text>

  ${footer('Check yours', 312, 840)}`;
  return svgShell(inner, defs);
}

export function buildCompareSvg(summaryA, summaryB, winner = null) {
  const side = (summary, cx, isWinner, key) => {
    const p = summary.profile || {};
    const score = Math.max(0, Math.min(100, Number(summary.score?.total) || 0));
    const arch = summary.archetype || {};
    const accent = /^#[0-9a-fA-F]{6}$/.test(arch.accent || '') ? arch.accent : C.violet;
    const handle = '@' + (p.username || summary.handle || '');
    return `
      ${avatarCircle(cx, 133, 46, summary.__avatar || null, p.displayName || p.username || key, accent, isWinner ? 4 : 2.5, isWinner ? C.action : accent)}
      <text x="${cx}" y="220" text-anchor="middle" font-family="Inter" font-weight="800" font-size="32" letter-spacing="-0.8" fill="${C.ink}">${esc(truncate(handle, 22))}</text>
      <text x="${cx}" y="355" text-anchor="middle" font-family="Inter" font-weight="800" font-size="148" letter-spacing="-7" fill="${isWinner ? C.action : C.ink}">${score}</text>
      <text x="${cx}" y="401" text-anchor="middle" font-family="Inter" font-weight="600" font-size="30" fill="${C.ink2}">${esc(truncate(arch.title || '', 24))}</text>
      ${isWinner ? `<rect x="${cx - 70}" y="419" width="140" height="36" rx="18" fill="${C.action}"/><text x="${cx}" y="444" text-anchor="middle" font-family="Inter" font-weight="800" font-size="20" letter-spacing="1.4" fill="${C.actionInk}">WINNER</text>` : ''}`;
  };
  const a = summaryA, b = summaryB;
  const sA = Number(a.score?.total) || 0, sB = Number(b.score?.total) || 0;
  const diff = Math.abs(sA - sB);
  const hA = '@' + (a.profile?.username || a.handle || 'a');
  const hB = '@' + (b.profile?.username || b.handle || 'b');
  let verdict;
  if (winner === 'a') verdict = `${hA} wins by ${diff} point${diff === 1 ? '' : 's'}.`;
  else if (winner === 'b') verdict = `${hB} wins by ${diff} point${diff === 1 ? '' : 's'}.`;
  else verdict = `A dead heat. ${sA}–${sB}.`;
  const accA = /^#[0-9a-fA-F]{6}$/.test(a.archetype?.accent || '') ? a.archetype.accent : C.violet;
  const accB = /^#[0-9a-fA-F]{6}$/.test(b.archetype?.accent || '') ? b.archetype.accent : C.violet;
  const defs = `
  <radialGradient id="glowA" cx="18%" cy="8%" r="55%"><stop offset="0%" stop-color="${accA}" stop-opacity="0.14"/><stop offset="100%" stop-color="${accA}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowB" cx="82%" cy="8%" r="55%"><stop offset="0%" stop-color="${accB}" stop-opacity="0.14"/><stop offset="100%" stop-color="${accB}" stop-opacity="0"/></radialGradient>`;
  const inner = `
  <rect width="1200" height="630" fill="url(#glowA)"/>
  <rect width="1200" height="630" fill="url(#glowB)"/>
  ${brandBar('FEEDBREAK · HEAD TO HEAD')}
  ${side(a, 308, winner === 'a', 'a')}
  ${side(b, 892, winner === 'b', 'b')}
  <line x1="600" y1="90" x2="600" y2="441" stroke="${C.hairline}" stroke-width="1"/>
  <text x="600" y="282" text-anchor="middle" font-family="Inter" font-weight="800" font-size="42" fill="${C.violet}">VS</text>
  <text x="600" y="500" text-anchor="middle" font-family="Inter" font-weight="800" font-size="32" fill="${C.ink}">${esc(verdict)}</text>
  ${footer('Compare yours', 358, 794)}`;
  return svgShell(inner, defs);
}

export function buildGenericSvg(handle = null) {
  const title = handle ? `@${handle}'s 2026 rewind` : 'What kind of poster were you?';
  const titleLines = handle ? wrapLines(title, 26, 2) : ['What kind of', 'poster were you?'];
  const defs = `<radialGradient id="gv" cx="85%" cy="0%" r="75%"><stop offset="0%" stop-color="${C.violet}" stop-opacity="0.18"/><stop offset="100%" stop-color="${C.violet}" stop-opacity="0"/></radialGradient>`;
  const inner = `
  <rect width="1200" height="630" fill="url(#gv)"/>
  ${brandBar()}
  ${titleLines.map((l, i) => `<text x="48" y="${210 + i * 82}" font-family="Inter" font-weight="800" font-size="72" letter-spacing="-3" fill="${C.ink}">${esc(l)}</text>`).join('')}
  <text x="48" y="${titleLines.length > 1 ? 340 : 292}" font-family="Inter" font-weight="400" font-size="30" fill="${C.ink2}">Your posts. Your score. Your 2026 archetype.</text>
  <g>
    <rect x="48" y="390" width="600" height="72" rx="36" fill="${C.surface}" stroke="#565568" stroke-width="1.5"/>
    <text x="86" y="435" font-family="Inter" font-weight="500" font-size="26" fill="${C.muted}">@ Enter any public handle</text>
    <rect x="664" y="390" width="270" height="72" rx="36" fill="${C.action}"/>
    <text x="782" y="435" text-anchor="middle" font-family="Inter" font-weight="800" font-size="27" fill="${C.actionInk}">Rewind it</text>
    <path d="M884 426 H912 M900 414 L912 426 L900 438" fill="none" stroke="${C.actionInk}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="48" y="512" font-family="Inter" font-weight="600" font-size="22" fill="${C.muted}">Free · No login · Ready in about 30 seconds</text>
  ${footer('Check yours', 312, 840)}`;
  return svgShell(inner, defs);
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
  return renderSvgToPng(buildSummarySvg(summary, avatarDataUri));
}

export async function renderCompareCard(summaryA, summaryB, winner = null) {
  const [avA, avB] = await Promise.all([
    fetchAvatarDataUri(summaryA?.profile?.avatar),
    fetchAvatarDataUri(summaryB?.profile?.avatar),
  ]);
  const a = { ...summaryA, __avatar: avA };
  const b = { ...summaryB, __avatar: avB };
  return renderSvgToPng(buildCompareSvg(a, b, winner));
}

export async function renderGenericCard(handle = null) {
  return renderSvgToPng(buildGenericSvg(handle));
}
