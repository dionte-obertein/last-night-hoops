// Last Night Hoops video engine (2D canvas). Reads stories/<slug>/spec.json (+ timing.json from voice.py).
// Everything is a pure function of (segment, time) so frames can be rendered in any order.
import { TEAMS } from './teams.js';
import { makeArena } from './court.js';

const W = 1080, H = 1920;
const VOLT = '#D8FF2A', RED = '#FF3B30', INK = '#09090B', WHITE = '#F6F6F1', GREY = '#8C8C92', PANEL = '#17171B';
const F = (s, w = 900, it = true) => `${it ? 'italic ' : ''}${w} ${s}px "Barlow Condensed"`;
const FI = (s, w = 800) => `${w} ${s}px Inter`;
await Promise.all([F(100), F(100, 800), F(100, 800, false), FI(100), FI(100, 600)].map(f => document.fonts.load(f)));

const SLUG = new URLSearchParams(location.search).get('story');
const spec = await (await fetch(`stories/${SLUG}/spec.json?${Date.now()}`)).json();
let timing = null;
try { const r = await fetch(`stories/${SLUG}/timing.json?${Date.now()}`); if (r.ok) timing = await r.json(); } catch (e) { }
const CFG = await (await fetch(`config.json?${Date.now()}`)).json().catch(() => ({}));
const BRAND = spec.brand || CFG.brand || 'LAST NIGHT HOOPS';
const HANDLE = spec.handle || CFG.handle || '@lastnight.hoops';

// ---------- utils ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const eOut = t => 1 - Math.pow(1 - clamp(t), 3);
const eIO = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eBack = t => { const c = 2.2; t = clamp(t); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const HR = (i, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const team = a => TEAMS[a] || { name: a, city: '', c: '#444', c2: '#999' };

// ---------- segments & timing ----------
const SEGS = spec.segments.map((s, i) => ({ ...s, i, lines: s.lines || [] }));
const MIN = { play: 5, jersey: 4.2, trade: 5, leaders: 5, hook: 3.2, lead: 5, stat: 4.2, quarter: 5, score: 3.5, number: 3.5, cta: 4.5 };
SEGS.forEach((s, i) => {
  const tm = timing?.segs?.[i];
  if (tm) { s.dur = tm.dur; s.lines.forEach((l, k) => Object.assign(l, tm.lines[k] || {})); }
  else { let t = 0.25; s.lines.forEach(l => { l.t = t; l.dur = Math.max(0.8, (l.say || '').split(' ').length * 0.34); t += l.dur + 0.12; }); s.dur = Math.max(MIN[s.type] || 3.5, t + 0.4); }
});
let acc = 0; SEGS.forEach(s => { s.start = acc; acc += s.dur; });
const TOTAL = acc;
// story counter: every segment that isn't hook/cta belongs to a story; segments with "same_story": true continue the previous one
let sc = 0; SEGS.forEach(s => { if (s.type === 'hook' || s.type === 'cta') return; if (!s.same_story || sc === 0) sc++; s.storyN = sc; });
const STORIES = sc;

// phase times: a line can carry "do": "<phase>"; otherwise the default line index for that phase is used
const DEF = { hook: { big: 0, punch: 1 }, lead: { up: 0, collapse: 1, final: 2 }, stat: { name: 0, badge: 1 }, quarter: { quarter: 0, lead: 1, final: 2 }, score: { score: 0, note: 1 }, number: { number: 0, sub: 1 }, cta: { ask: 0, follow: 1 }, play: { setup: 0, shot: 1, result: 2 }, jersey: { jersey: 0, stats: 0, badge: 1 }, trade: { a: 0, b: 1, note: 2 }, leaders: { rows: 0, note: 1 } };
function phase(s, name, fallback) {
  const l = s.lines.find(l => l.do === name); if (l) return l.t;
  const k = DEF[s.type]?.[name]; if (k !== undefined && s.lines[k] && !s.lines.some(x => x.do)) return s.lines[k].t;
  return fallback;
}
SEGS.forEach(s => {
  const L = s.lines, last = L.length ? L[L.length - 1] : { t: 0.2, dur: 1 };
  const P = s.P = {};
  if (s.type === 'hook') { P.big = 0.08; P.punch = phase(s, 'punch', last.t); }
  if (s.type === 'lead') { P.up = phase(s, 'up', 0.15); P.collapse = phase(s, 'collapse', Math.min(s.dur - 2.2, P.up + 1.6)); P.final = Math.max(phase(s, 'final', Math.min(s.dur - 1.1, P.collapse + 1.9)), P.collapse + 1.4); }
  if (s.type === 'stat') { P.name = phase(s, 'name', 0.1); P.stats = phase(s, 'stats', P.name + 0.45); P.badge = phase(s, 'badge', Math.max(P.stats + 1.2, last.t)); }
  if (s.type === 'quarter') { P.quarter = phase(s, 'quarter', 0.15); P.lead = phase(s, 'lead', P.quarter + 1.6); P.final = phase(s, 'final', Math.min(s.dur - 1, P.lead + 1.4)); }
  if (s.type === 'score') { P.score = phase(s, 'score', 0.12); P.note = phase(s, 'note', P.score + 1); }
  if (s.type === 'number') { P.number = phase(s, 'number', 0.12); P.sub = phase(s, 'sub', P.number + 0.9); }
  if (s.type === 'cta') { P.ask = phase(s, 'ask', 0.1); P.follow = phase(s, 'follow', P.ask + 1.4); }
  if (s.type === 'play') { P.setup = phase(s, 'setup', 0.1); P.shot = Math.max(P.setup + 0.8, phase(s, 'shot', P.setup + 1.6)); P.result = Math.max(P.shot + 1.0, phase(s, 'result', P.shot + 1.2)); }
  if (s.type === 'jersey') { P.jersey = phase(s, 'jersey', 0.1); P.stats = Math.max(P.jersey + 0.6, phase(s, 'stats', P.jersey + 0.8)); P.badge = Math.max(P.stats + 1.0, phase(s, 'badge', P.stats + 1.4)); }
  if (s.type === 'trade') { P.a = phase(s, 'a', 0.15); P.b = Math.max(P.a + 0.8, phase(s, 'b', P.a + 1.6)); P.note = Math.max(P.b + 0.8, phase(s, 'note', P.b + 1.6)); }
  if (s.type === 'leaders') { P.rows = phase(s, 'rows', 0.15); P.note = Math.max(P.rows + 1.4, phase(s, 'note', P.rows + 2.2)); }
});

// ---------- sound cues (global seconds) ----------
const cues = [];
const cue = (s, t, type, extra = {}) => cues.push({ t: +(s.start + t).toFixed(3), type, ...extra });
SEGS.forEach(s => {
  const P = s.P;
  if (s.i > 0) cue(s, 0, 'whoosh');
  if (s.type === 'hook') { cue(s, P.big + 0.12, 'slam'); cue(s, P.punch + 0.05, 'stamp'); }
  if (s.type === 'lead') { cue(s, P.up + 0.1, 'ticks', { len: 0.6 }); cue(s, P.collapse, 'drop'); cue(s, P.collapse + 1.0, 'slam'); cue(s, P.final, 'buzzer'); }
  if (s.type === 'stat') { if (!s.card?.scene) { cue(s, P.name + 0.05, 'hit'); cue(s, P.stats + 0.1, 'ticks', { len: 0.7 }); } cue(s, P.badge, 'stamp'); }
  if (s.type === 'quarter') { cue(s, P.quarter + 0.1, 'ticks', { len: 0.8 }); cue(s, P.lead, 'slam'); cue(s, P.final, 'buzzer'); }
  if (s.type === 'score') { cue(s, P.score, 'slam'); }
  if (s.type === 'number') { cue(s, P.number + 0.1, s.card?.scene ? 'stamp' : 'slam'); }
  if (s.type === 'cta') { cue(s, P.ask, 'hit'); cue(s, P.follow, 'stamp'); }
  if (s.type === 'play') { cue(s, P.setup + 0.1, 'ticks', { len: 0.5 }); cue(s, P.shot, 'whoosh'); cue(s, P.shot + 0.75, 'swish'); cue(s, P.shot + 0.8, 'buzzer'); cue(s, P.result, 'slam'); }
  if (s.type === 'jersey') { cue(s, P.jersey + 0.1, 'hit'); cue(s, P.stats + 0.1, 'ticks', { len: 0.7 }); cue(s, P.badge, 'stamp'); }
  if (s.type === 'trade') { cue(s, P.a, 'slam'); cue(s, P.b, 'hit'); cue(s, P.note, 'stamp'); }
  if (s.type === 'leaders') { cue(s, P.rows, 'hit'); cue(s, P.rows + 0.2, 'ticks', { len: 1.0 }); cue(s, P.note, 'stamp'); }
  // arena sound for 3D segments: crowd bed, sneaker squeaks, swishes, swats, roars
  const sc = s.card?.scene; const is3D = sc || s.type === 'play';
  if (is3D) cue(s, 0, 'crowd', { len: s.dur, gain: 0.13 });
  if (s.type === 'play') { cue(s, P.setup + 0.3, 'squeak'); cue(s, P.shot - 0.2, 'squeak'); cue(s, P.result + 0.05, 'roar', { gain: 0.6 }); }
  if (sc && s.type === 'stat') {
    const B = s.lines.length ? (sc.beats || [{ line: 0, mode: sc.mode || 'score' }]).map(b => ({ ...b, at: (s.lines[b.line] || s.lines[0]).t - 0.15 })) : [];
    B.forEach((b, i) => { const end = i + 1 < B.length ? B[i + 1].at : s.dur; const st = i === 0 ? 0 : Math.max(0, b.at); const off = i === 0 ? 0.25 : 0;
      const hits = []; for (let k = 0; ; k++) { const at = st + k * 1.6 + 1.2 - off; if (at >= end) break; if (at > st) hits.push(at); }
      hits.forEach((at, k) => { if (k % 2 === 0) cue(s, at - 0.6, 'squeak'); cue(s, at, 'swish', { gain: 0.12 }); }); // quiet net sound on every make
      const big = hits[hits.length - 1]; if (big !== undefined) { if (b.mode === 'blocks') cue(s, big, 'swat'); cue(s, big + 0.05, 'roar', { gain: 0.38 }); } }); // the big one only
  }
  if (sc && s.type === 'hook') { cue(s, Math.max(0.05, ((sc.freeze ?? 1.05) + 0.02 < 1.07 ? 0.33 : 0.05)), 'swat'); cue(s, 0.4, 'roar', { gain: 0.5 }); }
  if (sc && (s.type === 'number' || s.type === 'score')) cue(s, 0.1, 'roar', { gain: sc.mode === 'walkoff' ? 0.15 : 0.35 });
});

// ---------- canvas ----------
const cv = document.getElementById('c'), g = cv.getContext('2d');
const grain = Array.from({ length: 4 }, (_, k) => { const c = document.createElement('canvas'); c.width = 360; c.height = 640; const x = c.getContext('2d'); const id = x.createImageData(360, 640); for (let i = 0; i < id.data.length; i += 4) { const v = HR(i, k) * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } x.putImageData(id, 0, 0); return c; });
const halftone = (() => { const c = document.createElement('canvas'); c.width = W; c.height = 700; const x = c.getContext('2d'); for (let y = 0; y < 700; y += 22) for (let xx = (y / 22) % 2 ? 11 : 0; xx < W; xx += 22) { const r = 5.5 * (y / 700); x.fillStyle = '#fff'; x.beginPath(); x.arc(xx, y, r, 0, 7); x.fill(); } return c; })();

function para(x, y, w, h, sk = 0.22) { const o = h * sk; g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + w + o, y); g.lineTo(x + w - o, y + h); g.lineTo(x - o, y + h); g.closePath(); }
function fit(str, font, size, maxW) { let s = size; g.font = font(s); while (g.measureText(str).width > maxW && s > 20) { s -= 4; g.font = font(s); } return s; }
function text(str, x, y, size, o = {}) {
  const font = o.font || F; let s = o.maxW ? fit(str, font, size, o.maxW) : size; g.font = font(s);
  g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'alphabetic';
  if (o.block) { g.fillStyle = o.block; g.fillText(str, x + s * 0.045, y + s * 0.045); }
  if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || s * 0.12; g.strokeStyle = o.stroke; g.strokeText(str, x, y); }
  g.fillStyle = o.color || WHITE; g.fillText(str, x, y); return s;
}
function chip(abbr, x, y, h = 86, o = {}) {
  const T = team(abbr); const label = o.label || abbr; g.font = F(h * 0.78);
  const bs = h * 1.25; const w = g.measureText(label).width + h * 0.9 + bs * 0.75; const x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  para(x0, y, w, h); g.fillStyle = T.c; g.fill();
  para(x0 - h * 0.04, y + h - h * 0.12, w, h * 0.12); g.fillStyle = T.c2; g.fill();
  if (!o.noBadge) g.drawImage(badgeCanvas(abbr), x0 - bs * 0.3, y + h / 2 - bs / 2, bs, bs);
  text(label, x0 + bs * 0.62 + (w - bs * 0.62) / 2, y + h * 0.8, h * 0.78, { color: '#fff' }); return w;
}
function stamp(str, x, y, size, color, t, rot = -0.07, txtColor = INK) {
  if (t <= 0) return; const k = eBack(t / 0.28), sc = lerp(2.2, 1, k); g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.globalAlpha = clamp(t / 0.1);
  g.font = F(size); const w = g.measureText(str).width + size * 0.7, h = size * 1.08; para(-w / 2, -h / 2, w, h, 0.18); g.fillStyle = color; g.fill();
  text(str, 0, h * 0.36, size, { color: txtColor }); g.restore();
}
function countTo(v, t, d = 0.6) { return Math.round(v * eOut(t / d)); }


// ---------- original team badges (team colors + a letter; never a real logo) ----------
const BADGE_CACHE = {};
function badgeCanvas(ab, size = 256) {
  const key = ab + size; if (BADGE_CACHE[key]) return BADGE_CACHE[key];
  const T = team(ab); const c = document.createElement('canvas'); c.width = c.height = size; const b = c.getContext('2d'); const s = size / 256;
  let h = 0; for (const ch of ab) h = (h * 31 + ch.charCodeAt(0)) % 997; const shape = h % 4;
  b.translate(size / 2, size / 2); b.scale(s, s);
  const path = (r) => { b.beginPath(); if (shape === 0) b.arc(0, 0, r, 0, 7); else if (shape === 1) { b.moveTo(-r * 0.85, -r * 0.9); b.lineTo(r * 0.85, -r * 0.9); b.lineTo(r * 0.85, r * 0.15); b.quadraticCurveTo(r * 0.8, r * 0.75, 0, r); b.quadraticCurveTo(-r * 0.8, r * 0.75, -r * 0.85, r * 0.15); b.closePath(); }
    else if (shape === 2) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; b.lineTo(Math.cos(a) * r, Math.sin(a) * r); } b.closePath(); } else { b.moveTo(0, -r); b.lineTo(r, 0); b.lineTo(0, r); b.lineTo(-r, 0); b.closePath(); } };
  path(122); b.fillStyle = T.c2 === '#1A1A1A' ? '#f2f2f2' : T.c2; b.fill();
  path(104); b.fillStyle = T.c; b.fill();
  b.save(); path(104); b.clip(); b.fillStyle = 'rgba(255,255,255,0.10)'; b.fillRect(-130, -130, 260, 95); b.fillStyle = 'rgba(0,0,0,0.18)'; b.beginPath(); b.moveTo(-130, 60); b.lineTo(130, 10); b.lineTo(130, 130); b.lineTo(-130, 130); b.fill(); b.restore();
  const nm = T.name; const letter = /^\d/.test(nm) ? nm.slice(0, 2) : nm[0];
  b.font = `italic 900 ${letter.length > 1 ? 120 : 160}px "Barlow Condensed"`; b.textAlign = 'center'; b.textBaseline = 'middle';
  b.lineWidth = 14; b.strokeStyle = T.c2 === '#1A1A1A' ? '#111' : T.c2; b.strokeText(letter, 4, 10); b.fillStyle = '#fff'; b.fillText(letter, 4, 10);
  BADGE_CACHE[key] = c; return c;
}


// ---------- 3D arena ----------
const ARENA = makeArena(W, H, TEAMS, badgeCanvas);
const BACKDROPS = {};
function backdrop(ab) {
  if (!ab) return null; if (BACKDROPS[ab]) return BACKDROPS[ab];
  const raw = ARENA.renderBackdrop(ab); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.filter = 'blur(10px) brightness(0.55) saturate(1.1)'; x.drawImage(raw, -40, -40, W + 80, H + 80); x.filter = 'none';
  BACKDROPS[ab] = c; return c;
}
const segTeam = s => s.team || s.home || s.card?.team || s.card?.a?.t || null;
const FIRST_TEAM = SEGS.map(segTeam).find(Boolean) || 'LAL';
SEGS.forEach(s => backdrop(segTeam(s) || FIRST_TEAM));
let FNO = 0;

// ---------- background ----------
function background(s, t, T) {
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  const bd = backdrop(segTeam(s) || FIRST_TEAM); if (bd) { g.save(); const z = 1.04 + 0.02 * Math.sin(T * 0.3); g.translate(W / 2, H / 2); g.scale(z, z); g.drawImage(bd, -W / 2, -H / 2); g.restore(); g.fillStyle = 'rgba(9,9,11,0.35)'; g.fillRect(0, 0, W, H); }
  const acc = s.accent || (s.team ? team(s.team).c : s.home ? team(s.home).c : '#2b2b33');
  const gr = g.createRadialGradient(W * 0.5, H * 0.32, 50, W * 0.5, H * 0.32, 1100); gr.addColorStop(0, acc + 'AA'); gr.addColorStop(0.55, acc + '22'); gr.addColorStop(1, '#00000000');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // diagonal speed stripes
  g.save(); g.globalAlpha = 0.035; g.fillStyle = '#fff'; const off = (T * 160) % 120;
  for (let x = -H; x < W + H; x += 120) { g.beginPath(); g.moveTo(x + off, 0); g.lineTo(x + off + 38, 0); g.lineTo(x + off + 38 - H * 0.5, H); g.lineTo(x + off - H * 0.5, H); g.fill(); }
  g.restore();
  // court lines motif (generic half court)
  g.save(); g.globalAlpha = 0.0; g.strokeStyle = '#fff'; g.lineWidth = 6; g.translate(W / 2, H * 0.92);
  g.beginPath(); g.arc(0, 0, 820, Math.PI, 2 * Math.PI); g.stroke(); g.strokeRect(-260, -640, 520, 640); g.beginPath(); g.arc(0, -640, 190, Math.PI, 2 * Math.PI); g.stroke(); g.restore();
  g.save(); g.globalAlpha = 0.06; g.drawImage(halftone, 0, H - 700); g.restore();
  const v = g.createRadialGradient(W / 2, H / 2, 500, W / 2, H / 2, 1250); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000c'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
function topBar(s, t) {
  const a = clamp((t - (s.type === 'hook' ? 0.5 : 0)) / 0.25); if (a <= 0) return; g.save(); g.globalAlpha = a;
  g.font = F(54); const bw = g.measureText(BRAND).width + 50; para(70, 150, bw, 70); g.fillStyle = VOLT; g.fill(); text(BRAND, 70 + bw / 2, 205, 54, { color: INK });
  text(spec.date_label || '', 70 + bw + 34, 205, 50, { align: 'left', color: WHITE, font: s => F(s, 800) });
  if (s.rank) { // countdown badge (Mon/Thu "Top 5"): volt "#3" in the counter slot
    g.font = F(84); const rl = '#' + s.rank, rw = g.measureText(rl).width + 50; para(W - 70 - rw, 140, rw, 96); g.fillStyle = VOLT; g.fill(); text(rl, W - 70 - rw / 2, 220, 84, { color: INK });
  } else if (s.storyN && !SEGS.some(x => x.rank)) { const lbl = `${String(s.storyN).padStart(2, '0')}/${String(STORIES).padStart(2, '0')}`; text(lbl, W - 90, 205, 56, { align: 'right', color: GREY }); }
  g.restore();
}

// ---------- captions (word-by-word) ----------
function richWords(str) { const out = []; str.split(/\s+/).filter(Boolean).forEach(w => { const hi = /\*/.test(w); out.push({ w: w.replace(/\*/g, ''), hi }); }); return out; }
function captions(s, t) {
  if (s.nocap) return;
  const L = s.lines.find(l => l.cap && t >= l.t - 0.05 && t < l.t + l.dur + 0.2); if (!L) return;
  if (!L.cap) return; const src = L.cap; const words = richWords(src.toUpperCase());
  const wts = words.map(w => w.w === '/' ? 0 : w.w.length + 2), tot = wts.reduce((a, b) => a + b, 0); let c = 0; words.forEach((w, k) => { w.at = L.t + (c / tot) * L.dur * 0.92; c += wts[k]; });
  let size = 78, space, rows; const maxW = 920;
  for (; size >= 54; size -= 6) {
    g.font = F(size); space = size * 0.24; rows = [[]]; let rw = 0;
    words.forEach(w => { if (w.w === '/') { if (rows[rows.length - 1].length) rows.push([]); rw = 0; return; } w.wd = g.measureText(w.w).width; if (rw + w.wd > maxW && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push(w); rw += w.wd + space; });
    if (rows.length <= 2) break;
  }
  const show = rows.slice(-2); const y0 = 1565 - (show.length - 1) * size * 0.98;
  show.forEach((row, ri) => {
    const totalW = row.reduce((a, w) => a + w.wd, 0) + space * (row.length - 1); let x = W / 2 - totalW / 2;
    row.forEach(w => {
      const dt = t - w.at; if (dt < 0) { x += w.wd + space; return; }
      const pop = 1 + 0.16 * Math.exp(-dt * 14); const cur = dt < 0.32; g.save(); g.translate(x + w.wd / 2, y0 + ri * size * 0.98); g.scale(pop, pop);
      text(w.w, 0, 0, size, { stroke: '#000', sw: 13, color: (w.hi || cur) ? VOLT : WHITE }); g.restore(); x += w.wd + space;
    });
  });
}

// ---------- cards ----------
function finalStrip(fin, y, t, o = {}) {
  if (t <= 0) return; const ks = Object.keys(fin); const [a, b] = ks; const win = fin[a] >= fin[b] ? a : b; const lose = win === a ? b : a;
  const x = lerp(-900, 0, eOut(t / 0.35)); g.save(); g.translate(x, 0);
  para(110, y, 860, 250, 0.08); g.fillStyle = PANEL + 'F0'; g.fill(); para(110, y, 160, 250, 0.08); g.fillStyle = VOLT; g.fill();
  g.save(); g.translate(185, y + 125); g.rotate(-Math.PI / 2); text(o.label || 'FINAL', 0, 22, 62, { color: INK }); g.restore();
  [[win, 0], [lose, 1]].forEach(([ab, r]) => {
    const yy = y + 28 + r * 108; chip(ab, 300, yy, 86, { label: team(ab).name.length > 9 ? ab : team(ab).name });
    text(String(fin[ab]), 920, yy + 82, 104, { align: 'right', color: r === 0 ? VOLT : GREY });
  });
  g.restore();
}
function shakeOf(s, t) { let a = 0; const hits = []; const P = s.P;
  if (s.type === 'hook') hits.push([P.big + 0.12, 26], [P.punch + 0.05, 14]);
  if (s.type === 'lead') hits.push([P.collapse + 1.0, 18], [P.final, 8]);
  if (s.type === 'stat') hits.push([P.badge, 12], [P.name, 8]);
  if (s.type === 'quarter') hits.push([P.lead, 16]);
  if (s.type === 'number' || s.type === 'score') hits.push([(P.number ?? P.score) + 0.1, 16]);
  if (s.type === 'cta') hits.push([P.follow, 10]);
  if (s.type === 'play') hits.push([P.shot + 0.75, 10], [P.result, 18]);
  if (s.type === 'jersey') hits.push([P.jersey + 0.3, 8], [P.badge, 12]);
  if (s.type === 'trade') hits.push([P.a, 14]);
  if (s.type === 'leaders') hits.push([P.note, 8]);
  for (const [ts, A] of hits) if (t > ts) a += A * Math.exp(-(t - ts) * 9);
  return a;
}

function drawHook(s, t) {
  const P = s.P, c = s.card; const u = t - P.big;
  if (u > 0) {
    const k = eOut(u / 0.22), sc = lerp(3.2, 1, k);
    for (let gh = 3; gh >= 0; gh--) { const uu = u - gh * 0.03; if (uu < 0) continue; const kk = eOut(uu / 0.22), ss = lerp(3.2, 1, kk); g.save(); g.globalAlpha = gh ? 0.18 : 1; g.translate(W / 2, 880); g.scale(ss, ss); text(c.big, 0, 0, 760, { color: VOLT, block: '#000', maxW: 980 }); g.restore(); }
    if (u < 0.25) { g.save(); g.globalAlpha = (0.25 - u) * 2.4; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.restore(); }
    // radial speed lines
    g.save(); g.globalAlpha = clamp(1 - u * 1.2) * 0.5; g.strokeStyle = VOLT; g.lineWidth = 8; for (let i = 0; i < 26; i++) { const an = i / 26 * Math.PI * 2 + 0.2, r0 = 520 + 200 * HR(i), r1 = r0 + 260 + 300 * k; g.beginPath(); g.moveTo(W / 2 + Math.cos(an) * r0, 700 + Math.sin(an) * r0); g.lineTo(W / 2 + Math.cos(an) * r1, 700 + Math.sin(an) * r1); g.stroke(); } g.restore();
    const kt = u - 0.3; if (kt > 0 && c.kicker) { const x = lerp(-W, 0, eOut(kt / 0.3)); g.save(); g.translate(x, 0); g.font = F(96); const w = g.measureText(c.kicker).width + 80; para(W / 2 - w / 2, 960, w, 120); g.fillStyle = '#000'; g.fill(); text(c.kicker, W / 2, 1056, 96, { color: WHITE }); g.restore(); }
  }
  if (c.top) { const a = clamp((t - 0.05) / 0.2); g.save(); g.globalAlpha = a; text(c.top, W / 2, 330, 84, { color: WHITE, maxW: 940 }); g.restore(); }
  if (c.punch) stamp(c.punch, W / 2, 1210, 120, RED, t - P.punch, -0.06, '#fff');
}

function drawLead(s, t) {
  const P = s.P, c = s.card, T = team(c.team), O = team(c.opp);
  const lead = c.lead, fm = c.final[c.team] - c.final[c.opp]; const held = fm > 0;
  // value curve
  let v; const up = t - P.up, co = t - P.collapse;
  if (co < 0) v = lead * eOut(up / 0.6);
  else if (held) { const dip = c.dip ?? -1; v = co < 1.0 ? lerp(lead, dip, eIO(co / 1.0)) : lerp(dip, fm, eOut((co - 1.0) / 0.5)); }
  else v = lerp(lead, fm, eIO(co / 1.0));
  const vr = Math.round(v), neg = vr < 0;
  // header
  const ha = clamp(up / 0.2); g.save(); g.globalAlpha = ha; g.translate(lerp(-200, 0, eOut(up / 0.3)), 0);
  chip(c.team, W / 2, 300, 104, { align: 'center', label: T.name }); text(`VS ${O.name}`, W / 2, 470, 60, { color: GREY, font: s => F(s, 800) }); g.restore();
  // big number
  const fin = t - P.final; const shrink = fin > 0 ? eOut(fin / 0.4) : 0;
  g.save(); g.translate(W / 2, lerp(860, 760, shrink)); const sc = lerp(1, 0.72, shrink); g.scale(sc, sc);
  const word = vr === 0 ? 'TIED' : neg ? 'DOWN' : 'UP'; const col = neg ? RED : vr === 0 ? WHITE : VOLT;
  if (vr === 0) text('TIED', 0, 60, 300, { color: WHITE, block: '#000' });
  else { text(word, 0, -230, 110, { color: col }); text(String(Math.abs(vr)), 0, 120, 400, { color: col, block: T.c }); }
  g.restore();
  // meter
  const my = lerp(1020, 900, shrink), mw = 860, mx = W / 2; const scale = (mw / 2) / (lead * 1.08);
  g.fillStyle = '#ffffff18'; g.fillRect(mx - mw / 2, my, mw, 34); g.fillStyle = WHITE; g.fillRect(mx - 3, my - 14, 6, 62);
  const bw = Math.abs(v) * scale; g.fillStyle = neg ? RED : T.c; g.fillRect(neg ? mx - bw : mx, my + 4, bw, 26);
  text(c.team, mx + mw / 2 + 6, my + 30, 40, { align: 'left', color: GREY }); text(c.opp, mx - mw / 2 - 6, my + 30, 40, { align: 'right', color: GREY });
  if (c.stat && co > 0 && fin < 0) stamp(`${c.stat.v} ${c.stat.k}`, W / 2, 1180, 92, RED, co - 0.15, -0.05, '#fff');
  if (!c.stat && co > 1.0 && fin < 0) { const lbl = held ? 'HELD ON' : 'LEAD GONE'; stamp(lbl, W / 2, 1180, 92, held ? VOLT : WHITE, co - 1.0, -0.05, INK); }
  finalStrip(c.final, 1030, fin); if (c.tag && fin > 0.35) stamp(c.tag, W / 2, 1345, 64, VOLT, fin - 0.35, -0.04, INK);
}

function drawStat(s, t) {
  const P = s.P, c = s.card, T = team(c.team); const n = t - P.name;
  if (n > 0) {
    const x = lerp(W, 0, eOut(n / 0.3)); g.save(); g.translate(x, 0);
    text(c.first || '', W / 2, 420, 120, { color: WHITE, maxW: 940 }); text(c.last, W / 2, 640, 280, { color: VOLT, block: T.c, maxW: 980 }); g.restore();
    const ca = clamp((n - 0.2) / 0.2); g.save(); g.globalAlpha = ca; chip(c.team, W / 2, 690, 80, { align: 'center', label: c.team_label || T.name }); g.restore();
  }
  const st = t - P.stats; const items = c.stats || []; const gap = 28, tw = (880 - gap * (items.length - 1)) / items.length;
  items.forEach((it, k) => {
    const u = st - k * 0.12; if (u <= 0) return; const x0 = 100 + k * (tw + gap), yy = lerp(1200, 850, eOut(u / 0.3));
    g.save(); g.globalAlpha = clamp(u / 0.15); para(x0, yy, tw, 300, 0.06); g.fillStyle = PANEL + 'F2'; g.fill(); para(x0, yy, tw, 14, 0.06); g.fillStyle = it.hi ? VOLT : T.c; g.fill();
    const num = typeof it.v === 'number' ? String(countTo(it.v, u, 0.7)) : it.v;
    text(num, x0 + tw / 2, yy + 210, items.length > 2 ? 190 : 230, { color: it.hi ? VOLT : WHITE, maxW: tw - 30 }); text(it.k, x0 + tw / 2, yy + 278, 60, { color: GREY }); g.restore();
  });
  if (c.badge) stamp(c.badge, W / 2, 1240, 92, RED, t - P.badge, -0.05, '#fff');
  if (c.sub && t - P.badge > 0.3) { const a = clamp((t - P.badge - 0.3) / 0.25); g.save(); g.globalAlpha = a; text(c.sub, W / 2, 1345, 58, { color: WHITE, maxW: 920, font: s => F(s, 800) }); g.restore(); }
}

function drawQuarter(s, t) {
  const P = s.P, c = s.card; const q = t - P.quarter;
  if (q < 0.25) { // matchup intro before the quarter graphic
    const a = clamp(t / 0.2) * clamp(1 - q / 0.25); g.save(); g.globalAlpha = a;
    const A = team(c.a.t), Bt = team(c.b.t); g.translate(lerp(-300, 0, eOut(t / 0.35)), 0);
    text(A.name, W / 2, 640, 190, { color: WHITE, block: A.c, maxW: 960 }); text('VS', W / 2, 790, 110, { color: VOLT });
    text(Bt.name, W / 2, 980, 190, { color: WHITE, block: Bt.c, maxW: 960 }); if (c.intro) stamp(c.intro, W / 2, 1150, 80, VOLT, t - 0.3, -0.05, INK); g.restore();
  }
  if (q > 0) {
    g.save(); g.globalAlpha = clamp(q / 0.15); g.font = F(70); const lw = g.measureText(c.label).width + 60; para(W / 2 - lw / 2, 300, lw, 92); g.fillStyle = VOLT; g.fill(); text(c.label, W / 2, 372, 70, { color: INK }); g.restore();
    const rows = [c.a, c.b], mx = Math.max(c.a.s, c.b.s);
    rows.forEach((r, k) => {
      const u = q - 0.1 - k * 0.1; if (u <= 0) return; const yy = 470 + k * 200, T = team(r.t);
      g.save(); g.translate(lerp(-W, 0, eOut(u / 0.3)), 0);
      chip(r.t, 90, yy, 92, { label: r.t }); const bx = 330, bwMax = 500, val = countTo(r.s, u - 0.2, 0.8);
      g.fillStyle = '#ffffff14'; g.fillRect(bx, yy + 10, bwMax, 72); g.fillStyle = T.c; g.fillRect(bx, yy + 10, bwMax * (val / mx), 72); g.fillStyle = T.c2; g.fillRect(bx, yy + 74, bwMax * (val / mx), 8);
      text(String(val), 1000, yy + 82, 120, { align: 'right', color: r.s === mx ? VOLT : WHITE }); g.restore();
    });
  }
  const l = t - P.lead; if (l > 0 && c.lead) { g.save(); const k = eBack(l / 0.3), sc = lerp(2, 1, k); g.translate(W / 2, 1000); g.scale(sc, sc); g.globalAlpha = clamp(l / 0.1); text('LED BY', 0, -170, 80, { color: WHITE }); text(String(c.lead), 0, 70, 300, { color: VOLT, block: team(c.a.t).c }); g.restore();
    if (c.note) stamp(c.note, 810, 940, 54, RED, l - 0.35, 0.09, '#fff'); }
  const f = t - P.final; if (c.final && f > 0) { g.save(); g.globalAlpha = 1; g.fillStyle = INK + 'C0'; g.fillRect(0, 1085, W, 290); g.restore(); finalStrip(c.final, 1100, f); }
}

function drawScore(s, t) {
  const P = s.P, c = s.card; if (c.title) text(c.title, W / 2, 520, 110, { color: WHITE, maxW: 940 }); finalStrip(c.final, 640, t - P.score, { label: c.label });
  if (c.note) stamp(c.note, W / 2, 1060, 80, VOLT, t - P.note, -0.05, INK);
}
function drawNumber(s, t) {
  const P = s.P, c = s.card; const u = t - P.number;
  if (c.top) text(c.top, W / 2, 420, 92, { color: WHITE, maxW: 940 });
  if (u > 0) { g.save(); const k = eBack(u / 0.3); g.translate(W / 2, 860); g.scale(lerp(2.4, 1, k), lerp(2.4, 1, k)); g.globalAlpha = clamp(u / 0.1); text(String(c.value), 0, 0, 460, { color: c.color === 'red' ? RED : VOLT, block: c.team ? team(c.team).c : '#000', maxW: 980 }); g.restore();
    text(c.label || '', W / 2, 990, 100, { color: WHITE, maxW: 940 }); }
  if (c.sub) stamp(c.sub, W / 2, 1170, 70, RED, t - P.sub, -0.05, '#fff');
}
function drawCta(s, t) {
  const P = s.P, c = s.card || {}; const a = t - P.ask;
  const lines = c.ask || ['TIRED OF', 'KEEPING UP', 'WITH THE NBA?'];
  lines.forEach((ln, k) => { const u = a - k * 0.12; if (u <= 0) return; g.save(); g.translate(lerp(k % 2 ? W : -W, 0, eOut(u / 0.3)), 0); text(ln, W / 2, 470 + k * 150, 160, { color: k === 1 ? VOLT : WHITE, maxW: 960, block: '#000' }); g.restore(); });
  const f = t - P.follow;
  if (f > 0) {
    g.save(); g.globalAlpha = clamp(f / 0.2); text(c.line || "WE'LL DO IT FOR YOU.", W / 2, 1000, 84, { color: WHITE, font: s => F(s, 800), maxW: 940 }); g.restore();
    const pulse = 1 + 0.04 * Math.sin(Math.max(0, f - 0.4) * 9); g.save(); g.translate(W / 2, 1170); g.scale(eBack(f / 0.3) * pulse, eBack(f / 0.3) * pulse);
    para(-330, -80, 660, 160, 0.15); g.fillStyle = VOLT; g.fill(); text('FOLLOW', 0, 50, 140, { color: INK }); g.restore();
    g.save(); g.globalAlpha = clamp((f - 0.2) / 0.2); text(HANDLE, W / 2, 1335, 70, { color: WHITE, font: s => FI(s, 800) }); g.restore();
  }
}

// ---------- big play on a court diagram ----------
const ZONES = { 'left-corner': [-22, 3], 'right-corner': [22, 3], 'left-wing': [-17, 18], 'right-wing': [17, 18], 'top': [0, 25.5], 'deep': [0, 33], 'halfcourt': [0, 41],
  'paint': [0, 3], 'left-block': [-6, 2], 'right-block': [6, 2], 'left-elbow': [-8, 14], 'right-elbow': [8, 14], 'ft-line': [0, 14], 'left-baseline': [-13, 3], 'right-baseline': [13, 3],
  'left-midrange': [-13, 11], 'right-midrange': [13, 11] };
function drawPlay(s, t) {
  const P = s.P, c = s.card, T = team(c.team);
  const img = ARENA.renderPlay(c, P, t, FNO); g.drawImage(img, 0, 0);
  const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 420);
  const gb = g.createLinearGradient(0, H - 700, 0, H); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = gb; g.fillRect(0, H - 700, W, 700);
  const st = t - P.shot, rs = t - P.result;
  if (c.clock && st < 0.6) { const a = clamp((t - P.setup - 0.2) / 0.2) * clamp(1 - st / 0.6); g.save(); g.globalAlpha = a; text(c.clock, W / 2, 680, 200, { color: RED, block: '#000' }); text(c.clock_label || 'SECONDS LEFT', W / 2, 745, 52, { color: WHITE }); g.restore(); }
  const sb = clamp((t - P.setup - 0.3) / 0.3); if (sb > 0) {
    const flip = rs > 0, sc2 = flip ? c.after : c.before; const yy = 250;
    g.save(); g.globalAlpha = sb; para(110, yy, 860, 150, 0.08); g.fillStyle = PANEL + 'E6'; g.fill();
    [c.team, c.opp].forEach((ab, k) => { const x0 = 165 + k * 420; chip(ab, x0, yy + 40, 70, { label: ab });
      const v = sc2?.[ab]; const changed = flip && c.before?.[ab] !== c.after?.[ab]; const pop = changed ? 1 + 0.35 * Math.exp(-rs * 6) : 1;
      g.save(); g.translate(x0 + 360, yy + 112); g.scale(pop, pop); text(String(v ?? ''), 0, 0, 100, { align: 'right', color: changed ? VOLT : WHITE }); g.restore(); });
    text(c.period || '4TH', W / 2, yy + 190, 46, { color: WHITE }); g.restore();
  }
  if (c.label) stamp(c.label, W / 2, 1180, 120, VOLT, rs, -0.06, INK);
  if (c.player && rs > 0.25) { g.save(); g.globalAlpha = clamp((rs - 0.25) / 0.25); text(c.player, W / 2, 1330, 84, { color: WHITE, block: T.c, maxW: 940 }); g.restore(); }
}

// ---------- player spotlight on a jersey (no likeness, no logos) ----------
function jerseyPath(x, y, w, h) {
  const n = w * 0.2; g.beginPath();
  g.moveTo(x + w * 0.2, y); g.lineTo(x + w / 2 - n, y); g.quadraticCurveTo(x + w / 2, y + h * 0.14, x + w / 2 + n, y); g.lineTo(x + w * 0.8, y);
  g.quadraticCurveTo(x + w * 0.83, y + h * 0.22, x + w, y + h * 0.3); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h * 0.3);
  g.quadraticCurveTo(x + w * 0.17, y + h * 0.22, x + w * 0.2, y); g.closePath();
}
function tiles(items, st, yTop, T) {
  const gap = 28, tw = (880 - gap * (items.length - 1)) / items.length;
  items.forEach((it, k) => { const u = st - k * 0.12; if (u <= 0) return; const x0 = 100 + k * (tw + gap), yy = lerp(yTop + 300, yTop, eOut(u / 0.3));
    g.save(); g.globalAlpha = clamp(u / 0.15); para(x0, yy, tw, 260, 0.06); g.fillStyle = PANEL + 'F2'; g.fill(); para(x0, yy, tw, 12, 0.06); g.fillStyle = it.hi ? VOLT : T.c; g.fill();
    const num = typeof it.v === 'number' ? String(countTo(it.v, u, 0.7)) : it.v;
    text(num, x0 + tw / 2, yy + 180, items.length > 3 ? 150 : 200, { color: it.hi ? VOLT : WHITE, maxW: tw - 30 }); text(it.k, x0 + tw / 2, yy + 240, 54, { color: GREY, maxW: tw - 20 }); g.restore(); });
}
function drawJersey(s, t) {
  const P = s.P, c = s.card, T = team(c.team);
  g.drawImage(ARENA.renderSpotlight(c, P, t), 0, 0);
  const gb = g.createLinearGradient(0, H - 900, 0, H); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = gb; g.fillRect(0, H - 900, W, 900);
  const j = t - P.jersey; if (j > 0.3) { g.save(); g.globalAlpha = clamp((j - 0.3) / 0.25); chip(c.team, W / 2, 250, 74, { align: 'center', label: T.name.length > 9 ? c.team : T.name }); text(`${c.first || ''} ${c.last}`.trim(), W / 2, 1000, 96, { color: VOLT, maxW: 960, block: '#000' }); g.restore(); }
  tiles(c.stats || [], t - P.stats, 1040, T);
  if (c.badge) stamp(c.badge, W / 2, 400, 84, RED, t - P.badge, -0.05, '#fff');
}

// ---------- trade / signing ----------
function drawTrade(s, t) {
  const P = s.P, c = s.card;
  stamp(c.title || 'TRADE', W / 2, 330, 110, VOLT, t - P.a + 0.2, -0.04, INK);
  [[c.a, P.a, 450], [c.b, P.b, 830]].forEach(([side, ph, y]) => {
    if (!side) return; const u = t - ph; if (u <= 0) return; const T = team(side.t);
    g.save(); g.translate(lerp(side === c.a ? -W : W, 0, eOut(u / 0.35)), 0);
    para(90, y, 900, 340, 0.05); g.fillStyle = PANEL + 'F2'; g.fill(); para(90, y, 18, 340, 0.05); g.fillStyle = T.c; g.fill();
    chip(side.t, 140, y + 30, 84, { label: `${T.name} ${side.verb || 'GET'}` });
    (side.gets || []).slice(0, 3).forEach((item, i) => { const v = u - 0.3 - i * 0.15; if (v <= 0) return; g.save(); g.globalAlpha = clamp(v / 0.15);
      text('+', 150, y + 185 + i * 70, 62, { color: VOLT, align: 'left' }); text(item, 200, y + 185 + i * 70, 62, { color: WHITE, align: 'left', maxW: 760 }); g.restore(); });
    g.restore();
  });
  if (c.note) stamp(c.note, W / 2, 1270, 66, RED, t - P.note, -0.04, '#fff');
}

// ---------- leaders / rankings ----------
function drawLeaders(s, t) {
  const P = s.P, c = s.card; const rows = (c.rows || []).slice(0, 5); const mx = Math.max(...rows.map(r => +r.v || 0));
  g.save(); g.globalAlpha = clamp((t - P.rows + 0.2) / 0.2); text(c.title, W / 2, 350, 96, { color: WHITE, maxW: 960 }); if (c.unit) text(c.unit, W / 2, 415, 50, { color: GREY }); g.restore();
  rows.forEach((r, i) => {
    const u = t - P.rows - 0.15 - i * 0.14; if (u <= 0) return; const y = 460 + i * 160, T = team(r.team), hi = i === (c.hi ?? 0);
    g.save(); g.translate(lerp(W, 0, eOut(u / 0.3)), 0);
    para(80, y, 920, 136, 0.06); g.fillStyle = hi ? VOLT + '22' : PANEL + 'E6'; g.fill();
    text(String(i + 1), 135, y + 100, 90, { color: hi ? VOLT : GREY });
    text(r.name, 200, y + 68, 64, { align: 'left', color: WHITE, maxW: 560 }); chip(r.team, 200, y + 82, 40, { label: r.team });
    const bw = 520 * (+r.v || 0) / mx * eOut((u - 0.2) / 0.6); g.fillStyle = T.c; g.fillRect(300, y + 92, Math.max(0, bw), 22);
    text(String(r.label ?? r.v), 970, y + 100, 92, { align: 'right', color: hi ? VOLT : WHITE });
    g.restore();
  });
  if (c.note) stamp(c.note, W / 2, 1320, 66, RED, t - P.note, -0.04, '#fff');
}

// ---------- 3D scene segments (spec: card.scene) ----------
// beats: [{line: i, mode: 'score'|'blocks', value: 40, label: 'POINTS'}]  -> 3D montage + one big counter per beat
function beatsOf(s) { const sc = s.card.scene; const B = (sc.beats || [{ line: 0, mode: sc.mode || 'score', value: sc.value, label: sc.label }]).map(b => ({ ...b, at: (s.lines[b.line] || s.lines[0] || { t: 0.1 }).t - 0.15 })); return B; }
function lowerFade(top = 0.55, bot = 0.8) {
  const gr = g.createLinearGradient(0, 0, 0, 560); gr.addColorStop(0, `rgba(0,0,0,${top})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 560);
  const gb = g.createLinearGradient(0, H - 820, 0, H); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, `rgba(0,0,0,${bot})`); g.fillStyle = gb; g.fillRect(0, H - 820, W, 820);
}
function counter(value, label, u, y, T, color = VOLT) {
  if (u <= 0) return; const v = typeof value === 'number' ? Math.round(value * eOut(u / 1.4)) : value; const pop = 1 + 0.08 * Math.exp(-((u * 6) % 1) * 3) * (u < 1.4 ? 1 : 0);
  g.save(); g.globalAlpha = clamp(u / 0.12); g.translate(W / 2, y); g.scale(pop, pop);
  const s2 = text(String(v), 0, 0, 330, { color, block: T.c, maxW: 900 }); g.restore();
  g.save(); g.globalAlpha = clamp((u - 0.1) / 0.2); g.font = F(84); const w = g.measureText(label).width + 70; para(W / 2 - w / 2, y + 30, w, 104, 0.15); g.fillStyle = '#000'; g.fill(); text(label, W / 2, y + 112, 84, { color: WHITE }); g.restore();
}
function drawStat3D(s, t) {
  const P = s.P, c = s.card, T = team(c.team), sc = c.scene; const B = beatsOf(s);
  let bi = 0; B.forEach((b, i) => { if (t >= b.at) bi = i; }); const b = B[bi]; const lt = bi === 0 ? t : Math.max(0, t - b.at);
  g.drawImage(ARENA.renderScoring({ ...sc, team: c.team, mode: b.mode, player: c.last }, lt + (bi === 0 ? 0.25 : 0), FNO), 0, 0); lowerFade();
  const n = t - P.name; if (n > 0) { g.save(); g.globalAlpha = clamp(n / 0.2); g.translate(lerp(-120, 0, eOut(n / 0.3)), 0);
    text(c.first || '', W / 2, 335, 72, { color: WHITE, maxW: 900 }); text(c.last, W / 2, 470, 150, { color: VOLT, block: T.c, maxW: 960 }); g.restore();
    g.save(); g.globalAlpha = clamp((n - 0.2) / 0.2); chip(c.team, W / 2, 505, 62, { align: 'center', label: c.team_label || T.name }); g.restore(); }
  const cu = t - Math.max(P.name + 0.3, b.at + 0.2), bd = t - P.badge;
  if (b.value !== undefined && bd < 0) { g.save(); g.globalAlpha = clamp(-bd / 0.2); counter(b.value, b.label || '', cu, 1420, T, b.mode === 'blocks' ? WHITE : VOLT); g.restore(); }
  if (c.badge) stamp(c.badge, W / 2, 1380, 76, RED, bd, -0.05, '#fff');
}
function drawHook3D(s, t) {
  const P = s.P, c = s.card, sc = c.scene; const T = team(sc.team || c.team || 'SAS');
  const fz = (sc.freeze ?? 1.05) + Math.min(t, 1.2) * 0.06 + Math.max(0, t - 1.2) * 0.32; // slow-mo into the frozen swat, then let it play out
  g.drawImage(ARENA.renderScoring({ ...sc, freeze_rep: sc.freeze_rep ?? 0 }, t, FNO, fz), 0, 0); lowerFade(0.6, 0.85);
  const u = t - P.big; if (u > 0) { const k = eOut(u / 0.22), sc2 = lerp(2.6, 1, k);
    if (u < 0.2) { g.save(); g.globalAlpha = (0.2 - u) * 3; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.restore(); }
    const by = c.big_y || 520; // big_y: move the headline down so a cover frame stays inside the 3:4 grid crop
    g.save(); g.translate(W / 2, by); g.scale(sc2, sc2); text(c.big, 0, 0, 340, { color: VOLT, block: '#000', maxW: 980 }); g.restore();
    const kt = u - 0.25; if (kt > 0 && c.kicker) { g.save(); g.globalAlpha = clamp(kt / 0.15); g.translate(lerp(-W, 0, eOut(kt / 0.3)), 0); g.font = F(92); const w = g.measureText(c.kicker).width + 80; para(W / 2 - w / 2, by + 40, w, 116); g.fillStyle = '#000'; g.fill(); text(c.kicker, W / 2, by + 132, 92, { color: WHITE }); g.restore(); } }
  if (c.punch) stamp(c.punch, W / 2, 1330, 96, RED, t - P.punch, -0.05, '#fff');
}
function drawNumber3D(s, t) {
  const P = s.P, c = s.card; g.drawImage(ARENA.renderLive({ ...c.scene, team: c.scene.team || c.team }, t, FNO), 0, 0); lowerFade(0.7, 0.8);
  const u = t - P.number; if (c.top) { g.save(); g.globalAlpha = clamp(t / 0.2); text(c.top, W / 2, 330, 76, { color: WHITE, maxW: 920 }); g.restore(); }
  if (u > 0) { g.save(); const k = eBack(u / 0.3); g.translate(W / 2, 640); g.scale(lerp(2.2, 1, k), lerp(2.2, 1, k)); g.globalAlpha = clamp(u / 0.1); text(String(c.value), 0, 0, 330, { color: c.color === 'red' ? RED : VOLT, block: c.team ? team(c.team).c : '#000', maxW: 900 }); g.restore();
    g.save(); g.globalAlpha = clamp((u - 0.1) / 0.2); text(c.label || '', W / 2, 745, 84, { color: WHITE, maxW: 920 }); g.restore(); }
  if (c.sub) stamp(c.sub, W / 2, 1330, 64, RED, t - P.sub, -0.05, '#fff');
}
function drawScore3D(s, t) {
  const P = s.P, c = s.card; g.drawImage(ARENA.renderLive({ ...c.scene, team: c.scene.team || s.team }, t, FNO), 0, 0); lowerFade(0.7, 0.8);
  if (c.title) { g.save(); g.globalAlpha = clamp(t / 0.2); text(c.title, W / 2, 330, 96, { color: WHITE, maxW: 920, block: '#000' }); g.restore(); }
  finalStrip(c.final, 390, t - P.score, { label: c.label });
  if (c.note) stamp(c.note, W / 2, 1330, 72, VOLT, t - P.note, -0.05, INK);
}

const DRAW = { hook: drawHook, lead: drawLead, stat: drawStat, quarter: drawQuarter, score: drawScore, number: drawNumber, cta: drawCta, play: drawPlay, jersey: drawJersey, trade: drawTrade, leaders: drawLeaders };

// ---------- countdown rank reveal: giant "#N" over a dark scrim for the first ~0.8 s of a ranked segment ----------
function rankIntro(s, t) {
  if (!s.rank || s.same_story || t > 0.85) return; const fade = clamp((0.85 - t) / 0.2), u = t - 0.12; if (u <= 0) return;
  g.save(); g.globalAlpha = 0.78 * fade; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore();
  const k = eBack(clamp(u / 0.28)), sc = lerp(2.2, 1, k); g.save(); g.globalAlpha = clamp(u / 0.08) * fade; g.translate(W / 2, 980); g.scale(sc, sc);
  text('#' + s.rank, 0, 0, 520, { color: VOLT, block: '#000', maxW: 980 }); g.restore();
  if (s.rank_label) { g.save(); g.globalAlpha = clamp((u - 0.15) / 0.12) * fade; text(s.rank_label, W / 2, 1130, 84, { color: WHITE, maxW: 940 }); g.restore(); }
}

// ---------- frame ----------
function wipe(t) { // volt slab sweeping off screen at the start of each segment
  if (t > 0.3) return; const k = eIO(t / 0.3); const x = lerp(-200, W + 1400, k);
  g.save(); g.fillStyle = VOLT; g.beginPath(); g.moveTo(x - 1400, 0); g.lineTo(x, 0); g.lineTo(x - 700, H); g.lineTo(x - 2100, H); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 60, 0); g.lineTo(x - 640, H); g.lineTo(x - 700, H); g.fill(); g.restore();
}
function frame(si, t, fno) {
  const s = SEGS[si], T = s.start + t; FNO = fno;
  g.setTransform(1, 0, 0, 1, 0, 0); background(s, t, T);
  const sh = shakeOf(s, t); const bx = (HR(fno, 1) - 0.5) * sh, by = (HR(fno, 2) - 0.5) * sh; const br = 1 + 0.008 * Math.sin(T * 2.1);
  g.save(); g.translate(W / 2 + bx, H / 2 + by); g.scale(br, br); g.translate(-W / 2, -H / 2);
  (s.card?.scene ? ({ hook: drawHook3D, stat: drawStat3D, number: drawNumber3D, score: drawScore3D })[s.type] || DRAW[s.type] : DRAW[s.type])?.(s, t); g.restore();
  topBar(s, t); captions(s, t); rankIntro(s, t);
  if (si > 0) wipe(t);
  // progress bar
  g.fillStyle = '#ffffff22'; g.fillRect(0, H - 8, W, 8); g.fillStyle = VOLT; g.fillRect(0, H - 8, W * (T / TOTAL), 8);
  g.save(); g.globalAlpha = 0.035; g.globalCompositeOperation = 'overlay'; g.drawImage(grain[fno % 4], 0, 0, W, H); g.restore();
  return cv.toDataURL('image/jpeg', 0.9);
}

window.SCENES = SEGS.map(s => ({ name: s.type, dur: s.dur, start: s.start }));
window.CUES = cues;
window.renderFrame = (si, t, fno) => frame(si, t, fno);
window.READY = true;
