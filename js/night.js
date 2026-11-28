/* Night window intro — the city sleeps, one window is lit.
   Scroll-scrubbed: painted building → zoom through the window → the room comes alive
   (lamp dust, tea steam, screen flicker, curtains) → lamp light circles him and draws
   his three crafts (camera, song, conversation) → the room settles and hands over to the hero.
   Everything is drawn on one canvas inside a sticky stage; assets live in /intro. */
(() => {
const root = document.getElementById('night');
if (!root) return;
const stage = root.querySelector('.n-stage');
const cv = root.querySelector('canvas');
const ctx = cv.getContext('2d');
const hint = root.querySelector('.n-hint');
const skip = root.querySelector('.n-skip');
const nav = document.getElementById('nav');
const hv = document.getElementById('hv');
const mq = matchMedia('(prefers-reduced-motion: reduce)');
let RM = mq.matches;
const IVORY = '#F2EFE9', RED = '#E2431D';

// scroll timeline (0..1 through the sticky section)
const TL = { zoom0: 0.062, zoom1: 0.535, settle1: 0.66, ember0: 0.62, ember1: 0.76,
             glyphs: [[0.655, 0.73], [0.68, 0.755], [0.705, 0.78]], end0: 0.80, end1: 0.94 };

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
let G = {}, SC = null;

// ---------- three crafts drawn in light: camera frame, song, conversation ----------
function arcPts(cx, cy, rx, ry, a0, a1, n, rot = 0) {
  const out = [], cr = Math.cos(rot), sr = Math.sin(rot);
  for (let k = 0; k <= n; k++) { const a = mix(a0, a1, k / n), x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * cr - y * sr, cy + x * sr + y * cr]); }
  return out;
}
function rrect(x0, y0, x1, y1, r) {
  const pts = [];
  pts.push(...arcPts(x1 - r, y0 + r, r, r, -Math.PI / 2, 0, 6));
  pts.push(...arcPts(x1 - r, y1 - r, r, r, 0, Math.PI / 2, 6));
  pts.push(...arcPts(x0 + r, y1 - r, r, r, Math.PI / 2, Math.PI, 6));
  pts.push(...arcPts(x0 + r, y0 + r, r, r, Math.PI, Math.PI * 1.5, 6));
  pts.push(pts[0]); return pts;
}
const GLYPHS = [
  // documentary photography: lens ring, focus point, viewfinder corners
  [arcPts(0, 0, 0.36, 0.36, -Math.PI / 2, Math.PI * 1.5, 40),
   [[-0.9, -0.42], [-0.9, -0.72], [-0.6, -0.72]], [[0.6, -0.72], [0.9, -0.72], [0.9, -0.42]],
   [[0.9, 0.42], [0.9, 0.72], [0.6, 0.72]], [[-0.6, 0.72], [-0.9, 0.72], [-0.9, 0.42]],
   arcPts(0, 0, 0.07, 0.07, 0, Math.PI * 2, 12)],
  // lyrics and songs: two beamed notes
  [arcPts(-0.42, 0.56, 0.21, 0.14, 0, Math.PI * 2, 22, -0.45), [[-0.23, 0.48], [-0.23, -0.58]],
   arcPts(0.48, 0.36, 0.21, 0.14, 0, Math.PI * 2, 22, -0.45), [[0.67, 0.28], [0.67, -0.76]],
   [[-0.23, -0.58], [0.67, -0.76]], [[-0.23, -0.43], [0.67, -0.61]]],
  // stories and brand communication: a speech bubble holding quote marks
  [rrect(-0.92, -0.66, 0.92, 0.42, 0.26).concat([[-0.4, 0.42], [-0.62, 0.84], [-0.18, 0.42]]),
   arcPts(-0.28, -0.08, 0.1, 0.1, -Math.PI * 0.2, Math.PI * 1.3, 10).concat([[-0.36, 0.2]]),
   arcPts(0.12, -0.08, 0.1, 0.1, -Math.PI * 0.2, Math.PI * 1.3, 10).concat([[0.04, 0.2]])]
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
  if (frac < 1) sprite(G.ember, tipX, tipY, size * 0.22, alpha);   // the spark that draws the line
}

// ---------- ambient particles ----------
let motes = null, steam = null, flies = null, embers = null;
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
      dir: band === 1 ? -1 : 1, oy: (band === 0 ? 80 : band === 1 ? 230 : -20) + (r() - 0.5) * 36, s: 0.7 + r() * 0.8, rise: 0.6 + r() * 0.8 });
  }
}

// ---------- layout & cameras ----------
let W = 0, H = 0, dpr = 1, portrait = false, cam = null, mobileTier = null, tag = null, tagW = 0;
function sceneCams() {
  const E = SC.ext, I = SC.int, [wx0, wy0, wx1, wy1] = E.win;
  const ww = wx1 - wx0, wh = wy1 - wy0, wcx = (wx0 + wx1) / 2, wcy = (wy0 + wy1) / 2;
  const s0 = Math.max(W / E.w, H / E.h), hx = W / (2 * s0), hy = H / (2 * s0);
  const c0 = [clamp(portrait ? wcx : E.w / 2, hx, E.w - hx), clamp(E.h / 2, hy, E.h - hy)];
  // the room sits behind the opening; K >= 1 keeps it filling the opening, shrinking K while we approach gives depth
  const kf = Math.max(ww / I.w, wh / I.h);
  const foot = K => ({ k: kf * K, x: wcx - I.w * kf * K / 2, y: wcy - I.h * kf * K / 2 });
  // end of the zoom: the screen sits inside the opening with a margin, so the frame has passed the edges
  const m = 0.045, s1 = Math.max(W / (ww * (1 - 2 * m)), H / (wh * (1 - 2 * m))), f1 = foot(1.0);
  const focusI = portrait ? [0.47 * I.w, 0.45 * I.h] : [0.5 * I.w, 0.5 * I.h];
  let fx = f1.x + focusI[0] * f1.k, fy = f1.y + focusI[1] * f1.k;
  const vx = W / (2 * s1), vy = H / (2 * s1);
  fx = clamp(fx, wx0 + ww * m + vx, wx1 - ww * m - vx); fy = clamp(fy, wy0 + wh * m + vy, wy1 - wh * m - vy);
  const kI = Math.max(W / I.w, H / I.h), ifx = portrait ? 0.47 : 0.5;
  const inX = clamp(W / 2 - ifx * I.w * kI, W - I.w * kI, 0), inY = clamp(H / 2 - 0.5 * I.h * kI, H - I.h * kI, 0);
  cam = { s0, c0, s1, c1: [fx, fy], foot, inside: { x: inX, y: inY, k: kI } };
}
function extCam(e) {
  const s = Math.exp(mix(Math.log(cam.s0), Math.log(cam.s1), e));
  const w = (1 / cam.s0 - 1 / s) / (1 / cam.s0 - 1 / cam.s1);
  return { k: s, x: W / 2 - mix(cam.c0[0], cam.c1[0], w) * s, y: H / 2 - mix(cam.c0[1], cam.c1[1], w) * s };
}
function intInWindow(em, e) { const f = cam.foot(mix(1.12, 1.0, e)); return { k: f.k * em.k, x: em.x + f.x * em.k, y: em.y + f.y * em.k }; }
function intCam(p) {
  const locked = intInWindow(extCam(1), 1), ins = cam.inside, I = SC.int;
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
  portrait = W / H < 0.95;
  const mob = W < 760 || portrait;
  if (mob !== mobileTier) { mobileTier = mob; makeAmbient(mob); }
  sceneCams();
  // closing line: the site's own "telling stories since 2011", with its red dot
  const size = Math.min(H * 0.075, W * 0.075, 64);
  ctx.font = `italic 400 ${size}px "Instrument Serif"`;
  tagW = ctx.measureText('telling stories since 2011').width;
  const fit = Math.min(1, (W * 0.84) / (tagW + size * 0.7));
  tag = { size: size * fit, w: tagW * fit, y: H - Math.max(44, H * 0.11) };
  needDraw = true;
}

// ---------- images ----------
const EXT = new Image(), INT = new Image();
let ES = 1, IS = 1, EXTG = null, INTG = null;
function drawImg(im, sc, sw, sh, m) {
  const x0 = clamp(-m.x / m.k, 0, sw), y0 = clamp(-m.y / m.k, 0, sh), x1 = clamp((W - m.x) / m.k, 0, sw), y1 = clamp((H - m.y) / m.k, 0, sh);
  if (x1 <= x0 || y1 <= y0) return;
  ctx.drawImage(im, x0 * sc, y0 * sc, (x1 - x0) * sc, (y1 - y0) * sc, m.x + x0 * m.k, m.y + y0 * m.k, (x1 - x0) * m.k, (y1 - y0) * m.k);
}
function drawSway(im, sc, g, m, t, amp, lw, lh) {
  // a breeze: small tiles of the painting nudged by a smooth wind field (leaves, bushes, curtains)
  const T = SC.tile;
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const wgt = g.d[j * g.w + i] / 255; if (wgt < 0.03) continue;
    const sx = i * T, sy = j * T, X = m.x + sx * m.k, Y = m.y + sy * m.k, S = T * m.k;
    if (X > W || Y > H || X + S < 0 || Y + S < 0) continue;
    const gust = 0.65 + 0.35 * Math.sin(t * 0.21 + sx * 0.001);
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
  if (!RM) drawSway(EXT, ES, EXTG, m, t, 3.2, E.w, E.h);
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
  sprite(G.bloom, m.x + wcx * m.k, m.y + wcy * m.k, (wx1 - wx0) * 3.2 * m.k, (0.20 + 0.18 * e) * fl);
  ctx.globalCompositeOperation = 'source-over';
  // the city goes to sleep: distant windows switch off one by one as you scroll
  for (let i = 0; i < E.lit.length; i++) {
    const L = E.lit[i], off = smooth(0.0, 0.08, (p / TL.zoom1) - (0.12 + i * 0.09));
    if (off <= 0) continue;
    ctx.globalAlpha = off * 0.92; ctx.fillStyle = `rgb(${L[4]},${L[5]},${L[6]})`;
    ctx.fillRect(m.x + (L[0] - 1) * m.k, m.y + (L[1] - 1) * m.k, (L[2] + 2) * m.k, (L[3] + 2) * m.k);
  }
  ctx.globalAlpha = 1;
  // the room, seen through the window
  const im = intInWindow(m, e);
  ctx.save();
  ctx.beginPath(); ctx.rect(m.x + (wx0 + 0.6) * m.k, m.y + (wy0 + 0.6) * m.k, (wx1 - wx0 - 1.2) * m.k, (wy1 - wy0 - 1.2) * m.k); ctx.clip();
  drawInterior(im, t, p);
  const sh = 0.10 * (1 - smooth(0.55, 0.95, e));
  if (sh > 0.003) {
    const gx = m.x + wx0 * m.k, gy = m.y + wy0 * m.k, gw = (wx1 - wx0) * m.k, gh = (wy1 - wy0) * m.k;
    const gr = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
    gr.addColorStop(0, 'rgba(200,215,235,0)'); gr.addColorStop(0.42, `rgba(200,215,235,${sh})`); gr.addColorStop(0.5, 'rgba(200,215,235,0)');
    ctx.fillStyle = gr; ctx.fillRect(gx, gy, gw, gh);
  }
  ctx.restore();
  // the facade darkens around us as we move in
  const vg = 0.55 * smooth(0.25, 0.95, e);
  if (vg > 0.003) {
    const gr = ctx.createRadialGradient(W / 2, H / 2, Math.max(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.85);
    gr.addColorStop(0, 'rgba(10,10,9,0)'); gr.addColorStop(1, `rgba(10,10,9,${vg})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
}

function drawInterior(m, t) {
  const I = SC.int;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawImg(INT, IS, I.w, I.h, m);
  if (RM) return;
  if (m.k > 0.25) drawSway(INT, IS, INTG, m, t, 5, I.w, I.h);
  ctx.globalCompositeOperation = 'lighter';
  sprite(G.lamp, m.x + I.lamp[0] * m.k, m.y + (I.lamp[1] + 8) * m.k, 420 * m.k, 0.16 + 0.04 * Math.sin(t * 0.8));
  const fl = 0.5 + 0.25 * Math.sin(t * 3.1) + 0.15 * Math.sin(t * 7.3 + 1) + 0.1 * Math.sin(t * 13.7);
  sprite(G.screen, m.x + I.screen[0] * m.k, m.y + I.screen[1] * m.k, 300 * m.k, 0.08 + 0.10 * fl);
  if (m.k > 0.12) for (const d of motes) {
    const a = d.a, xl = mix(I.shade[0], I.coneB[0], a), xr = mix(I.shade[1], I.coneB[1], a);
    const x = mix(xl, xr, 0.5 + 0.5 * d.b) + Math.sin(t * 0.21 * d.f + d.ph) * 22;
    const y = mix(I.shade[2] + 8, I.coneB[2], a) + Math.cos(t * 0.17 * d.f + d.ph) * 16 - ((t * 6 * d.f) % 60);
    const tw = 0.5 + 0.5 * Math.sin(t * 1.3 * d.f + d.ph);
    sprite(G.mote, m.x + x * m.k, m.y + y * m.k, 9 * d.s * m.k, (0.25 + 0.55 * tw) * (1 - a * 0.65) * (1 - d.b * d.b * 0.7));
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

// lamp light gathers into slow rings around him; his three crafts are drawn in light and circle with it
function drawOrbit(m, t, p) {
  const I = SC.int, v = clamp((p - TL.ember0) / (TL.ember1 - TL.ember0)), w = clamp((p - TL.end0) / (TL.end1 - TL.end0));
  if (v <= 0 && !RM) return;
  const orbS = portrait ? 0.5 : 1.0, ORB = 360 * orbS, oc = [I.head[0] - 20, I.head[1] + 150];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  if (!RM) for (const e of embers) {
    const born = smooth(e.j, e.j + 0.08, v); if (born <= 0) continue;
    const k = easeIO(clamp((v - e.j) / 0.34));
    const xl = mix(I.shade[0], I.coneB[0], e.a), xr = mix(I.shade[1], I.coneB[1], e.a);
    const bx = mix(xl, xr, 0.5 + 0.5 * e.b) + Math.sin(t * 0.3 * e.f + e.ph) * 14, by = mix(I.shade[2] + 8, I.coneB[2], e.a) + Math.cos(t * 0.25 * e.f + e.ph) * 10;
    const th = e.th + v * 2.2 * e.dir + t * 0.17 * e.dir, R = e.rr * ORB, sth = Math.sin(th);
    const qx = oc[0] + Math.cos(th) * R, qy = oc[1] + e.oy * orbS + sth * R * 0.2 + Math.sin(th * 3 + e.ph + t * 0.5) * 6;
    const depth = 0.5 + 0.5 * sth;
    const x = mix(bx, qx, k), y = mix(by, qy, k) - w * w * 260 * e.rise;
    const a = born * mix(0.6, 0.06 + 0.8 * depth * depth, k) * (1 - w) * (0.75 + 0.25 * Math.sin(t * 2.1 * e.f + e.ph));
    sprite(G.ember, m.x + x * m.k, m.y + y * m.k, (14 + 14 * depth * k) * e.s * m.k, a);
  }
  for (let gi = 0; gi < 3; gi++) {
    const [a0, a1] = TL.glyphs[gi], f = clamp((p - a0) / (a1 - a0)); if (f <= 0) continue;
    const th = gi * 2.094 + 0.9 + (RM ? 0 : (p - TL.ember0) * 18 + t * 0.12);
    const R = ORB * 1.12, sth = RM ? 0.6 : Math.sin(th), depth = 0.5 + 0.5 * sth;
    const RMP = [[-0.95, -150], [0.72, -250], [0.98, -10]];     // reduced motion: the three sit still beside him
    const px = RM ? oc[0] + RMP[gi][0] * R : oc[0] + Math.cos(th) * R;
    const py = (RM ? oc[1] + RMP[gi][1] * orbS : oc[1] + 40 * orbS + sth * R * 0.2 + Math.sin(t * 0.6 + gi) * 10) - w * w * 300;
    const size = (portrait ? 170 : 140) * (0.8 + 0.35 * depth) * m.k;
    const alpha = (RM ? smooth(0, 0.6, f) : smooth(0, 0.12, f) * smooth(-0.35, 0.2, sth) * (0.35 + 0.65 * depth)) * (1 - w);
    drawGlyph(gi, m.x + px * m.k, m.y + py * m.k, size, RM ? 0 : Math.sin(t * 0.4 + gi) * 0.12, RM ? 1 : easeSine(f / 0.85), alpha);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}

function progress() { const r = root.getBoundingClientRect(), span = r.height - H; return span > 0 ? clamp(-r.top / span) : 0; }

// ---------- render ----------
let time = 0, pS = 0, frozen = false, lastNow = 0;
function render(p) {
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
    drawExterior(e, t, p);
  } else {
    im = intCam(p);
    drawInterior(im, t);
  }
  if (im && p >= TL.ember0) drawOrbit(im, t, p);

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

// ---------- loop ----------
let running = false, visible = true, ema = 0.016, slow = 0, forceDpr = 0, lastP = -1, needDraw = true;
function frame(now) {
  const dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0.016); lastNow = now;
  if (!frozen && !RM) time += dt;
  const pT = progress();
  // the site already smooths scrolling (Lenis); only a light extra smoothing is needed then
  const k = RM ? 14 : document.documentElement.classList.contains('lenis') ? 11 : 5.2;
  if (!frozen) pS += (pT - pS) * (1 - Math.exp(-dt * k));
  hint.style.opacity = String(1 - smooth(0.002, 0.02, pS));
  const skipOff = pS > 0.8; skip.style.opacity = skipOff ? '0' : '1'; skip.style.pointerEvents = skipOff ? 'none' : 'auto';
  const idle = RM && Math.abs(pS - lastP) < 1e-5 && !needDraw;
  if (visible && !idle) { render(pS); lastP = pS; needDraw = false; }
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

new IntersectionObserver(es => { for (const e of es) visible = e.isIntersecting; }, { threshold: 0 }).observe(root);
let lastW = 0, lastH = 0, rto = 0;
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w === lastW && Math.abs(h - lastH) < lastH * 0.12) return;
  clearTimeout(rto); rto = setTimeout(() => { lastW = stage.clientWidth; lastH = stage.clientHeight; if (running) layout(); }, 80);
}).observe(stage);
mq.addEventListener('change', e => { RM = e.matches; needDraw = true; });

// skip: jump straight to the hero, no scroll animation through the intro
skip.addEventListener('click', e => {
  e.preventDefault(); e.stopPropagation();
  const top = document.getElementById('top'), y = top ? top.getBoundingClientRect().top + scrollY : root.offsetHeight;
  if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo({ top: y, behavior: 'auto' });
});

// test hooks (used by the headless check; harmless otherwise)
window.__night = {
  jump(p, t) { frozen = true; time = t ?? time; pS = p; render(pS); },
  run() { frozen = false; },
  info() { return { W, H, dpr, portrait, ready: running }; }
};

async function loadImg(im, url) { const b = await (await fetch(url)).blob(); im.src = URL.createObjectURL(b); await im.decode().catch(() => {}); }
async function start() {
  const [scene] = await Promise.all([
    fetch('intro/scene.json').then(r => r.json()), loadImg(EXT, 'intro/night.webp'), loadImg(INT, 'intro/room.webp'),
    document.fonts ? document.fonts.load('italic 400 40px "Instrument Serif"', 'telling stories').catch(() => {}) : 0
  ]);
  SC = scene;
  ES = EXT.naturalWidth / SC.ext.w; IS = INT.naturalWidth / SC.int.w;
  EXTG = grid(SC.ext.sway); INTG = grid(SC.int.sway);
  G = { star: glow('255,236,190', 64, 1), moon: glow('255,214,140', 128), fly: glow('236,240,150', 32, 1), bloom: glow('255,168,92', 128),
        lamp: glow('255,190,110', 128), screen: glow('205,235,230', 128), mote: glow('255,226,170', 32, 1), steam: glow('255,246,232', 64), ember: glow('255,214,150', 32, 1) };
  lastW = stage.clientWidth; lastH = stage.clientHeight;
  layout(); running = true;
  root.classList.add('n-ready');
  onScroll();
  document.dispatchEvent(new Event('night:ready'));
  requestAnimationFrame(frame);
}
start().catch(err => { console.warn('night intro off', err); root.classList.add('n-fail'); document.dispatchEvent(new Event('night:ready')); });
})();
