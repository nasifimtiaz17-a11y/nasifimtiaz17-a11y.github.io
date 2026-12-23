/* Night window intro — the city sleeps, one window is lit.
   Scroll-scrubbed (and on a tap it plays itself): the painted building → through the open window →
   the room comes alive (lamp dust, tea steam, screen flicker, curtains and plants, the little picture
   on the wall, sparks from the keys) → his skills drift out of the monitor and circle him with lamp
   light and three crafts drawn in light → they join into a constellation and fly out past us →
   "telling stories since 2011" hands over to the hero.
   Touch / click works only inside this intro: tap outside the window = play, tap in the room = small surprises.
   Everything is drawn on one canvas inside a sticky stage; assets live in /intro. */
(() => {
const root = document.getElementById('night');
if (!root) return;
const stage = root.querySelector('.n-stage');
const cv = root.querySelector('canvas');
const ctx = cv.getContext('2d');
const hint = root.querySelector('.n-hint');
const hintText = hint && hint.querySelector('span');
const skip = root.querySelector('.n-skip');
const nav = document.getElementById('nav');
const hv = document.getElementById('hv');
const mq = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)').matches;
let RM = mq.matches;
const IVORY = '#F2EFE9', RED = '#E2431D';
const SKILLS = ['Brand Communication', 'Creative Strategy', 'Songwriting', 'Visual Storytelling', 'Creative Direction', 'Documentary Photography',
  'Copy Direction', 'Content Ideation', 'Brand Strategy', 'AI-Assisted Visualization', 'Social Content Development'];

// scroll timeline (0..1 through the sticky section)
const TL = { zoom0: 0.05, zoom1: 0.47, settle1: 0.56, ember0: 0.45, ember1: 0.60, skills0: 0.44, skills1: 0.74,
             glyphs: [[0.50, 0.58], [0.53, 0.61], [0.56, 0.64]], const0: 0.755, const1: 0.82, fly0: 0.82, fly1: 0.90, end0: 0.84, end1: 0.96 };
// pacing when it plays itself: [timeline point, seconds to get there from the previous point]
const AUTO = [[TL.zoom0, 0.6], [TL.zoom1, 5.2], [TL.settle1, 1.5], [TL.skills1, 4.8], [TL.const1, 1.7], [TL.fly1, 1.5], [1.0, 1.6]];

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeSine = t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function b64u8(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function grid(g) { return { w: g.w, h: g.h, d: b64u8(g.d) }; }
function glow(rgb, size = 64, hard = 0) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = size / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(hard ? 0.18 : 0.08, `rgba(${rgb},${hard ? 0.9 : 0.75})`);
  gr.addColorStop(0.35, `rgba(${rgb},0.28)`); gr.addColorStop(0.7, `rgba(${rgb},0.06)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
}
const inRect = (x, y, r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
let G = {}, SC = null;

// ---------- skill chips, in the site's own chip style ----------
let chips = [];
function makeChips() {
  const S = 2, fs = 13 * S, padX = 15 * S, h = 30 * S, m = document.createElement('canvas').getContext('2d');
  const font = `500 ${fs}px "IBM Plex Mono", ui-monospace, monospace`;
  m.font = font;
  const r = rng(31), n = mobileTier ? 8 : SKILLS.length;
  chips = [];
  for (let i = 0; i < n; i++) {
    const text = SKILLS[i], tw = m.measureText(text).width, w = Math.ceil(tw + padX * 2 + 12 * S), pad = 12 * S;
    const c = document.createElement('canvas'); c.width = w + pad * 2; c.height = h + pad * 2;
    const g = c.getContext('2d'), x = pad, y = pad, rr = h / 2;
    const path = () => { g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.closePath(); };
    g.shadowColor = 'rgba(255,186,110,0.55)'; g.shadowBlur = 12 * S; path(); g.fillStyle = 'rgba(16,13,10,0.8)'; g.fill();
    g.shadowBlur = 0; path(); g.strokeStyle = 'rgba(255,228,196,0.55)'; g.lineWidth = 1.2 * S; g.stroke();
    g.fillStyle = RED; g.beginPath(); g.arc(x + padX + 3 * S, y + h / 2, 3.2 * S, 0, Math.PI * 2); g.fill();
    g.fillStyle = IVORY; g.font = font; g.textBaseline = 'middle'; g.fillText(text, x + padX + 12 * S, y + h / 2 + 1 * S);
    chips.push({ c, w: c.width / S, h: c.height / S, th0: i * 2.399 + 0.4, rr: 0.8 + r() * 0.4, oy: -150 + ((i * 3) % 4) * 95 + r() * 40,
      dir: i % 3 === 1 ? -1 : 1, bh: r(), e0: 0 });
  }
  // the skills don't wait for scrolling: once the room fills the screen they come out on their own,
  // one after another, all within ~2.7 s (scrolling on past them brings any stragglers out at once)
  chips.forEach((c, i) => c.t0 = SKILL_SPAN * (n > 1 ? i / (n - 1) : 0));
}

// ---------- three crafts drawn in light: camera frame, song, conversation ----------
function arcPts(cx, cy, rx, ry, a0, a1, n, rot = 0) {
  const out = [], cr = Math.cos(rot), sr = Math.sin(rot);
  for (let k = 0; k <= n; k++) { const a = mix(a0, a1, k / n), x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * cr - y * sr, cy + x * sr + y * cr]); }
  return out;
}
function rrect(x0, y0, x1, y1, r) {
  const pts = [];
  pts.push(...arcPts(x1 - r, y0 + r, r, r, -Math.PI / 2, 0, 6)); pts.push(...arcPts(x1 - r, y1 - r, r, r, 0, Math.PI / 2, 6));
  pts.push(...arcPts(x0 + r, y1 - r, r, r, Math.PI / 2, Math.PI, 6)); pts.push(...arcPts(x0 + r, y0 + r, r, r, Math.PI, Math.PI * 1.5, 6));
  pts.push(pts[0]); return pts;
}
const GLYPHS = [
  [arcPts(0, 0, 0.36, 0.36, -Math.PI / 2, Math.PI * 1.5, 40),
   [[-0.9, -0.42], [-0.9, -0.72], [-0.6, -0.72]], [[0.6, -0.72], [0.9, -0.72], [0.9, -0.42]],
   [[0.9, 0.42], [0.9, 0.72], [0.6, 0.72]], [[-0.6, 0.72], [-0.9, 0.72], [-0.9, 0.42]],
   arcPts(0, 0, 0.07, 0.07, 0, Math.PI * 2, 12)],
  [arcPts(-0.42, 0.56, 0.21, 0.14, 0, Math.PI * 2, 22, -0.45), [[-0.23, 0.48], [-0.23, -0.58]],
   arcPts(0.48, 0.36, 0.21, 0.14, 0, Math.PI * 2, 22, -0.45), [[0.67, 0.28], [0.67, -0.76]],
   [[-0.23, -0.58], [0.67, -0.76]], [[-0.23, -0.43], [0.67, -0.61]]],
  [rrect(-0.92, -0.66, 0.92, 0.42, 0.26).concat([[-0.4, 0.42], [-0.62, 0.84], [-0.18, 0.42]]),
   arcPts(-0.42, -0.12, 0.07, 0.07, 0, Math.PI * 2, 12), arcPts(0, -0.12, 0.07, 0.07, 0, Math.PI * 2, 12),
   arcPts(0.42, -0.12, 0.07, 0.07, 0, Math.PI * 2, 12)]
];
const GLEN = GLYPHS.map(strokes => strokes.reduce((acc, s) => { for (let k = 1; k < s.length; k++) acc += Math.hypot(s[k][0] - s[k - 1][0], s[k][1] - s[k - 1][1]); return acc; }, 0));
function drawGlyph(gi, x, y, size, rot, frac, alpha) {
  if (alpha <= 0.003 || frac <= 0) return;
  const strokes = GLYPHS[gi];
  let budget = frac * GLEN[gi], tipX = x, tipY = y;
  const s = size / 2, c = Math.cos(rot), sn = Math.sin(rot);
  ctx.beginPath();
  for (let k = 0; k < strokes.length && budget > 0; k++) {
    const st = strokes[k];
    for (let j = 0; j < st.length; j++) {
      let px = st[j][0], py = st[j][1];
      if (j > 0) {
        const seg = Math.hypot(px - st[j - 1][0], py - st[j - 1][1]);
        if (seg > budget) { const f = budget / seg; px = mix(st[j - 1][0], px, f); py = mix(st[j - 1][1], py, f); budget = 0; }
        else budget -= seg;
      }
      const X = x + (px * c - py * sn) * s, Y = y + (px * sn + py * c) * s;
      if (j === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
      tipX = X; tipY = Y;
      if (budget <= 0) break;
    }
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.22; ctx.strokeStyle = 'rgb(255,196,120)'; ctx.lineWidth = Math.max(4, size * 0.07); ctx.stroke();
  ctx.globalAlpha = alpha; ctx.strokeStyle = 'rgb(255,234,200)'; ctx.lineWidth = Math.max(1.5, size * 0.02); ctx.stroke();
  if (frac < 1) sprite(G.ember, tipX, tipY, size * 0.22, alpha);
}

// ---------- ambient particles ----------
let motes = null, steam = null, flies = null, embers = null, sparks = null;
function makeAmbient(mobile) {
  const r = rng(77);
  motes = []; for (let i = 0; i < (mobile ? 70 : 140); i++) motes.push({ a: Math.pow(r(), 0.8), b: r() * 2 - 1, ph: r() * 6.28, f: 0.4 + r() * 0.9, s: 0.6 + r() * 1.2 });
  steam = []; for (let i = 0; i < 26; i++) steam.push({ ph: r(), sp: 0.13 + r() * 0.1, sw: r() * 6.28, x: (r() - 0.5) * 30 });
  flies = []; for (let i = 0; i < 11; i++) { const side = r() < 0.65; flies.push({ x: side ? 1430 + r() * 230 : 30 + r() * 300, y: side ? 640 + r() * 280 : 830 + r() * 100, ph: r() * 6.28, f: 0.3 + r() * 0.5, b: r() * 6.28 }); }
  embers = [];
  for (let i = 0; i < (mobile ? 75 : 120); i++) {
    const band = r() < 0.36 ? 0 : r() < 0.74 ? 1 : 2;
    embers.push({ a: Math.pow(r(), 0.9), b: r() * 2 - 1, j: r() * 0.62, ph: r() * 6.28, f: 0.5 + r() * 0.8,
      th: r() * 6.28, rr: band === 0 ? 0.55 + r() * 0.15 : band === 1 ? 0.8 + r() * 0.2 : 1.1 + r() * 0.22,
      dir: band === 1 ? -1 : 1, oy: (band === 0 ? 80 : band === 1 ? 230 : -20) + (r() - 0.5) * 36, s: 0.7 + r() * 0.8 });
  }
  // sparks lifting off the keys while he types, drifting into the screen
  sparks = []; for (let i = 0; i < (mobile ? 22 : 36); i++) sparks.push({ x: r(), ty: r(), ph: r(), sp: 0.55 + r() * 0.5, s: 0.6 + r() * 0.8 });
}

// tap surprises (screen space)
let bursts = [], ripples = [], lampBoost = 0, rustle = { pothos: 0, potted: 0 };

// ---------- layout & cameras ----------
let W = 0, H = 0, dpr = 1, portrait = false, cam = null, mobileTier = null, tag = null, needDraw = true, forceDpr = 0;
function sceneCams() {
  const E = SC.ext, I = SC.int, [wx0, wy0, wx1, wy1] = E.win;
  const ww = wx1 - wx0, wh = wy1 - wy0, wcx = (wx0 + wx1) / 2, wcy = (wy0 + wy1) / 2;
  const s0 = Math.max(W / E.w, H / E.h), hx = W / (2 * s0), hy = H / (2 * s0);
  const c0 = [clamp(portrait ? wcx : E.w / 2, hx, E.w - hx), clamp(E.h / 2, hy, E.h - hy)];
  // end of the zoom: the screen sits inside the opening with a margin, so the frame has passed the edges
  const m = 0.045, s1 = Math.max(W / (ww * (1 - 2 * m)), H / (wh * (1 - 2 * m)));
  const kf = Math.max(ww / I.w, wh / I.h);              // room scale that just fills the opening
  const ifx = portrait ? 0.53 : 0.5;
  const kI = Math.max(W / I.w, H / I.h);                 // room scale that covers the screen
  const Kend = kI / (kf * s1);                           // so the zoom lands exactly on the room framing
  const vx = W / (2 * s1), vy = H / (2 * s1);
  const fx = clamp(wcx + (ifx - 0.5) * I.w * kf * Kend, wx0 + ww * m + vx, wx1 - ww * m - vx);
  const fy = clamp(wcy, wy0 + wh * m + vy, wy1 - wh * m - vy);
  const inX = clamp(W / 2 - ifx * I.w * kI, W - I.w * kI, 0), inY = clamp(H / 2 - 0.5 * I.h * kI, H - I.h * kI, 0);
  cam = { s0, c0, s1, c1: [fx, fy], kf, Kend, ifx, wc: [wcx, wcy], ww, wh, inside: { x: inX, y: inY, k: kI } };
}
function extCam(e) {
  const s = Math.exp(mix(Math.log(cam.s0), Math.log(cam.s1), e));
  const w = (1 / cam.s0 - 1 / s) / (1 / cam.s0 - 1 / cam.s1);
  return { k: s, x: W / 2 - mix(cam.c0[0], cam.c1[0], w) * s, y: H / 2 - mix(cam.c0[1], cam.c1[1], w) * s, w };
}
function intInWindow(em) {
  // the room behind the opening grows slower than the facade (depth), always covering what is visible of it
  const I = SC.int, s = em.k, [wx0, wy0, wx1, wy1] = SC.ext.win;
  const ax = mix(cam.wc[0], cam.c1[0], em.w), ay = mix(cam.wc[1], cam.c1[1], em.w);
  const vx0 = Math.max(wx0, -em.x / s), vy0 = Math.max(wy0, -em.y / s), vx1 = Math.min(wx1, (W - em.x) / s), vy1 = Math.min(wy1, (H - em.y) / s);
  const need = Math.max((ax - vx0) / (cam.ifx * I.w), (vx1 - ax) / ((1 - cam.ifx) * I.w), (ay - vy0) / (0.5 * I.h), (vy1 - ay) / (0.5 * I.h));
  const fk = Math.max(need * (1 + 0.04 * (1 - em.w)), cam.kf * cam.Kend);
  return { k: fk * s, x: em.x + (ax - cam.ifx * I.w * fk) * s, y: em.y + (ay - 0.5 * I.h * fk) * s };
}
function intCam(p) {
  const locked = intInWindow(extCam(1)), ins = cam.inside, I = SC.int;
  const t = easeSine(clamp((p - TL.zoom1) / (TL.settle1 - TL.zoom1)));
  let k = Math.exp(mix(Math.log(locked.k), Math.log(ins.k), t));
  let cx = mix(locked.x + locked.k * I.w / 2, ins.x + ins.k * I.w / 2, t), cy = mix(locked.y + locked.k * I.h / 2, ins.y + ins.k * I.h / 2, t);
  const push = 1 + (portrait ? 0.03 : 0.06) * easeSine(clamp((p - TL.settle1) / (TL.end0 - TL.settle1)));
  k *= push; cx = W / 2 + (cx - W / 2) * push; cy = H / 2 + (cy - H / 2) * push;
  return { k, x: cx - k * I.w / 2, y: cy - k * I.h / 2 };
}
function layout() {
  W = stage.clientWidth; H = stage.clientHeight;
  dpr = forceDpr || Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  portrait = W / H < 0.95;
  const mob = W < 760 || portrait;
  if (mob !== mobileTier) { mobileTier = mob; makeAmbient(mob); makeChips(); }
  sceneCams();
  const size = Math.min(H * 0.075, W * 0.075, 64);
  ctx.font = `italic 400 ${size}px "Instrument Serif"`;
  const tw = ctx.measureText('telling stories since 2011').width, fit = Math.min(1, (W * 0.84) / (tw + size * 0.7));
  tag = { size: size * fit, w: tw * fit, y: H - Math.max(44, H * 0.11) };
  needDraw = true;
}

// ---------- images ----------
const EXT = new Image(), INT = new Image();
let ES = 1, IS = 1, EXTG = null, INTG = null;
// the room on film: a seamless loop of him at work takes the painting's place as soon as it can play
// (same framing as the painting, so every light, particle and label stays where it belongs)
const VID = document.createElement('video'), ROOM_FILM = 'intro/room.mp4?v=2';
let VS = 1, film = false;
function setupFilm() {
  const save = navigator.connection && navigator.connection.saveData;
  if (RM || save) return;
  VID.muted = true; VID.defaultMuted = true; VID.loop = true; VID.playsInline = true; VID.preload = 'auto';
  VID.setAttribute('muted', ''); VID.setAttribute('playsinline', ''); VID.setAttribute('webkit-playsinline', '');
  VID.addEventListener('loadeddata', () => { VS = Math.min(VID.videoWidth / SC.int.w, VID.videoHeight / SC.int.h); film = true; syncFilm(); }, { once: true });
  VID.addEventListener('error', () => { film = false; });
  fetch(ROOM_FILM).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => { VID.src = URL.createObjectURL(b); VID.load(); }).catch(() => {});
}
function syncFilm() {                                    // plays only while the intro is on screen
  if (!film) return;
  if (visible && !RM) { if (VID.paused) { const pr = VID.play(); if (pr) pr.catch(() => { film = false; }); } }
  else if (!VID.paused) VID.pause();
}
const roomSrc = () => film && !RM && VID.readyState >= 2 ? [VID, VS] : [INT, IS];
function drawImg(im, sc, sw, sh, m) {
  const x0 = clamp(-m.x / m.k, 0, sw), y0 = clamp(-m.y / m.k, 0, sh), x1 = clamp((W - m.x) / m.k, 0, sw), y1 = clamp((H - m.y) / m.k, 0, sh);
  if (x1 <= x0 || y1 <= y0) return;
  ctx.drawImage(im, x0 * sc, y0 * sc, (x1 - x0) * sc, (y1 - y0) * sc, m.x + x0 * m.k, m.y + y0 * m.k, (x1 - x0) * m.k, (y1 - y0) * m.k);
}
function drawSway(im, sc, g, m, t, amp, lw, lh, boost) {
  // a breeze: small tiles of the painting nudged by a smooth wind field (leaves, bushes, curtains, plants)
  const T = SC.tile;
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const wgt = g.d[j * g.w + i] / 255; if (wgt < 0.03) continue;
    const sx = i * T, sy = j * T, X = m.x + sx * m.k, Y = m.y + sy * m.k, S = T * m.k;
    if (X > W || Y > H || X + S < 0 || Y + S < 0) continue;
    const bst = boost ? boost(sx + T / 2, sy + T / 2) : 1; if (bst <= 0) continue;
    const gust = (0.65 + 0.35 * Math.sin(t * 0.21 + sx * 0.001)) * bst;
    const dx = wgt * amp * gust * (Math.sin(t * 0.9 + sx * 0.004 + sy * 0.003) * 0.75 + Math.sin(t * 1.9 + sx * 0.013 + sy * 0.007) * 0.25);
    const dy = wgt * amp * gust * 0.35 * Math.sin(t * 1.15 + sx * 0.006 + 1.3);
    const sw = Math.min(T, lw - sx), shh = Math.min(T, lh - sy);
    ctx.drawImage(im, sx * sc, sy * sc, sw * sc, shh * sc, X + dx * m.k - 0.5, Y + dy * m.k - 0.5, sw * m.k + 1, shh * m.k + 1);
  }
}
function sprite(c, x, y, size, a) { if (a <= 0.003) return; ctx.globalAlpha = a > 1 ? 1 : a; ctx.drawImage(c, x - size / 2, y - size / 2, size, size); }

function drawExterior(e, t, p) {
  const m = extCam(e), E = SC.ext;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawImg(EXT, ES, E.w, E.h, m);
  if (!RM) {
    drawSway(EXT, ES, EXTG, m, t, 3.2, E.w, E.h);
    // the open window's shutters breathe on their hinges (the dark recess shows behind as they swing)
    (E.shutters || []).forEach((s, i) => {
      const [x0, y0, x1, y1, hx] = s, w = x1 - x0, h = y1 - y0;
      const f = 1 - 0.11 * (0.5 + 0.5 * Math.sin(t * 0.75 + i * 2.1)) * (0.75 + 0.25 * Math.sin(t * 0.23 + i));
      const dw = w * f, dx = hx <= x0 + 1 ? x0 : x1 - dw;
      ctx.globalAlpha = 1; ctx.fillStyle = 'rgb(16,21,41)';
      ctx.fillRect(m.x + x0 * m.k, m.y + y0 * m.k, w * m.k, h * m.k);
      ctx.drawImage(EXT, x0 * ES, y0 * ES, w * ES, h * ES, m.x + dx * m.k, m.y + y0 * m.k, dw * m.k, h * m.k);
    });
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < E.stars.length; i++) {
    const s = E.stars[i], tw = RM ? 0.6 : 0.5 + 0.5 * Math.sin(t * (0.7 + (i % 5) * 0.23) + i * 1.7);
    sprite(G.star, m.x + s[0] * m.k, m.y + s[1] * m.k, (10 + s[2] * 0.25) * m.k, 0.18 + 0.42 * tw);
  }
  const mo = E.moon;
  sprite(G.moon, m.x + mo[0] * m.k, m.y + mo[1] * m.k, mo[2] * 7 * m.k, 0.16 + (RM ? 0 : 0.05 * Math.sin(t * 0.4)));
  if (!RM) for (const f of flies) {
    const fx = f.x + Math.sin(t * 0.31 * f.f + f.ph) * 26 + Math.sin(t * 0.73 + f.ph * 2) * 9, fy = f.y + Math.cos(t * 0.27 * f.f + f.ph) * 18;
    sprite(G.fly, m.x + fx * m.k, m.y + fy * m.k, 22 * m.k, 0.15 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.3 * f.f + f.b), 3));
  }
  const [wx0, wy0, wx1, wy1] = E.win, wcx = (wx0 + wx1) / 2, wcy = (wy0 + wy1) / 2;
  const fl = RM ? 1 : 1 + 0.04 * Math.sin(t * 2.3) + 0.03 * Math.sin(t * 5.1);
  sprite(G.bloom, m.x + wcx * m.k, m.y + wcy * m.k, (wx1 - wx0) * 3.6 * m.k, (0.22 + 0.18 * e) * fl);
  ctx.globalCompositeOperation = 'source-over';
  // the city goes to sleep: distant windows switch off one by one as you scroll
  for (let i = 0; i < E.lit.length; i++) {
    const L = E.lit[i], off = smooth(0.0, 0.08, (p / TL.zoom1) - (0.12 + i * 0.09));
    if (off <= 0) continue;
    ctx.globalAlpha = off * 0.92; ctx.fillStyle = `rgb(${L[4]},${L[5]},${L[6]})`;
    ctx.fillRect(m.x + (L[0] - 1) * m.k, m.y + (L[1] - 1) * m.k, (L[2] + 2) * m.k, (L[3] + 2) * m.k);
  }
  ctx.globalAlpha = 1;
  // the room, seen through the open window
  const im = intInWindow(m);
  ctx.save();
  ctx.beginPath(); ctx.rect(m.x + (wx0 + 0.6) * m.k, m.y + (wy0 + 0.6) * m.k, (wx1 - wx0 - 1.2) * m.k, (wy1 - wy0 - 1.2) * m.k); ctx.clip();
  drawInterior(im, t);
  ctx.restore();
  // the facade darkens around us as we move in
  const vg = 0.55 * smooth(0.25, 0.95, e);
  if (vg > 0.003) {
    const gr = ctx.createRadialGradient(W / 2, H / 2, Math.max(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.85);
    gr.addColorStop(0, 'rgba(10,10,9,0)'); gr.addColorStop(1, `rgba(10,10,9,${vg})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  return im;
}

function drawInterior(m, t) {
  const I = SC.int;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [src, sc] = roomSrc();
  drawImg(src, sc, I.w, I.h, m);
  if (RM) return;
  // the painting gets a breeze; the film already breathes, so there only a tapped plant rustles
  if (m.k > 0.25) {
    if (src === INT) drawSway(INT, IS, INTG, m, t, 5, I.w, I.h, (x, y) =>
      1 + (inRect(x, y, I.pothos) ? rustle.pothos * 4 : 0) + (inRect(x, y, I.potted) ? rustle.potted * 4 : 0));
    else if (rustle.pothos + rustle.potted > 0.02) drawSway(VID, VS, INTG, m, t, 5, I.w, I.h, (x, y) =>
      (inRect(x, y, I.pothos) ? rustle.pothos * 4 : 0) + (inRect(x, y, I.potted) ? rustle.potted * 4 : 0));
  }
  ctx.globalCompositeOperation = 'lighter';
  sprite(G.lamp, m.x + I.lamp[0] * m.k, m.y + (I.lamp[1] + 8) * m.k, (420 + lampBoost * 260) * m.k, 0.16 + 0.04 * Math.sin(t * 0.8) + lampBoost * 0.45);
  const fl = 0.5 + 0.25 * Math.sin(t * 3.1) + 0.15 * Math.sin(t * 7.3 + 1) + 0.1 * Math.sin(t * 13.7);
  sprite(G.screen, m.x + I.screen[0] * m.k, m.y + I.screen[1] * m.k, 300 * m.k, 0.08 + 0.10 * fl);
  // the little night picture on the wall: its moon glows, its windows blink
  if (I.frame && m.k > 0.2) {
    const fm = I.frame.moon;
    sprite(G.moon, m.x + fm[0] * m.k, m.y + fm[1] * m.k, fm[2] * 5 * m.k, 0.24 + 0.12 * Math.sin(t * 0.7));
    I.frame.wins.forEach((wv, i) => {
      const on = 0.5 + 0.5 * Math.sin(t * (0.5 + i * 0.13) + i * 1.9);
      sprite(G.mote, m.x + (wv[0] + wv[2] / 2) * m.k, m.y + (wv[1] + wv[3] / 2) * m.k, Math.max(wv[2], wv[3]) * 2.4 * m.k, 0.45 * on * on);
    });
  }
  if (m.k > 0.12) for (const d of motes) {
    const a = d.a, xl = mix(I.shade[0], I.coneB[0], a), xr = mix(I.shade[1], I.coneB[1], a);
    const x = mix(xl, xr, 0.5 + 0.5 * d.b) + Math.sin(t * 0.21 * d.f + d.ph) * 22;
    const y = mix(I.shade[2] + 8, I.coneB[2], a) + Math.cos(t * 0.17 * d.f + d.ph) * 16 - ((t * 6 * d.f) % 60);
    const tw = 0.5 + 0.5 * Math.sin(t * 1.3 * d.f + d.ph);
    sprite(G.mote, m.x + x * m.k, m.y + y * m.k, 9 * d.s * m.k, (0.25 + 0.55 * tw) * (1 - a * 0.65) * (1 - d.b * d.b * 0.7) * (1 + lampBoost));
  }
  // sparks from the keys, in typing bursts, drifting into the screen
  if (m.k > 0.25 && I.keys) {
    const typing = clamp(0.35 + Math.sin(t * 0.9) * 0.55 + Math.sin(t * 2.3) * 0.3);
    for (const s of sparks) {
      const life = (t * s.sp * 0.8 + s.ph) % 1;
      const x0 = mix(I.keys[0], I.keys[1], s.x), y0 = I.keys[2], x1 = I.monitorEdge[0] + 20, y1 = mix(I.monitorEdge[1] + 60, I.monitorEdge[2] - 80, s.ty);
      const cx = mix(x0, x1, 0.3) - 60, cy = Math.min(y0, y1) - 60, u = easeSine(life), v = 1 - u;
      const x = v * v * x0 + 2 * v * u * cx + u * u * x1, y = v * v * y0 + 2 * v * u * cy + u * u * y1;
      sprite(G.ember, m.x + x * m.k, m.y + y * m.k, 12 * s.s * m.k, typing * Math.sin(Math.PI * life) * 0.85);
    }
  }
  ctx.globalCompositeOperation = 'screen';
  for (const s of steam) {
    const life = (t * s.sp + s.ph) % 1;
    const y = I.mug[1] - 6 - life * 230, x = I.mug[0] + s.x * (0.3 + life) + Math.sin(life * 7 + s.sw + t * 0.6) * 16 * life;
    sprite(G.steam, m.x + x * m.k, m.y + y * m.k, (18 + life * 60) * m.k, 0.16 * Math.sin(Math.PI * life) * (1 - life * 0.4));
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// ---------- the orbit: lamp light, skills from the screen, three crafts; then a constellation that flies out ----------
let orbitT = 0, skillT = 0;
const SKILL_SPAN = 2.0, SKILL_GROW = 0.7;
function drawOrbit(m, t, p) {
  const I = SC.int;
  const v = clamp((p - TL.ember0) / (TL.ember1 - TL.ember0));
  const cst = smooth(TL.const0, TL.const1, p), fly = smooth(TL.fly0, TL.fly1, p);
  if ((v <= 0 && p < TL.skills0) || fly >= 1) return;
  const orbS = portrait ? 0.5 : 1.0, ORB = 360 * orbS, oc = [I.head[0] - 20, I.head[1] + 150];
  const pf = Math.min(p, TL.const0);                     // the circling holds still for the constellation
  const cx0 = W / 2, cy0 = H * 0.46, spread = 1 + fly * fly * 2.8;
  const out = (x, y) => [cx0 + (x - cx0) * spread, cy0 + (y - cy0) * spread];
  const fade = Math.pow(1 - fly, 1.4), grow = 1 + fly * fly * 2.2;
  const nodes = [];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  if (!RM) embers.forEach((e, i) => {
    const born = smooth(e.j, e.j + 0.08, v); if (born <= 0) return;
    const k = easeIO(clamp((v - e.j) / 0.34));
    const xl = mix(I.shade[0], I.coneB[0], e.a), xr = mix(I.shade[1], I.coneB[1], e.a);
    const bx = mix(xl, xr, 0.5 + 0.5 * e.b) + Math.sin(t * 0.3 * e.f + e.ph) * 14, by = mix(I.shade[2] + 8, I.coneB[2], e.a) + Math.cos(t * 0.25 * e.f + e.ph) * 10;
    const th = e.th + clamp((pf - TL.ember0) / (TL.ember1 - TL.ember0)) * 2.2 * e.dir + orbitT * 0.17 * e.dir, R = e.rr * ORB, sth = Math.sin(th);
    const qx = oc[0] + Math.cos(th) * R, qy = oc[1] + e.oy * orbS + sth * R * 0.2 + Math.sin(th * 3 + e.ph + orbitT * 0.5) * 6;
    const depth = 0.5 + 0.5 * sth;
    const [x, y] = out(m.x + mix(bx, qx, k) * m.k, m.y + mix(by, qy, k) * m.k);
    const a = born * mix(0.6, 0.06 + 0.8 * depth * depth, k) * fade * (0.75 + 0.25 * Math.sin(t * 2.1 * e.f + e.ph)) * (1 + cst * 0.6);
    sprite(G.ember, x, y, (14 + 14 * depth * k) * e.s * m.k * grow, a);
  });
  // his face stays clear: whatever crosses it slips behind his head
  const fcx = m.x + I.faceZone[0] * m.k, fcy = m.y + I.faceZone[1] * m.k, frx = I.faceZone[2] * m.k, fry = I.faceZone[3] * m.k;
  const faceVis = (x, y, hw, hh) => {
    const dx = Math.max(0, Math.abs(x - fcx) - hw) / frx, dy = Math.max(0, Math.abs(y - fcy) - hh) / fry;
    return mix(0.04, 1, smooth(0.6, 1.0, Math.hypot(dx, dy)));
  };
  const items = [];
  // three crafts drawn by a spark, circling on the wide ring
  for (let gi = 0; gi < 3; gi++) {
    const [a0, a1] = TL.glyphs[gi], f = clamp((p - a0) / (a1 - a0)); if (f <= 0) continue;
    const th = gi * 2.094 + 0.9 + (RM ? 0 : (pf - TL.ember0) * 14 + orbitT * 0.12);
    const R = ORB * 1.12, sth = RM ? 0.6 : Math.sin(th), depth = 0.5 + 0.5 * sth;
    const RMP = [[-0.95, -150], [0.72, -250], [0.98, -10]];
    const px = RM ? oc[0] + RMP[gi][0] * R : oc[0] + Math.cos(th) * R;
    const py = RM ? oc[1] + RMP[gi][1] * orbS : oc[1] + 40 * orbS + sth * R * 0.2 + Math.sin(orbitT * 0.6 + gi) * 10;
    let gx = m.x + px * m.k, gy = m.y + py * m.k, size = 140 * (0.8 + 0.35 * depth) * m.k;
    let vis = RM ? 1 : smooth(-0.35, 0.2, sth) * (0.35 + 0.65 * depth) * faceVis(gx, gy, size * 0.35, size * 0.35);
    if (portrait) {                                        // narrow screens: the crafts hang on the lit wall beside him
      const sx = Math.max(fcx + frx + 58, W - 62), sy = fcy + fry * (-0.62 + gi * 0.66);
      const k = easeIO(clamp(f / 0.3)), bob = RM ? 0 : Math.sin(orbitT * 0.7 + gi * 2) * 6;
      gx = mix(m.x + I.monitorEdge[0] * m.k, sx, k); gy = mix(sy + 60, sy, k) + bob; size = Math.min(96, W * 0.25); vis = 1;
    }
    items.push({ g: gi, x: gx, y: gy, s: size, a: (RM ? smooth(0, 0.6, f) : smooth(0, 0.12, f)), vis, frac: RM ? 1 : easeSine(f / 0.85) });
  }
  // skills: born at the monitor's lit edge, they drift out and circle him (hidden while passing behind)
  const ocs = portrait ? [m.x + (I.head[0] + 10) * m.k, fcy + H * 0.2] : [m.x + (I.head[0] - 10) * m.k, m.y + (I.head[1] + 120) * m.k];
  const rxBase = Math.min(W * 0.3, 560), oyS = m.k * (portrait ? 0.95 : 1);
  chips.forEach(c => {
    const born = RM ? smooth(TL.skills0, TL.skills0 + 0.04, p) : Math.max(clamp((skillT - c.t0) / SKILL_GROW), clamp((p - 0.60) / 0.08)); if (born <= 0) return;
    const k = easeIO(born);
    const bx = m.x + I.monitorEdge[0] * m.k, by = m.y + mix(I.monitorEdge[1], I.monitorEdge[2], c.bh) * m.k;
    const th = RM ? c.th0 : c.th0 + (pf - TL.skills0) * 6 * c.dir + orbitT * 0.16 * c.dir;
    const sth = Math.sin(th), depth = 0.5 + 0.5 * sth, rx = rxBase * c.rr;
    const sc = (0.45 + 0.55 * k) * (0.8 + 0.32 * depth) * (portrait ? 0.9 : 1);
    let qx = ocs[0] + Math.cos(th) * rx;
    const qy = ocs[1] + c.oy * oyS + sth * rx * 0.18;
    let ox = mix(bx, qx, k), oy = mix(by, qy, k);
    let vis = RM ? 1 : mix(1, smooth(-0.35, 0.2, sth) * faceVis(ox, oy, c.w * sc * 0.42, c.h * sc * 0.3), k);
    if (portrait) {                                        // narrow screens: they float in from the screen's edge and gather below his face
      const n = chips.length, ci = chips.indexOf(c), y0 = fcy + fry + 26, y1 = H - 66;
      const sx = W / 2 + (ci % 2 ? 1 : -1) * Math.min(46, W * 0.12) + (RM ? 0 : Math.sin(orbitT * 0.5 + ci * 1.7) * 9);
      const sy = mix(y0, y1, n > 1 ? ci / (n - 1) : 0.5) + (RM ? 0 : Math.cos(orbitT * 0.6 + ci) * 4);
      const pbx = W + 30, pby = mix(fcy, H * 0.8, c.bh);
      ox = mix(pbx, sx, k); oy = mix(pby, sy, k) - Math.sin(Math.PI * k) * 40; vis = 1;
    }
    if (!RM && born < 1) { ctx.globalCompositeOperation = 'lighter'; if (portrait) sprite(G.screen, W + 10, mix(fcy, H * 0.8, c.bh), 260, (1 - born) * 0.5); else sprite(G.screen, bx, by, 120 * m.k, (1 - born) * 0.6); ctx.globalCompositeOperation = 'source-over'; }
    items.push({ c, x: ox, y: oy, s: portrait ? 0.9 * (0.6 + 0.4 * k) : sc, a: Math.min(1, born * 3), vis });
  });
  // constellation (wide screens): everything settles onto one ring around him, clear of his face
  if ((cst > 0 || RM) && !portrait && items.length > 2) {
    const rcx = fcx, rcy = fcy + 50 * m.k, RX = Math.min(W * 0.34, 600), RY = Math.min(H * 0.37, 340), N = items.length;
    const ang = items.map((it, i) => [i, Math.atan2((it.y - rcy) / RY, (it.x - rcx) / RX)]).sort((a, b) => a[1] - b[1]);
    const base = ang.reduce((acc, [, a], k) => acc + Math.sin(a - k * 2 * Math.PI / N), 0), base2 = ang.reduce((acc, [, a], k) => acc + Math.cos(a - k * 2 * Math.PI / N), 0);
    const a0 = Math.atan2(base, base2), e = RM ? 1 : easeIO(cst);
    ang.forEach(([i], k) => {
      const it = items[i], a = a0 + k * 2 * Math.PI / N;
      let tx = rcx + Math.cos(a) * RX, ty = rcy + Math.sin(a) * RY;
      if (it.c) { const hw = it.c.w * 0.5; tx = clamp(tx, hw + 10, W - hw - 10); ty = clamp(ty, 70, H - 40); }
      it.x = mix(it.x, tx, e); it.y = mix(it.y, ty, e); it.vis = mix(it.vis, 1, e);
      if (it.c) it.s = mix(it.s, 1, e);
    });
  }
  const draws = [];
  ctx.globalCompositeOperation = 'lighter';
  for (const it of items) {
    const [x, y] = out(it.x, it.y), a = it.a * it.vis * fade;
    if (it.c) { if (a > 0.01) draws.push([it.c, x, y, it.s * grow, a]); }
    else drawGlyph(it.g, x, y, it.s * grow, RM ? 0 : Math.sin(t * 0.4 + it.g) * 0.12, it.frac, a);
    if (a > (it.c ? 0.4 : 0.3)) nodes.push([x, y, a]);
  }
  ctx.globalCompositeOperation = 'source-over';
  // constellation: thin lines of light join the skills and the crafts (drawn beneath the labels)
  if (cst > 0 && !RM && nodes.length > 1) {
    const edges = [], seen = new Set();
    nodes.forEach((a, i) => {
      const d = nodes.map((b, j) => [j, (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2]).filter(q => q[0] !== i).sort((q, r) => q[1] - r[1]).slice(0, 2);
      d.forEach(([j]) => { const key = i < j ? i + '-' + j : j + '-' + i; if (!seen.has(key)) { seen.add(key); edges.push([i, j]); } });
    });
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgb(255,226,186)';
    edges.forEach(([i, j], n) => {
      const f = clamp(cst * 1.6 - (n / edges.length) * 0.6); if (f <= 0) return;
      const a = nodes[i], b = nodes[j];
      ctx.globalAlpha = 0.7 * Math.min(a[2], b[2]) * fade;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(mix(a[0], b[0], f), mix(a[1], b[1], f)); ctx.stroke();
    });
    ctx.globalCompositeOperation = 'lighter';
    nodes.forEach(nd => sprite(G.ember, nd[0], nd[1], 34 * grow, nd[2] * cst * fade * 0.8));
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const [c, x, y, S, a] of draws) { ctx.globalAlpha = a; ctx.drawImage(c.c, x - c.w * S / 2, y - c.h * S / 2, c.w * S, c.h * S); }
  ctx.globalAlpha = 1;
}

// ---------- tap surprises ----------
function drawBursts(dt) {
  if (!bursts.length && !ripples.length) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  bursts = bursts.filter(b => (b.life += dt) < b.max);
  for (const b of bursts) {
    const u = b.life / b.max;
    if (b.kind === 'chip') {
      const c = chips[b.ci], x = b.x + b.vx * b.life, y = b.y + b.vy * b.life - 40 * u * u, s = (0.6 + 0.5 * easeIO(clamp(u * 3))) * (portrait ? 0.85 : 1);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, (1 - u) * 2.2);
      ctx.drawImage(c.c, x - c.w * s / 2, y - c.h * s / 2, c.w * s, c.h * s); ctx.globalCompositeOperation = 'lighter';
      continue;
    }
    b.vx *= 1 - dt * 1.6; b.vy = b.vy * (1 - dt * 1.6) + (b.kind === 'steam' ? -30 : b.kind === 'dust' ? 6 : 0) * dt;
    b.x += b.vx * dt + (b.kind === 'steam' ? Math.sin(b.life * 4 + b.ph) * 22 * dt : 0); b.y += b.vy * dt;
    const spr = b.kind === 'steam' ? G.steam : b.kind === 'dust' ? G.mote : G.ember;
    sprite(spr, b.x, b.y, b.s * (b.kind === 'steam' ? 1 + u * 2 : 1), (b.kind === 'steam' ? 0.22 : 0.85) * Math.sin(Math.PI * Math.min(1, u * 1.15)));
  }
  ripples = ripples.filter(r => (r.life += dt) < 1.1);
  ctx.globalCompositeOperation = 'source-over';
  for (const r of ripples) {
    const u = r.life / 1.1;
    ctx.globalAlpha = (1 - u) * 0.7; ctx.strokeStyle = 'rgb(255,214,160)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(r.x, r.y, 8 + u * 70, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = (1 - u) * 0.35; ctx.beginPath(); ctx.arc(r.x, r.y, 4 + u * 38, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
let chipPick = 0;
function surprise(x, y) {
  const im = intCam(pS), I = SC.int, sx = (x - im.x) / im.k, sy = (y - im.y) / im.k, r = Math.random;
  if (inRect(sx, sy, I.monitor)) {                       // the screen hands you a skill
    bursts.push({ kind: 'chip', ci: chipPick++ % chips.length, x, y, vx: -40 - r() * 50, vy: -60 - r() * 40, life: 0, max: 2.6 });
    for (let i = 0; i < 10; i++) bursts.push({ kind: 'spark', x, y, vx: (r() - 0.5) * 260, vy: (r() - 0.7) * 220, life: 0, max: 0.7 + r() * 0.5, s: 10 + r() * 10, ph: r() * 6 });
    return 'monitor';
  }
  if (inRect(sx, sy, I.lampHit)) {                        // the lamp flares and shakes out its dust
    lampBoost = 1;
    const lx = im.x + I.lamp[0] * im.k, ly = im.y + (I.lamp[1] + 10) * im.k;
    for (let i = 0; i < 46; i++) { const a = Math.PI * (0.1 + 0.8 * r()); bursts.push({ kind: 'dust', x: lx + (r() - 0.5) * 120 * im.k, y: ly, vx: Math.cos(a) * (40 + r() * 120), vy: Math.sin(a) * (60 + r() * 140), life: 0, max: 1.6 + r() * 1.4, s: 8 + r() * 12, ph: r() * 6 }); }
    return 'lamp';
  }
  if (inRect(sx, sy, I.mugHit)) {                         // the tea sends up a curl of steam
    const mx = im.x + I.mug[0] * im.k, my = im.y + I.mug[1] * im.k;
    for (let i = 0; i < 16; i++) bursts.push({ kind: 'steam', x: mx + (r() - 0.5) * 30 * im.k, y: my - r() * 20, vx: (r() - 0.5) * 30, vy: -40 - r() * 70, life: 0, max: 2.2 + r(), s: 26 + r() * 24, ph: r() * 6 });
    return 'mug';
  }
  if (inRect(sx, sy, I.pothos)) { rustle.pothos = 1; return 'pothos'; }   // the plants rustle
  if (inRect(sx, sy, I.potted)) { rustle.potted = 1; return 'potted'; }
  ripples.push({ x, y, life: 0 });                        // anywhere else: a ripple of light
  for (let i = 0; i < 8; i++) { const a = r() * 6.283; bursts.push({ kind: 'spark', x, y, vx: Math.cos(a) * (60 + r() * 90), vy: Math.sin(a) * (60 + r() * 90), life: 0, max: 0.6 + r() * 0.5, s: 9 + r() * 8, ph: 0 }); }
  return 'ripple';
}

function progress() { const r = root.getBoundingClientRect(), span = r.height - H; return span > 0 ? clamp(-r.top / span) : 0; }

// ---------- render ----------
let time = 0, pS = 0, frozen = false, lastNow = 0;
function render(p, dt) {
  const t = time;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  const e = easeSine(clamp((p - TL.zoom0) / (TL.zoom1 - TL.zoom0)));
  const w = smooth(TL.end0, TL.end1, p);
  let im = null;
  if (RM) {
    const xf = smooth(TL.zoom0, TL.zoom1, p);
    im = cam.inside;
    if (xf < 1) drawExterior(0, t, p);
    if (xf > 0) { ctx.globalAlpha = xf; drawInterior(im, t); ctx.globalAlpha = 1; }
  } else if (p < TL.zoom1) {
    const iw = drawExterior(e, t, p);
    if (p >= Math.min(TL.ember0, TL.skills0)) im = iw;
  } else {
    im = intCam(p);
    drawInterior(im, t);
  }
  // a warm flash as we pass through the window
  const flash = RM ? 0 : (p < TL.zoom1 ? smooth(0.82, 1, e) : 1 - smooth(TL.zoom1, TL.zoom1 + 0.035, p)) * 0.2;
  if (flash > 0.004) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'screen';
    const gr = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    gr.addColorStop(0, `rgba(255,214,160,${flash})`); gr.addColorStop(1, `rgba(255,170,100,${flash * 0.4})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
  }
  if (im && p >= Math.min(TL.ember0, TL.skills0)) drawOrbit(im, t, p);
  if (!RM) drawBursts(dt);

  // ending: the room settles toward the site's black, the closing line comes up, and the bottom melts into the hero
  if (w > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 0.42 * w; ctx.fillStyle = '#0A0A09'; ctx.fillRect(0, 0, W, H);
    const gr = ctx.createLinearGradient(0, H, 0, H * 0.4);
    gr.addColorStop(0, 'rgba(10,10,9,1)'); gr.addColorStop(0.35, 'rgba(10,10,9,0.78)'); gr.addColorStop(1, 'rgba(10,10,9,0)');
    ctx.globalAlpha = w; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const k = smooth(0.3, 1, w);
    if (k > 0) {
      const sz = tag.size, x0 = (W - tag.w - sz * 0.62) / 2, y = tag.y + (RM ? 0 : (1 - easeIO(k)) * sz * 0.5);
      const pulse = RM ? 1 : 0.6 + 0.4 * Math.abs(Math.cos(t * 1.75));
      ctx.globalAlpha = k * pulse; ctx.fillStyle = RED;
      ctx.beginPath(); ctx.arc(x0 + sz * 0.16, y - sz * 0.2, sz * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = k; ctx.fillStyle = IVORY; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      ctx.font = `italic 400 ${sz}px "Instrument Serif"`;
      ctx.fillText('telling stories since 2011', x0 + sz * 0.62, y);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- it plays itself after a tap ----------
let auto = null, touchY0 = null;
function startAuto() {
  if (auto || RM) return;
  const p0 = pS, segs = []; let pa = 0;
  for (const [pb, d] of AUTO) { if (pb > p0 + 1e-4) { const s = Math.max(pa, p0); segs.push([s, pb, d * (pb - s) / Math.max(1e-4, pb - pa)]); } pa = pb; }
  if (segs.length) auto = { segs, t0: performance.now() };
}
function stopAuto() { auto = null; }
function autoStep(now) {
  if (!auto) return;
  let el = (now - auto.t0) / 1000, p = null;
  for (const [a, b, d] of auto.segs) { if (el <= d) { p = a + (b - a) * (el / d); break; } el -= d; }
  if (p === null) { p = 1; auto = null; }
  const y = root.getBoundingClientRect().top + scrollY + p * (root.offsetHeight - H);
  if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
}
addEventListener('wheel', stopAuto, { passive: true });
addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) stopAuto(); });
addEventListener('touchstart', e => { touchY0 = e.touches[0] ? e.touches[0].clientY : null; }, { passive: true });
addEventListener('touchmove', e => { if (auto && touchY0 !== null && e.touches[0] && Math.abs(e.touches[0].clientY - touchY0) > 12) stopAuto(); }, { passive: true });

// taps and clicks — only inside the intro
let tap0 = null;
stage.addEventListener('pointerdown', e => { if (e.target.closest('.n-skip')) return; tap0 = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
stage.addEventListener('pointercancel', () => { tap0 = null; });
stage.addEventListener('pointerup', e => {
  if (!tap0) return;
  const dx = e.clientX - tap0.x, dy = e.clientY - tap0.y, dt = performance.now() - tap0.t; tap0 = null;
  if (dx * dx + dy * dy > 144 || dt > 500) return;
  const r = stage.getBoundingClientRect();
  onTap(e.clientX - r.left, e.clientY - r.top);
});
function onTap(x, y) {
  if (!running || RM || pS >= TL.end1) return null;
  if (pS < TL.zoom1 - 0.01) { ripples.push({ x, y, life: 0 }); startAuto(); return 'play'; }   // outside the window: press play
  return surprise(x, y);                                                                        // in the room: a small surprise
}

// ---------- loop ----------
let running = false, visible = true, ema = 0.016, slow = 0, lastP = -1;
function frame(now) {
  const dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0.016); lastNow = now;
  autoStep(now);
  if (!frozen && !RM) {
    time += dt;
    orbitT += dt * (1 - smooth(TL.const0 - 0.02, TL.const0 + 0.02, pS));
    skillT = pS >= TL.skills0 ? skillT + dt : Math.max(0, skillT - dt * 4);
    lampBoost *= Math.exp(-dt * 2.2); rustle.pothos *= Math.exp(-dt * 1.3); rustle.potted *= Math.exp(-dt * 1.3);
  }
  const pT = progress();
  const k = RM ? 14 : document.documentElement.classList.contains('lenis') ? 11 : 5.2;
  if (!frozen) pS += (pT - pS) * (1 - Math.exp(-dt * k));
  hint.style.opacity = String(auto ? 0 : 1 - smooth(0.002, 0.02, pS));
  const skipOff = pS > 0.86; skip.style.opacity = skipOff ? '0' : '1'; skip.style.pointerEvents = skipOff ? 'none' : 'auto';
  const idle = RM && Math.abs(pS - lastP) < 1e-5 && !needDraw;
  if (visible && !idle) { render(pS, frozen ? 0 : dt); lastP = pS; needDraw = false; }
  if (!frozen && visible && !RM) {
    ema = ema * 0.94 + dt * 0.06;
    if (ema > 0.036 && dpr > 1) { if (++slow > 60) { forceDpr = 1; slow = 0; layout(); } } else slow = Math.max(0, slow - 1);
  }
  requestAnimationFrame(frame);
}

// while the intro fills the screen: keep the site nav out of the way and let the hero film rest
function onScroll() {
  const r = root.getBoundingClientRect(), inIntro = r.bottom > innerHeight * 0.45;
  if (nav) nav.classList.toggle('n-off', inIntro && !nav.classList.contains('open'));
  if (hv && running) {
    const nearHero = r.bottom < innerHeight * 1.6;
    if (nearHero && hv.paused) { const pr = hv.play(); if (pr) pr.catch(() => {}); }
    else if (!nearHero && !hv.paused) hv.pause();
  }
}
addEventListener('scroll', onScroll, { passive: true });

new IntersectionObserver(es => { for (const e of es) visible = e.isIntersecting; syncFilm(); }, { threshold: 0 }).observe(root);
let lastW = 0, lastH = 0, rto = 0;
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w === lastW && Math.abs(h - lastH) < lastH * 0.12) return;
  clearTimeout(rto); rto = setTimeout(() => { lastW = stage.clientWidth; lastH = stage.clientHeight; if (running) layout(); }, 80);
}).observe(stage);
mq.addEventListener('change', e => { RM = e.matches; needDraw = true; stopAuto(); syncFilm(); });

// skip: jump straight to the hero, no scroll animation through the intro
skip.addEventListener('click', e => {
  e.preventDefault(); e.stopPropagation(); stopAuto();
  const top = document.getElementById('top'), y = top ? top.getBoundingClientRect().top + scrollY : root.offsetHeight;
  if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: 'auto' });
});

// test hooks (used by the headless check; harmless otherwise)
window.__night = {
  jump(p, t, ot, st) { frozen = true; time = t ?? time; orbitT = ot ?? time; skillT = st ?? (p >= TL.skills0 ? 99 : 0); pS = p; render(pS, 0); },
  run() { frozen = false; },
  tap(x, y) { return onTap(x, y); },
  step(dt) { render(pS, dt); },
  info() { return { W, H, dpr, portrait, ready: running, auto: !!auto, chips: chips.length, p: pS, skillT, film: film && !VID.paused && VID.readyState >= 2, filmTime: VID.currentTime }; }
};

async function loadImg(im, url) { const b = await (await fetch(url)).blob(); im.src = URL.createObjectURL(b); await im.decode().catch(() => {}); }
async function start() {
  const [scene] = await Promise.all([
    fetch('intro/scene.json?v=2').then(r => r.json()), loadImg(EXT, 'intro/night.webp?v=3'), loadImg(INT, 'intro/room.webp?v=2'),
    document.fonts ? document.fonts.load('italic 400 40px "Instrument Serif"', 'telling stories').catch(() => {}) : 0,
    document.fonts ? document.fonts.load('500 26px "IBM Plex Mono"', 'Brand Strategy').catch(() => {}) : 0
  ]);
  SC = scene;
  ES = EXT.naturalWidth / SC.ext.w; IS = INT.naturalWidth / SC.int.w;
  EXTG = grid(SC.ext.sway); INTG = grid(SC.int.sway);
  G = { star: glow('255,236,190', 64, 1), moon: glow('255,214,140', 128), fly: glow('236,240,150', 32, 1), bloom: glow('255,168,92', 128),
        lamp: glow('255,190,110', 128), screen: glow('205,235,230', 128), mote: glow('255,226,170', 32, 1), steam: glow('255,246,232', 64), ember: glow('255,214,150', 32, 1) };
  if (hintText) hintText.textContent = RM ? 'scroll' : coarse ? 'tap or scroll' : 'click or scroll';
  lastW = stage.clientWidth; lastH = stage.clientHeight;
  layout(); running = true;
  root.classList.add('n-ready');
  onScroll();
  document.dispatchEvent(new Event('night:ready'));
  requestAnimationFrame(frame);
  setupFilm();                                         // the film loads behind the scenes; the painting holds until it can play
}
start().catch(err => { console.warn('night intro off', err); root.classList.add('n-fail'); document.dispatchEvent(new Event('night:ready')); });
})();
