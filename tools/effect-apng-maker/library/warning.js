// 警告（文字なし）：TK 新規アセット #16。t は秒。hazardOpen だけは一度きりの演出で、ほかは 2 秒で継ぎ目なくつながる
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pulse = (t, p) => { const x = ((t / p) % 1 + 1) % 1; return x < .12 ? x / .12 : Math.pow(1 - (x - .12) / .88, 1.6); };
const R = (a, h = 0) => `rgba(${255},${28 + 150 * h | 0},${24 + 120 * h | 0},${a})`;
function glow(c, b, col, f) { c.save(); c.shadowBlur = b; c.shadowColor = col; f(); c.restore(); }
const EDGE = new Map();
function edge(c, W, H, a, depth) { // 画面の縁だけが赤く染まる（形は一度だけ作り、強さは透明度で変える）
  const key = `${W}x${H}:${depth}`; let o = EDGE.get(key);
  if (!o) { o = new OffscreenCanvas(W / 4 | 0, H / 4 | 0); const x = o.getContext('2d'), im = x.createImageData(o.width, o.height);
    for (let j = 0; j < o.height; j++) for (let i = 0; i < o.width; i++) { const dx = Math.min(i, o.width - 1 - i) / o.height, dy = Math.min(j, o.height - 1 - j) / o.height, d = -Math.log(Math.exp(-dx * 9) + Math.exp(-dy * 9)) / 9, k = Math.pow(1 - cl(d / depth * .8 + .06), 3.2) * .82, n = (j * o.width + i) * 4; im.data[n] = 215 + 40 * k; im.data[n + 1] = 10 + 30 * k * k; im.data[n + 2] = 12 + 18 * k * k; im.data[n + 3] = 255 * k; }
    x.putImageData(im, 0, 0); EDGE.set(key, o); }
  c.save(); c.globalAlpha = cl(a); c.imageSmoothingQuality = 'high'; c.drawImage(o, 0, 0, W, H); c.restore();
}
function stripes(c, x, y, w, h, off, a, dir = 1) { // 光る警告の縞：黒い半透明の帯の上に赤い斜線
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = `rgba(14,2,3,.88)`; c.fillRect(x, y, w, h); const P = h * 1.7, sl = h * 1.0;
  for (let i = -3; i < w / P + 3; i++) { const q = x + i * P + ((off % 1) + 1) % 1 * P * dir; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, R(.55 + .42 * a, .12)); g.addColorStop(1, R(.4 + .3 * a)); c.fillStyle = g; c.beginPath(); c.moveTo(q, y + h); c.lineTo(q + P * .5, y + h); c.lineTo(q + P * .5 + sl, y); c.lineTo(q + sl, y); c.fill(); }
  c.fillStyle = 'rgba(0,0,0,.16)'; for (let j = y; j < y + h; j += 3) c.fillRect(x, j, w, 1); c.restore();
}
function tri(c, r, rad) { // 角の丸い三角
  const P = [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * TAU / 3; return [Math.cos(a) * r, Math.sin(a) * r]; }); c.beginPath(); c.moveTo((P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2); for (let i = 0; i < 3; i++) c.arcTo(...P[i], ...P[(i + 1) % 3], rad); c.closePath();
}
// A：非常灯。赤い回転灯の光が左右から差しこみ、画面をゆっくりなめる
export function beacon(c, W, H, t) {
  const u = H / 540; edge(c, W, H, .5 + .3 * Math.pow(Math.cos(t * TAU / 2), 2), 0.42);
  for (const [sx, ph] of [[.07, 0], [.93, .25]]) { const x0 = W * sx, y0 = 26 * u, a = (t / 2 + ph) * TAU;
    c.save(); c.globalCompositeOperation = 'source-over';
    for (const s of [0, Math.PI]) { const th = a + s, face = Math.cos(th), dir = Math.sin(th) * (sx < .5 ? 1 : -1); const len = 900 * u, ang = Math.PI / 2 - dir * 1.15, sp = .10 + .13 * Math.abs(face), al = .15 + .55 * Math.pow(Math.max(0, .35 + .65 * Math.abs(dir)), 2) * (s ? .55 : 1);
      for (let k = 16; k > 0; k--) { const q = sp * 1.25 * k / 16, g = c.createRadialGradient(x0, y0, 6 * u, x0, y0, len); g.addColorStop(0, R(al * .19, .4)); g.addColorStop(.3, R(al * .085, .1)); g.addColorStop(1, R(0)); c.fillStyle = g; c.beginPath(); c.moveTo(x0, y0); c.arc(x0, y0, len, ang - q, ang + q); c.closePath(); c.fill(); } }
    const hit = Math.pow(Math.abs(Math.cos(a)), 14), f = .45 + .55 * hit; let g = c.createRadialGradient(x0, y0, 0, x0, y0, (110 + 120 * hit) * u); g.addColorStop(0, `rgba(255,225,205,${f})`); g.addColorStop(.07, R(f, .55)); g.addColorStop(.22, R(.45 * f)); g.addColorStop(1, R(0)); c.fillStyle = g; c.fillRect(x0 - 240 * u, y0 - 240 * u, 480 * u, 480 * u);
    g = c.createLinearGradient(x0 - (140 + 260 * hit) * u, 0, x0 + (140 + 260 * hit) * u, 0); g.addColorStop(0, R(0)); g.addColorStop(.5, R(.8 * f, .5)); g.addColorStop(1, R(0)); c.fillStyle = g; c.fillRect(x0 - 400 * u, y0 - u, 800 * u, 2 * u); c.restore(); }
}
// 全面の赤い脈動（TK 2026-12-30：左右ではなく画面全体が均一に）。すばやく明るくなり、ゆっくり引く。1 秒ごと
export function redPulse(c, W, H, t, peak = .5) {
  const q = (t % 1 + 1) % 1, e = q < .2 ? .5 - .5 * Math.cos(q / .2 * Math.PI) : Math.pow(.5 + .5 * Math.cos((q - .2) / .8 * Math.PI), 1.5);
  c.fillStyle = `rgba(${190 + 65 * e | 0},${6 + 30 * e | 0},${8 + 16 * e | 0},${(peak * (.1 + .9 * e)).toFixed(4)})`; c.fillRect(0, 0, W, H);
}
// B：警告の縞。上下の帯に光る斜線が流れ、縁と細い枠が脈打つ
export function hazard(c, W, H, t) {
  const u = H / 540, p = pulse(t, 1), a = .55 + .45 * p, m = 26 * u, hh = 30 * u; edge(c, W, H, .35 + .5 * p, .26);
  for (const [y, d] of [[m, 1], [H - m - hh, -1]]) { glow(c, 16 * u * a, R(.8), () => { c.strokeStyle = R(a, .25); c.lineWidth = 1.6 * u; for (const yy of [y - 5 * u, y + hh + 5 * u]) { c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); } }); stripes(c, 0, y, W, hh, t * 1, a, d); }
  const x = 30 * u, y1 = m + hh + 24 * u, y2 = H - y1, n = 54 * u, e = 12 * u; glow(c, 12 * u, R(.9), () => { c.strokeStyle = R(a, .3); c.lineWidth = 2.4 * u; for (const s of [0, 1]) for (const v of [0, 1]) { c.save(); c.translate(s ? W : 0, v ? H : 0); c.scale(s ? -1 : 1, v ? -1 : 1); c.beginPath(); c.moveTo(x, y1 + n); c.lineTo(x, y1 + e); c.lineTo(x + e, y1); c.lineTo(x + n * 1.7, y1); c.stroke(); c.lineWidth = 5 * u; c.beginPath(); c.moveTo(x, y1 + n + 10 * u); c.lineTo(x, y1 + n + 26 * u); c.stroke(); c.lineWidth = 2.4 * u; c.restore(); } });
  const N = 11, lit = (t * 1.0 % 1) * N; for (const s of [0, 1]) for (let i = 0; i < N; i++) { const d = ((lit - i) % N + N) % N, k = Math.exp(-d * .55); c.fillStyle = R(.18 + .8 * k, .5 * k); const yy = H / 2 + (i - (N - 1) / 2) * 13 * u; c.fillRect(s ? W - x - 9 * u : x, yy - 3 * u, 9 * u, 6 * u); }
}
// C：ホログラムの警告標識。中央に三角の標識、周りを回る輪と目盛り
export function holo(c, W, H, t, mark = true) {
  const u = H / 540, p = pulse(t, 1), a = .6 + .4 * p, cx = W / 2, cy = H * .5; edge(c, W, H, .22 + .4 * p, .24);
  const o = new OffscreenCanvas(W, H), x = o.getContext('2d'); x.translate(cx, cy); x.scale(u, u); x.lineCap = 'butt';
  const bg = x.createRadialGradient(0, 0, 30, 0, 0, 230); bg.addColorStop(0, 'rgba(40,2,4,.62)'); bg.addColorStop(.7, 'rgba(30,2,4,.32)'); bg.addColorStop(1, 'rgba(20,0,0,0)'); x.fillStyle = bg; x.beginPath(); x.arc(0, 0, 230, 0, TAU); x.fill();
  const arc = (r, a0, a1, w, al, h = 0) => { x.strokeStyle = R(al, h); x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, a0, a1); x.stroke(); };
  glow(x, 12 * u, R(.9), () => { const w = t * TAU / 6, w2 = t * TAU / 4, w3 = t * TAU / 12; for (let i = 0; i < 3; i++) arc(196, w + i * TAU / 3, w + i * TAU / 3 + 1.55, 3, .85 * a, .2); for (let i = 0; i < 2; i++) arc(176, -w2 + i * Math.PI, -w2 + i * Math.PI + .9, 9, .55 * a); arc(186, 0, TAU, .8, .5); arc(158, 0, TAU, .8, .4);
    for (let i = 0; i < 90; i++) { const q = i / 90 * TAU + w3, l = i % 15 ? 5 : 12; x.strokeStyle = R(i % 15 ? .45 : .95, .2); x.lineWidth = i % 15 ? 1 : 2.2; x.beginPath(); x.moveTo(Math.cos(q) * 207, Math.sin(q) * 207); x.lineTo(Math.cos(q) * (207 + l), Math.sin(q) * (207 + l)); x.stroke(); } });
  x.save(); x.translate(0, 18); x.scale(1 + .035 * p, 1 + .035 * p); glow(x, 26 * u, R(1), () => { tri(x, 122, 20); x.strokeStyle = R(a, .28); x.lineWidth = 9; x.stroke(); }); tri(x, 122, 20); x.fillStyle = R(.16 + .2 * p); x.fill(); tri(x, 98, 14); x.strokeStyle = R(.55, .1); x.lineWidth = 1.3; x.stroke();
  if (mark) glow(x, 16 * u, R(1), () => { x.fillStyle = R(a, .5); x.beginPath(); x.moveTo(-9, -54); x.quadraticCurveTo(0, -63, 9, -54); x.lineTo(5.5, 12); x.quadraticCurveTo(0, 17, -5.5, 12); x.fill(); x.beginPath(); x.arc(0, 33, 8, 0, TAU); x.fill(); }); x.restore();
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const k = Math.exp(-(((t * 5 - i) % 5 + 5) % 5) * .7), q = s * (250 + i * 26); glow(x, 10 * u, R(.9), () => { x.strokeStyle = R(.2 + .8 * k, .35 * k); x.lineWidth = 6; x.lineJoin = 'miter'; x.beginPath(); x.moveTo(q, -18); x.lineTo(q + s * 14, 0); x.lineTo(q, 18); x.stroke(); }); }
  // 走査線とわずかな横ずれ
  c.save(); const beat = t % 1, gl = beat < .1 ? 1 - beat / .1 : 0, sy = (t % 2) / 2 * H;
  if (gl > 0) { const n = 18, bh = H / n; for (let i = 0; i < n; i++) { const q = Math.sin(i * 12.9 + Math.floor(t % 1 * 30 + .01) * 7.3) , d = Math.abs(q) > .55 ? q * 16 * u * gl : 0; c.drawImage(o, 0, i * bh, W, bh, d, i * bh, W, bh); } } else c.drawImage(o, 0, 0);
  c.globalAlpha = .5; c.drawImage(o, 0, sy, W, 10 * u, 6 * u, sy, W, 10 * u); c.restore();
  c.save(); c.beginPath(); c.arc(cx, cy, 158 * u, 0, TAU); c.clip(); c.fillStyle = 'rgba(0,0,0,.14)'; for (let j = 0; j < H; j += 4 * u) c.fillRect(0, j, W, 1.3 * u); c.restore();
}
// A の別版：回転灯が 1 つだけ。上の中央から 2 本の光が左右へ振れ、床をなめる
export function beaconOne(c, W, H, t) {
  const u = H / 540, x0 = W / 2, y0 = 26 * u, a = t / 2 * TAU, len = 980 * u, hit = Math.pow(Math.abs(Math.cos(a)), 10), f = .5 + .5 * hit;
  edge(c, W, H, .45 + .4 * hit, .42);
  for (const s of [0, Math.PI]) { const th = a + s, face = Math.cos(th), dir = Math.sin(th), ang = Math.PI / 2 - dir * 1.25, sp = .13 + .16 * Math.abs(face), al = .2 + .55 * Math.pow(.35 + .65 * Math.abs(dir), 2) * (face > 0 ? 1 : .6);
    for (let k = 16; k > 0; k--) { const q = sp * 1.25 * k / 16, g = c.createRadialGradient(x0, y0, 6 * u, x0, y0, len); g.addColorStop(0, R(al * .19, .4)); g.addColorStop(.3, R(al * .1, .1)); g.addColorStop(1, R(0)); c.fillStyle = g; c.beginPath(); c.moveTo(x0, y0); c.arc(x0, y0, len, ang - q, ang + q); c.closePath(); c.fill(); } }
  const r = (130 + 130 * hit) * u; let g = c.createRadialGradient(x0, y0, 0, x0, y0, r); g.addColorStop(0, `rgba(255,228,210,${f})`); g.addColorStop(.08, R(f, .55)); g.addColorStop(.24, R(.45 * f)); g.addColorStop(1, R(0)); c.fillStyle = g; c.fillRect(x0 - r, y0 - r, r * 2, r * 2);
  const l = (200 + 300 * hit) * u; g = c.createLinearGradient(x0 - l, 0, x0 + l, 0); g.addColorStop(0, R(0)); g.addColorStop(.5, R(.8 * f, .5)); g.addColorStop(1, R(0)); c.fillStyle = g; c.fillRect(x0 - l, y0 - u, l * 2, 2 * u);
}
// B の別版：画面の中央に縞の帯が描かれ、上下に開いて枠になる。4 秒、最後は画面の外へ抜ける
const eo = x => 1 - Math.pow(1 - cl(x), 3), eio = x => { x = cl(x); return x < .5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4; };
export function hazardOpen(c, W, H, t, T = 4) {
  const u = H / 540, h = 36 * u, P = h * 1.7, OPEN = 1.05, line = eo(t / .28), tall = eo((t - .2) / .2), op = eio((t - OPEN) / .5), out = eio((t - (T - .4)) / .4);
  const p = t < OPEN ? Math.exp(-Math.max(0, t - .82) * 5) * (t > .82) : pulse(t - OPEN - .1, 1), a = .6 + .4 * p, m = 26 * u;
  edge(c, W, H, (.35 * tall * (1 - op) + (.35 + .5 * p) * op) * (1 - out), .26);
  // 開いた瞬間のすき間から赤い光がもれる
  const yT = (H / 2 - h) * (1 - op) + m * op - (m + h + 20 * u) * out, yB = H - yT - h, gap = yB - yT - h, q = Math.max(0, op > 0 ? 1 - (t - OPEN) / .85 : 0);
  if (q > 0 && gap > 1) { const g = c.createLinearGradient(0, yT + h, 0, yB), k = .62 * q * q; g.addColorStop(0, R(k, .3)); g.addColorStop(.5, R(k * .45)); g.addColorStop(1, R(k, .3)); c.fillStyle = g; c.fillRect(0, yT + h, W, gap); }
  // 斜線：左から 1 本ずつ下から上へ引かれ、描き終わると流れ出す。開くと上下で逆向きに流れる
  const s1 = Math.max(0, t - .8), v = Math.min(s1, OPEN - .8), w = Math.max(0, t - OPEN), wob = w * w / (w + .3), half = tall * h;
  for (const [y, d] of [[yT, 1], [yB, -1]]) { const top = d > 0, y0 = top ? y + h - half : y;
    if (half > .5) { c.save(); c.beginPath(); c.rect(W / 2 - W / 2 * line, y0, W * line, half); c.clip(); c.fillStyle = 'rgba(14,2,3,.88)'; c.fillRect(0, y, W, h);
      const off = v * 1 + wob * d, base = ((off % 1) + 1) % 1 * P - (top ? 0 : h), sh = Math.floor(off);
      for (let i = -3; i < W / P + 3; i++) { const x = i * P + base, k = cl((t - .3 - .38 * cl((i - (sh)) * P / W)) / .13); if (k <= 0) continue;
        const b = top ? cl(k * 2 - 1) : cl(k * 2), g = c.createLinearGradient(0, y, 0, y + h); const G = z => R((.55 + .42 * a) * (1 - z) + (.4 + .3 * a) * z, .12 * (1 - z) + .6 * (1 - k)); g.addColorStop(0, G(top ? 0 : .5 * (1 - op))); g.addColorStop(1, G(top ? .5 + .5 * op : 1)); c.fillStyle = g; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + P * .5, y + h); c.lineTo(x + P * .5 + h * b, y + h - h * b); c.lineTo(x + h * b, y + h - h * b); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.16)'; for (let j = y; j < y + h; j += 3) c.fillRect(0, j, W, 1); c.restore(); }
    // 帯の両わきの光る線。中央で先に 1 本の線として走る
    const L = W / 2 * line; glow(c, 16 * u * a, R(.8), () => { c.strokeStyle = R(cl(a + (1 - tall) * .4), .25 + .6 * (1 - tall)); c.lineWidth = (1.6 + 1.4 * (1 - tall)) * u; const e = 5 * u * tall; for (const yy of op > 0 ? [y - e, y + h + e] : [top ? y0 - e : y + half + e]) { c.beginPath(); c.moveTo(W / 2 - L, yy); c.lineTo(W / 2 + L, yy); c.stroke(); } }); }
  if (line < 1 && t > 0) for (const s of [-1, 1]) { const x = W / 2 + s * W / 2 * line, g = c.createRadialGradient(x, H / 2, 0, x, H / 2, 46 * u); g.addColorStop(0, 'rgba(255,230,215,.95)'); g.addColorStop(.2, R(.7, .4)); g.addColorStop(1, R(0)); c.fillStyle = g; c.fillRect(x - 50 * u, H / 2 - 50 * u, 100 * u, 100 * u); }
  // 開くのに合わせて枠が広がり、点滅してつく
  const fr = cl((t - OPEN - .32) / .3), on = fr * (fr < 1 && Math.sin(t * 90) < -.2 ? .35 : 1) * (1 - cl(out * 2)); if (on <= 0) return;
  c.save(); c.globalAlpha = on; const x = 30 * u, y1 = Math.max(yT, m) + h + 24 * u, n = 54 * u, e = 12 * u;
  glow(c, 12 * u, R(.9), () => { c.strokeStyle = R(a, .3); for (const s of [0, 1]) for (const z of [0, 1]) { c.save(); c.translate(s ? W : 0, z ? H : 0); c.scale(s ? -1 : 1, z ? -1 : 1); c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(x, y1 + n); c.lineTo(x, y1 + e); c.lineTo(x + e, y1); c.lineTo(x + n * 1.7, y1); c.stroke(); c.lineWidth = 5 * u; c.beginPath(); c.moveTo(x, y1 + n + 10 * u); c.lineTo(x, y1 + n + 26 * u); c.stroke(); c.restore(); } });
  const N = 11, lit = t % 1 * N; for (const s of [0, 1]) for (let i = 0; i < N; i++) { const d = ((lit - i) % N + N) % N, k = Math.exp(-d * .55), yy = H / 2 + (i - (N - 1) / 2) * 13 * u; c.fillStyle = R(.18 + .8 * k, .5 * k); c.fillRect(s ? W - x - 9 * u : x, yy - 3 * u, 9 * u, 6 * u); } c.restore();
}
