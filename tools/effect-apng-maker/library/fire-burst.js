// 炎の一撃（TK 2026-12-18）：中央で火球がドンと爆ぜ、炎が燃えあがり、火の玉を四方へ吐き出して周りにも火がつき、煙と火の粉を残して消える
// style 'scatter'（登録版）= 中央の炎＋吐き出された火の玉が周囲で燃える / 'blaze' = 中央の炎だけ。描画は drawFireBurstReal（写実的な炎）
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), eo = t => 1 - Math.pow(1 - cl(t), 3);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const FIREB_END = 2.0;
// 温度 k（1=白熱 → 0=消える）から色
function heat(k, a) {
  k = cl(k);
  const r = 255, g = k > 0.55 ? 200 + 55 * (k - 0.55) / 0.45 : 60 + 140 * k / 0.55, b = k > 0.75 ? 60 + 170 * (k - 0.75) / 0.25 : 20 + 40 * k;
  return [r, g | 0, b | 0, a];
}
function puff(ctx, x, y, R, sy, c) {
  if (R <= 0 || c[3] <= 0.003) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${cl(c[3])})`); g.addColorStop(0.45, `rgba(${c[0]},${(c[1] * 0.8) | 0},${(c[2] * 0.6) | 0},${cl(c[3] * 0.55)})`); g.addColorStop(1, `rgba(${c[0]},${(c[1] * 0.5) | 0},0,0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.restore();
}
function makeFlames(r, n, x, y, wid, t0, t1, scale) {
  return Array.from({ length: n }, () => ({ x: x + (r() - 0.5) * wid, y, b: t0 + r() * (t1 - t0), life: 0.45 + r() * 0.35, v: (190 + r() * 150) * scale, R: (30 + r() * 18) * scale, wf: 5 + r() * 6, wp: r() * TAU, wa: (6 + r() * 10) * scale, dx: (r() - 0.5) * 40 * scale }));
}
export function prepareFireBurst({ w, h, seed = 1, style = 'blaze' }) {
  const r = rng(seed * 31 + 9), u = h / 540, cx = w / 2, cy = h * 0.55;
  const ball = Array.from({ length: 70 }, () => { const a = r() * TAU; return { a, v: (330 + r() * 420), R: 34 + r() * 36, life: 0.36 + r() * 0.24, sy: 0.75 + r() * 0.3, hk: r() * 0.35 }; });
  const smoke = Array.from({ length: 34 }, () => ({ x: (r() - 0.5) * 220, y: (r() - 0.5) * 80, b: 0.2 + r() * 1.2, life: 0.9 + r() * 0.6, R: 30 + r() * 40, up: 160 + r() * 140, dx: (r() - 0.5) * 70, a: 0.22 + r() * 0.15 }));
  const sparks = Array.from({ length: 90 }, () => ({ a: -Math.PI / 2 + (r() - 0.5) * 2.6, v: 250 + r() * 520, b: r() * 0.9, life: 0.5 + r() * 0.6, sz: 1 + r() * 2, g: 150 + r() * 90 | 0, ph: r() * TAU }));
  // 燃え続ける炎の源
  const fires = [], spits = [];
  if (style === 'scatter') {
    // 中央の炎から火の玉が四方へ吐き出され、着地した場所が燃えだす
    fires.push({ x: 0, y: 20, s: 1.2, d: 0.08, fl: makeFlames(r, 360, 0, 20, 130, 0.08, FIREB_END - 0.35, 1.2) });
    const N = 8;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU + 0.2 + (r() - 0.5) * 0.35, rad = 0.8 + r() * 0.25, x = Math.cos(a) * 330 * rad, y = 20 + Math.sin(a) * 190 * rad, sc = 0.45 + r() * 0.2;
      const tl = 0.22 + (k % 4) * 0.07 + r() * 0.05, fly = 0.24 + r() * 0.06;
      spits.push({ x, y, tl, fly });
      fires.push({ x, y, s: sc, d: tl + fly, fl: makeFlames(r, Math.round(300 * sc), x, y, 110 * sc, tl + fly, FIREB_END - 0.35, sc) });
    }
  } else fires.push({ x: 0, y: 30, s: 1, d: 0.1, fl: makeFlames(r, 520, 0, 30, 190, 0.1, FIREB_END - 0.35, 1.2) });
  return { w, h, u, cx, cy, style, ball, smoke, sparks, fires, spits };
}
export function drawFireBurst(ctx, t, st) {
  if (t < 0 || t > FIREB_END) return;
  const { u, cx, cy } = st, end = 1 - cl((t - (FIREB_END - 0.45)) / 0.45);
  // 煙（下に敷く暗い煙：透過の上でも炎の輪郭が締まる）
  if (!st.noSmoke) for (const s of st.smoke) {
    const a = t - s.b; if (a < 0 || a > s.life) continue;
    const q = a / s.life, R = s.R * u * (1 + q * 1.5), al = s.a * Math.sin(q * Math.PI) * end;
    const x = cx + (s.x + s.dx * q) * u, y = cy + (s.y - 60 - s.up * eo(q)) * u;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(38,30,26,${al})`); g.addColorStop(1, 'rgba(38,30,26,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // 燃えあがる炎：根元は白黄、上へのびるほど橙→赤で細く消える
  for (const f of st.fires) {
    const env = cl((t - f.d) / 0.15) * end;
    if (env <= 0) continue;
    for (const p of f.fl) {
      const a = t - p.b; if (a < 0 || a > p.life) continue;
      const q = a / p.life, hgt = p.v * a + 120 * a * a;
      const x = cx + (p.x * (1 - 0.35 * q) + p.dx * q + Math.sin(t * 7 - hgt * 0.025 + p.x * 0.03) * 22 * q * f.s + Math.sin(t * p.wf + p.wp) * p.wa * q) * u, y = cy + (p.y - hgt) * u;
      puff(ctx, x, y, p.R * u * (1 - 0.75 * q) * (0.6 + 0.4 * env), 1.5, heat(1 - q * 1.05, 0.17 * env * (1 - q * 0.5) * (0.55 + 0.45 * cl(q * 4))));
    }
    // 根元の明るい溜まり
    puff(ctx, cx + f.x * u, cy + (f.y - 10) * u, 90 * f.s * u, 0.45, heat(0.75, 0.16 * env));
  }
  // 火球：外へドンと広がり、減速しながら上昇、冷えて赤→消える
  for (const b of st.ball) {
    if (t > b.life) continue;
    const q = t / b.life, d = b.v * (st.style === 'scatter' ? 0.85 : 1.2) * (1 - Math.exp(-t * 16)) / 4.5;
    const x = cx + Math.cos(b.a) * d * u, y = cy + (Math.sin(b.a) * d * 0.7 - 90 * t * t * 3) * u;
    puff(ctx, x, y, b.R * u * (0.7 + 1.6 * eo(q)), b.sy, heat(0.95 - b.hk - q * 1.3, (0.28 + 0.12 * b.hk) * (1 - q * q)));
  }
  // 吐き出される火の玉：放物線を描いて飛び、尾を引く
  for (const sp of st.spits) {
    const a = (t - sp.tl) / sp.fly; if (a < 0 || a > 1.05) continue;
    for (let j = 0; j < 6; j++) {
      const q = cl(a - j * 0.05); if (q <= 0 && j) continue;
      const x = cx + sp.x * q * u, y = cy + (20 + (sp.y - 20) * q - 120 * Math.sin(q * Math.PI) * (sp.y > 20 ? 0.6 : 1)) * u;
      puff(ctx, x, y, (30 - j * 4) * u, 1, heat(0.95 - j * 0.12, 0.55 - j * 0.07));
    }
  }
  // 閃光
  const fl = t < 0.025 ? t / 0.025 : 1 - cl((t - 0.025) / 0.16);
  if (fl > 0) { puff(ctx, cx, cy, 170 * u * (0.6 + 0.4 * eo(t / 0.06)), 1, [255, 252, 235, 1 * fl]); puff(ctx, cx, cy, 480 * u, 0.8, [255, 160, 70, 0.45 * fl]); }
  ctx.restore();
  // 火の粉：上向きに吹きあがり、またたきながら消える
  if (!st.noSparks) for (const s of st.sparks) {
    const a = t - s.b; if (a < 0 || a > s.life) continue;
    const q = a / s.life, d = s.v * (1 - Math.exp(-a * 3)) / 3;
    const x = cx + (Math.cos(s.a) * d + Math.sin(a * 9 + s.ph) * 10) * u, y = cy + (Math.sin(s.a) * d + 60 * a * a) * u;
    const al = (1 - q) * (0.6 + 0.4 * Math.sin(a * 30 + s.ph)) * end;
    ctx.fillStyle = `rgba(255,${s.g},70,${cl(al)})`; ctx.beginPath(); ctx.arc(x, y, s.sz * u, 0, TAU); ctx.fill();
  }
}

// リアル版（TK 2026-12-18 写真参考）：炎の明るさを乱流ノイズで削って舌のような縁を作り、黒体色（暗赤→橙→黄→白）に置き換える。上に茶灰色の煙
function valueNoise(W, H, cell, r, cellY = cell) {
  const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cellY) + 2, g = new Float32Array(gw * gh).map(() => r()), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = x / cell, fy = y / cellY, ix = fx | 0, iy = fy | 0, sx = fx - ix, sy = fy - iy, ux = sx * sx * (3 - 2 * sx), uy = sy * sy * (3 - 2 * sy);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    out[y * W + x] = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  return out;
}
const RAMP = [[0, [90, 20, 8]], [0.25, [190, 60, 18]], [0.45, [245, 120, 35]], [0.65, [255, 175, 70]], [0.82, [255, 222, 140]], [1, [255, 248, 225]]];
function ramp(v) { for (let i = 1; i < RAMP.length; i++) if (v <= RAMP[i][0]) { const [a, A] = RAMP[i - 1], [b, B] = RAMP[i], k = (v - a) / (b - a); return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; } return RAMP[RAMP.length - 1][1]; }
export function drawFireBurstReal(ctx, t, st, RS = 2) {
  if (t < 0 || t > FIREB_END) return;
  const sw = Math.ceil(st.w / RS), sh = Math.ceil(st.h / RS), { u, cx, cy } = st, end = 1 - cl((t - (FIREB_END - 0.45)) / 0.45);
  if (!st._rc) {
    const mk = () => typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(sw, sh) : Object.assign(document.createElement('canvas'), { width: sw, height: sh });
    st._rc = mk(); st._rq = mk(); const r = rng(77);
    const n1 = valueNoise(sw, sh * 2, 24 / RS, r, 48 / RS), n2 = valueNoise(sw, sh * 2, 9 / RS, r, 22 / RS), n3 = valueNoise(sw, sh * 2, 4 / RS, r, 8 / RS);
    st._sc = mk(); st._sq = mk(); st._ns = valueNoise(sw, sh * 2, 30 / RS, r).map((v, i) => 0.6 * v + 0.4 * n2[i]);
    st._n = n1.map((v, i) => 0.55 * v + 0.3 * n2[i] + 0.15 * n3[i]);
    // 各炎の上に立ちのぼる煙
    const rr = rng(91); st._sm = [];
    for (const f of st.fires) for (let k = 0; k < Math.round(16 * f.s); k++) st._sm.push({ x: f.x + (rr() - 0.5) * 60 * f.s, y: f.y - 75 * f.s, b: f.d + 0.05 + rr() * (FIREB_END - f.d - 0.5), life: 0.8 + rr() * 0.5, R: (26 + rr() * 26) * f.s, up: (140 + rr() * 120) * f.s, dx: (rr() - 0.5) * 60, a: 0.5 + rr() * 0.3 });
  }
  // 煙（茶灰色、乱流ノイズで質感）：低解像度で濃度場を描き、ノイズで削って色を付ける
  { const sx = st._sc.getContext('2d', { willReadFrequently: true });
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, sw, sh); sx.setTransform(1 / RS, 0, 0, 1 / RS, 0, 0); sx.globalCompositeOperation = 'lighter';
    for (const s of st._sm) {
      const a = t - s.b; if (a < 0 || a > s.life) continue;
      const q = a / s.life, R = s.R * u * (1 + q * 1.8), al = s.a * Math.sin(q * Math.PI) * end;
      const X = cx + (s.x + s.dx * q + Math.sin(a * 3 + s.R) * 12) * u, Y = cy + (s.y - s.up * eo(q)) * u;
      const g = sx.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(255,255,255,${cl(al)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      sx.fillStyle = g; sx.beginPath(); sx.arc(X, Y, R, 0, TAU); sx.fill();
    }
    const im = sx.getImageData(0, 0, sw, sh), d = im.data, N = st._ns, off = Math.floor(t * 60 / RS);
    for (let yy = 0; yy < sh; yy++) { const ny = (yy + off) % (sh * 2); for (let xx = 0; xx < sw; xx++) {
      const o = (yy * sw + xx) * 4, I = d[o] * d[o + 3] / 65025; if (I < 0.01) { d[o + 3] = 0; continue; }
      const n = N[ny * sw + xx], v = cl(I * (0.3 + 1.4 * n) - 0.05);
      d[o] = 70 + 40 * n; d[o + 1] = 56 + 34 * n; d[o + 2] = 48 + 30 * n; d[o + 3] = 230 * cl(v * 1.4);
    } }
    st._sq.getContext('2d').putImageData(im, 0, 0);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.filter = `blur(${2 * u}px)`; ctx.drawImage(st._sq, 0, 0, sw * RS, sh * RS); ctx.restore(); }
  // 炎の明るさ場
  const c = st._rc, x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, sw, sh); x.setTransform(1 / RS, 0, 0, 1 / RS, 0, 0);
  st.noSmoke = st.noSparks = true; drawFireBurst(x, t, st); st.noSmoke = st.noSparks = false;
  const im = x.getImageData(0, 0, sw, sh), d = im.data, N = st._n, off = Math.floor(t * 140 / RS), wob = t * 5;
  for (let yy = 0; yy < sh; yy++) {
    const ny = ((yy + off) % (sh * 2)), xs = Math.round(Math.sin(yy * 0.08 + wob) * 3);
    for (let xx = 0; xx < sw; xx++) {
      const o = (yy * sw + xx) * 4, I = (0.4 * d[o] + 0.45 * d[o + 1] + 0.15 * d[o + 2]) * d[o + 3] / 65025;
      if (I < 0.02) { d[o + 3] = 0; continue; }
      const n = N[ny * sw + ((xx + xs + sw) % sw)];
      const v = cl(I * (0.2 + 1.5 * n * n) * 1.05 - 0.1);
      const al = cl((v - 0.02) / 0.22); if (al <= 0) { d[o + 3] = 0; continue; }
      const col = ramp(v);
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255 * al;
    }
  }
  st._rq.getContext('2d').putImageData(im, 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(st._rq, 0, 0, sw * RS, sh * RS);
  // ほのかな光のにじみ
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.filter = `blur(${10 * u}px)`; ctx.drawImage(st._rq, 0, 0, sw * RS, sh * RS); ctx.restore();
  // 火の粉
  for (const s of st.sparks) {
    const a = t - s.b; if (a < 0 || a > s.life) continue;
    const q = a / s.life, dd = s.v * (1 - Math.exp(-a * 3)) / 3;
    const X = cx + (Math.cos(s.a) * dd + Math.sin(a * 9 + s.ph) * 10) * u, Y = cy + (Math.sin(s.a) * dd + 60 * a * a) * u;
    const al = (1 - q) * (0.6 + 0.4 * Math.sin(a * 30 + s.ph)) * end;
    ctx.fillStyle = `rgba(255,${s.g},90,${cl(al)})`; ctx.beginPath(); ctx.arc(X, Y, s.sz * 0.7 * u, 0, TAU); ctx.fill();
  }
}
