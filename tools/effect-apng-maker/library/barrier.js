/*
 * 演出APNGメーカー — 結界（TK キュー #11、魔法・神秘）。六角形の光の膜。当たったところから波紋が広がる。
 *   prepareBarrier({ w, h, seed, shape, color }) / drawBarrier(ctx, sec, st, hits)
 * shape: wall 画面の前に張られた平らな結界 / dome 足元から立ち上がる半球の結界
 * pattern: hex 六角形の膜（波紋も六角形のセルで光る） / ripple なめらかな膜（一点から円い波紋が広がる）
 * color: cyan 青白 / gold 金 / violet 紫 / crimson 赤
 * hits: [{ x, y, t0 }]（x, y は 0..1、t0 は当たった時刻・秒）
 * 透明な背景に描くので、そのまま背景画像の上に重ねられる（画像は加工しない）。
 */
import { rng, clamp, TAU } from './kit.js';

function canvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

export const COLORS = {
  cyan:    { edge: [150, 225, 255], core: [235, 250, 255], fill: [70, 160, 255] },
  gold:    { edge: [255, 205, 120], core: [255, 248, 225], fill: [255, 160, 50] },
  violet:  { edge: [200, 140, 255], core: [245, 230, 255], fill: [130, 60, 230] },
  crimson: { edge: [255, 95, 95],   core: [255, 225, 215], fill: [200, 20, 40] }
};

const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`;

/** 平らな六角形の格子（中心と頂点。中心は画面座標） */
function hexGrid(w, h, R, ox, oy) {
  const cells = [], dx = Math.sqrt(3) * R, dy = 1.5 * R;
  for (let j = -2; j * dy < h + 2 * R; j++) {
    for (let i = -2; i * dx < w + 2 * R; i++) {
      const cx = ox + i * dx + (j & 1 ? dx / 2 : 0), cy = oy + j * dy;
      cells.push({ cx, cy });
    }
  }
  return cells;
}

export function prepareBarrier({ w, h, seed = 1, shape = 'wall', color = 'cyan', pattern = 'hex', style = 'clean', count = 3 }) {
  const u = h / 540, r = rng(seed), C = COLORS[color] || COLORS.cyan;
  const st = { w, h, u, shape, pattern, style, count, C, seed, layer: canvas(w, h), glow: canvas(w, h) };
  if (shape === 'dome') {
    // 半球：地面の線 gy、中心 (w/2, gy)、半径 Rs。格子は「接平面」上に作って球に巻きつける
    st.gy = h * 0.9; st.Rs = h * 0.78; st.cx = w / 2;
    const R = 0.11, A = Math.PI / 2; // 格子の目（ラジアン）
    const g = hexGrid(A * 4.2, A * 2.2, R, -A * 2.1, -A * 2.15);
    st.cells = g.map(c => ({ gx: c.cx, gy: c.cy, R, ph: r() * TAU, base: r() })).filter(c => Math.hypot(c.gx, c.gy) < A + R);
  } else {
    const R = 30 * u;
    st.cells = hexGrid(w, h, R, -R * 0.3, -R * 0.4).map(c => ({ ...c, R, ph: r() * TAU, base: r() }));
  }
  return st;
}

/** dome：接平面の点 (gx, gy)（ラジアン）を半球の画面座標に。見えない側は null */
function domePt(st, gx, gy) {
  const th = Math.hypot(gx, gy);
  if (th > Math.PI / 2 + 1e-6) return null;
  // 天頂を画面の上方向に倒した向きで眺める：球面の点を作り、少し上から見る
  const a = Math.atan2(gy, gx), s = Math.sin(th);
  let X = s * Math.cos(a), Z = s * Math.sin(a), Y = Math.cos(th); // Y：上
  const tilt = 0.22; // 少し見おろす
  const y2 = Y * Math.cos(tilt) - Z * Math.sin(tilt), z2 = Y * Math.sin(tilt) + Z * Math.cos(tilt);
  return { x: st.cx + X * st.Rs, y: st.gy - y2 * st.Rs, z: z2, Y };
}

/** 1つの六角形の頂点（画面座標）と、その場所の情報 */
function cellShape(st, c, push) {
  const pts = [];
  if (st.shape === 'dome') {
    const V = k => { const a0 = k * TAU / 6 + Math.PI / 6; return [c.gx + Math.cos(a0) * c.R * 0.94, c.gy + Math.sin(a0) * c.R * 0.94]; };
    for (let k = 0; k < 6; k++) {
      const A = V(k), B = V(k + 1);
      for (let s = 0; s < 3; s++) { // 辺を分けて、球に沿って曲げる
        const p = domePt(st, A[0] + (B[0] - A[0]) * s / 3, A[1] + (B[1] - A[1]) * s / 3);
        if (!p) return null;
        pts.push(p);
      }
    }
    const m = domePt(st, c.gx, c.gy);
    if (!m || m.Y < 0) return null;
    const rim = Math.hypot(m.x - st.cx, (m.y - st.gy) * 1.0) / st.Rs; // 縁ほど明るい（フレネル）
    return { pts, mx: m.x, my: m.y, rim: clamp(rim) ** 3, front: m.z };
  }
  for (let k = 0; k < 6; k++) {
    const a0 = k * TAU / 6 + Math.PI / 6;
    let x = c.cx + Math.cos(a0) * c.R * 0.94, y = c.cy + Math.sin(a0) * c.R * 0.94;
    if (push) { const q = push(x, y); x = q[0]; y = q[1]; }
    pts.push({ x, y });
  }
  const ex = (c.cx / st.w - 0.5) * 2, ey = (c.cy / st.h - 0.5) * 2;
  return { pts, mx: c.cx, my: c.cy, rim: clamp(Math.max(Math.abs(ex), Math.abs(ey) * 1.05) ** 4), front: 1 };
}

/**
 * ctx：透明なキャンバス（または背景の上）に重ねる。
 * opts.power 0..1（張られる・消えるときの強さ）
 */
export function drawBarrier(ctx, sec, st, hits = [], opts = {}) {
  const { w, h, u, C } = st, L = st.layer, x = L.getContext('2d'), power = opts.power ?? 1, D = opts.loop;
  x.clearRect(0, 0, w, h);
  if (D) hits = hits.concat(hits.map(o => ({ ...o, t0: o.t0 - D }))); // ループ：前の周の波紋が続きとしてつながる
  const sp = v => D ? TAU * Math.max(1, Math.round(v * D / TAU)) / D : v; // ループでは整数回の周回に丸める
  const H = hits.map(o => ({ X: o.x * w, Y: o.y * h, a: sec - o.t0 })).filter(o => o.a >= 0 && o.a < 1.6);
  const push = H.length && st.pattern !== 'ripple' && st.shape !== 'dome' ? (px, py) => {
    let dx = 0, dy = 0;
    for (const o of H) { // 波紋の山で、膜が少し押し広げられる
      const d = Math.hypot(px - o.X, py - o.Y) || 1, ring = o.a * 620 * u, k = Math.exp(-(((d - ring) / (40 * u)) ** 2)) * (1 - o.a / 1.6) * 7 * u;
      dx += (px - o.X) / d * k; dy += (py - o.Y) / d * k;
    }
    return [px + dx, py + dy];
  } : null;
  // セル：ゆっくり流れる明るさのむら＋縁＋波紋
  const flow = (c, m) => 0.5 + 0.5 * Math.sin(m.mx / w * 5.1 - m.my / h * 3.3 + sec * sp(1.7) + c.ph * 0.35) * Math.sin(m.my / h * 4.2 + sec * sp(1.1));
  const shapes = [];
  for (const c of st.pattern === 'ripple' ? [] : st.cells) {
    const m = cellShape(st, c, push);
    if (!m) continue;
    let hit = 0, core = 0;
    for (const o of H) {
      const d = Math.hypot(m.mx - o.X, m.my - o.Y), ring = o.a * 620 * u, fade = (1 - o.a / 1.6) ** 1.5;
      hit += Math.exp(-(((d - ring) / (32 * u)) ** 2)) * fade + Math.exp(-(((d - ring * 0.55) / (22 * u)) ** 2)) * fade * 0.4;
      core += Math.exp(-((d / (60 * u)) ** 2)) * Math.max(0, 1 - o.a / 0.7) ** 1.5;
    }
    const f = flow(c, m);
    const lit = clamp(0.05 + 0.4 * f ** 3 + 0.6 * m.rim + 0.15 * (c.base > 0.95 ? 1 : 0) + hit * 0.9 + core);
    shapes.push({ m, f, lit, hit: clamp(hit + core) });
  }
  // 1) 面：ごく薄く
  for (const s of shapes) {
    x.fillStyle = rgba(C.fill, (0.012 + 0.07 * s.lit * s.lit + 0.22 * s.hit) * power);
    x.beginPath(); s.m.pts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); x.fill();
  }
  // 2) 線
  x.lineJoin = 'round';
  for (const s of shapes) {
    x.strokeStyle = s.hit > 0.35 ? rgba(C.core, (0.35 + 0.6 * s.hit) * power) : rgba(C.edge, (0.05 + 0.6 * s.lit) * power);
    x.lineWidth = (0.9 + 1.4 * s.lit + 1.6 * s.hit) * u;
    x.beginPath(); s.m.pts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); x.stroke();
  }
  // 3) dome：外側の輪郭（フレネルの縁）と地面の光
  if (st.shape === 'dome') {
    const tilt = 0.22;
    const g = x.createRadialGradient(st.cx, st.gy - st.Rs * 0.35, st.Rs * 0.6, st.cx, st.gy - st.Rs * 0.35, st.Rs * 1.08);
    g.addColorStop(0, rgba(C.fill, 0)); g.addColorStop(0.75, rgba(C.fill, 0.05 * power)); g.addColorStop(1, rgba(C.edge, 0));
    x.fillStyle = g; x.beginPath(); x.arc(st.cx, st.gy, st.Rs, Math.PI, 0); x.closePath(); x.fill();
    if (st.pattern === 'ripple') { // 六角形がない分、膜そのものを少し見せる（縁ほど濃い）
      const f = x.createRadialGradient(st.cx, st.gy, st.Rs * 0.2, st.cx, st.gy, st.Rs);
      f.addColorStop(0, rgba(C.fill, 0.04 * power)); f.addColorStop(0.7, rgba(C.fill, 0.1 * power)); f.addColorStop(1, rgba(C.edge, 0.32 * power));
      x.fillStyle = f; x.beginPath(); x.arc(st.cx, st.gy, st.Rs, Math.PI, 0); x.closePath(); x.fill();
    }
    x.strokeStyle = rgba(C.edge, 0.7 * power); x.lineWidth = 2.5 * u; x.beginPath(); x.arc(st.cx, st.gy, st.Rs * 1.0, Math.PI, 0); x.stroke();
    x.strokeStyle = rgba(C.edge, 0.5 * power); x.lineWidth = 2 * u; x.beginPath(); x.ellipse(st.cx, st.gy, st.Rs, st.Rs * Math.sin(tilt), 0, 0, TAU); x.stroke();
    const gg = x.createRadialGradient(st.cx, st.gy, 0, st.cx, st.gy, st.Rs);
    gg.addColorStop(0, rgba(C.fill, 0.0)); gg.addColorStop(0.85, rgba(C.fill, 0.12 * power)); gg.addColorStop(1, rgba(C.edge, 0));
    x.save(); x.translate(st.cx, st.gy); x.scale(1, Math.sin(tilt)); x.translate(-st.cx, -st.gy);
    x.fillStyle = gg; x.beginPath(); x.arc(st.cx, st.gy, st.Rs * 1.05, 0, TAU); x.fill(); x.restore();
  } else {
    // wall：画面の端ほど濃い膜
    const g = x.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    g.addColorStop(0, rgba(C.fill, 0)); g.addColorStop(1, rgba(C.fill, (st.pattern === 'ripple' ? 0.3 : 0.22) * power));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  // 3b) ripple：なめらかな膜と、一点から円く広がる波紋
  if (st.pattern === 'ripple') drawRipples(x, sec, st, H, power);
  // 4) 当たった点：まぶしい芯と光の筋
  for (const o of H) {
    const k = Math.max(0, 1 - o.a / 0.6) ** 1.3;
    if (k <= 0) continue;
    const R = (60 + 90 * (1 - k)) * u, g = x.createRadialGradient(o.X, o.Y, 0, o.X, o.Y, R);
    g.addColorStop(0, rgba([255, 255, 255], 0.95 * k)); g.addColorStop(0.25, rgba(C.core, 0.7 * k)); g.addColorStop(1, rgba(C.edge, 0));
    x.fillStyle = g; x.beginPath(); x.arc(o.X, o.Y, R, 0, TAU); x.fill();
    const rr = rng(Math.floor(o.t0 * 1000) + 7);
    x.strokeStyle = rgba(C.core, 0.6 * k); x.lineWidth = 1.4 * u;
    for (let i = 0; i < 9; i++) { // 電気のような短い筋
      let a = rr() * TAU, px = o.X, py = o.Y; const n = 5, len = (40 + rr() * 80) * u;
      x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < n; s++) { a += (rr() - 0.5) * 0.9; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; x.lineTo(px, py); }
      x.stroke();
    }
  }
  // 5) にじみ（グロー）を足して、線を重ねる
  const G = st.glow, gx = G.getContext('2d');
  ctx.save();
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round(18 * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = 0.8; ctx.drawImage(G, 0, 0);
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round(4 * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = 0.9; ctx.drawImage(G, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(L, 0, 0);
  ctx.restore();
}

/** 円い波紋：何重かの輪が外へ広がりながら薄れる。輪は少しゆらぐ */
function drawRipples(x, sec, st, H, power) {
  const { w, h, u, C } = st;
  // 膜の上をゆっくり流れる、ごく薄い光のすじ（膜があることがわかる程度）
  x.save();
  if (st.shape === 'dome') { x.beginPath(); x.arc(st.cx, st.gy, st.Rs, Math.PI, 0); x.closePath(); x.clip(); }
  for (let i = 0; i < 3; i++) {
    const p = ((sec * 0.12 + i / 3) % 1), yy = (p * 1.6 - 0.3) * h;
    const g = x.createLinearGradient(0, yy - 60 * u, 0, yy + 60 * u);
    g.addColorStop(0, rgba(C.edge, 0)); g.addColorStop(0.5, rgba(C.edge, 0.05 * power)); g.addColorStop(1, rgba(C.edge, 0));
    x.fillStyle = g; x.fillRect(0, yy - 60 * u, w, 120 * u);
  }
  for (const o of H) {
    const sp = 520 * u, gap = 46 * u, life = 1.6, fade = (1 - o.a / life) ** 1.4, front = o.a * sp;
    // 輪の内側：うっすら明るい
    const g = x.createRadialGradient(o.X, o.Y, 0, o.X, o.Y, Math.max(1, front));
    g.addColorStop(0, rgba(C.fill, 0.2 * fade * power)); g.addColorStop(0.85, rgba(C.fill, 0.08 * fade * power)); g.addColorStop(1, rgba(C.fill, 0));
    x.fillStyle = g; x.beginPath(); x.arc(o.X, o.Y, Math.max(1, front), 0, TAU); x.fill();
    const rr = rng(Math.floor(o.t0 * 1000) + 11), ph = [0, 1, 2, 3].map(() => rr() * TAU);
    for (let i = 0; i < 6; i++) {
      const R = front - i * gap * (1 + i * 0.12);
      if (R <= 2 * u) continue;
      const k = fade * (i === 0 ? 1 : 0.62 ** i) * Math.min(1, R / (40 * u));
      const ring = (lw, col, a) => {
        x.strokeStyle = rgba(col, a * k * power); x.lineWidth = lw; x.beginPath();
        for (let s = 0; s <= 72; s++) {
          const t = s / 72 * TAU, wob = 1 + 0.012 * Math.sin(t * 3 + ph[0] + i) + 0.008 * Math.sin(t * 7 + ph[1] - sec * 3);
          const px = o.X + Math.cos(t) * R * wob, py = o.Y + Math.sin(t) * R * wob;
          s ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.stroke();
      };
      for (let j = 16; j >= 1; j--) { // 波の後ろ側：内へ向かってやわらかく尾を引く
        const R0 = R - j * 2 * u; if (R0 <= 0) continue;
        x.save(); x.translate(o.X, o.Y); x.scale(R0 / R, R0 / R); x.translate(-o.X, -o.Y); ring(5 * u * R / R0, C.edge, 0.16 * (1 - j / 17)); x.restore();
      }
      ring(26 * u, C.fill, 0.12); ring(10 * u, C.fill, 0.16);       // 波の厚み
      ring(3.6 * u, C.edge, 0.6);          // 波の山
      ring(1.3 * u, C.core, i === 0 ? 0.95 : 0.5); // 山のいちばん明るい線
    }
  }
  x.restore();
}

/*
 * 中央の白い波紋の結界（TK 2026-12-02）：画面の中央から白い円の波紋がくり返し広がる。
 *   drawPulse(ctx, sec, st)   st は prepareBarrier({ w, h, pattern: 'pulse', style })
 * style: clean 細い輪 / wave やわらかい波（山と谷） / prism 輪のふちに色がにじむ / shock 強い衝撃波の輪＋余波
 *        burst やわらかい波が count 本（2〜3）ひと息に広がる。1.2秒ごと（TK 2026-12-02）
 */
export function drawPulse(ctx, sec, st, opts = {}) {
  const { w, h, u } = st, L = st.layer, x = L.getContext('2d'), power = opts.power ?? 1, style = st.style || 'clean';
  const cx = (opts.cx ?? 0.5) * w, cy = (opts.cy ?? 0.5) * h, maxR = Math.hypot(w, h) * 0.56;
  const slow = style === 'shock' || style === 'burst', P = opts.period ?? (slow ? 1.2 : 0.3), life = opts.life ?? (style === 'shock' ? 1.2 : style === 'burst' ? 1.5 : 2.2);
  const count = style === 'burst' ? (opts.count ?? st.count ?? 3) : 1, dt = 0.13;
  x.clearRect(0, 0, w, h);
  const W = [255, 255, 255], ring = (R, lw, col, a, ph) => {
    if (R <= 0 || a <= 0.002) return;
    x.strokeStyle = rgba(col, a * power); x.lineWidth = lw; x.beginPath();
    for (let s = 0; s <= 96; s++) {
      const t = s / 96 * TAU, wob = 1 + 0.006 * Math.sin(t * 3 + ph) + 0.004 * Math.sin(t * 5 - ph * 2);
      const px = cx + Math.cos(t) * R * wob, py = cy + Math.sin(t) * R * wob;
      s ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
  };
  // 中心：結界の核。ゆっくり脈打つ白い光
  const beat = opts.once ? 0.35 + 0.65 * Math.exp(-sec * 3) : 0.5 + 0.5 * Math.cos(TAU * ((sec % P) / P));
  const core = x.createRadialGradient(cx, cy, 0, cx, cy, (70 + 20 * beat) * u);
  core.addColorStop(0, rgba(W, 0.9 * power)); core.addColorStop(0.2, rgba(W, 0.45 * power)); core.addColorStop(1, rgba(W, 0));
  x.fillStyle = core; x.beginPath(); x.arc(cx, cy, 90 * u, 0, TAU); x.fill();
  // 膜：中央からうっすら白い
  const m = x.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  m.addColorStop(0, rgba(W, 0.1 * power)); m.addColorStop(0.5, rgba(W, 0.04 * power)); m.addColorStop(1, rgba(W, 0.0));
  x.fillStyle = m; x.fillRect(0, 0, w, h);
  // 波紋：P 秒ごとに1本。中央から外へ、遠いほど速く薄く
  const n = opts.once ? Math.floor(sec / P) + 1 : Math.ceil(life / P) + 1, M = opts.loop ? Math.max(1, Math.round(opts.loop / P)) : 8;
  for (let i = 0; i < n; i++) for (let jj = count - 1; jj >= 0; jj--) {
    if (opts.once && i !== Math.floor(sec / P)) continue; // once：最初の1回だけ
    const a = (opts.once ? sec : (sec % P) + i * P) - jj * dt; if (a < 0 || a > life) continue;
    const e = (Math.floor(sec / P) - i) * count + jj, Mc = M * count, p = a / life, R = maxR * (1 - (1 - p) ** 1.6), ph = (((e % Mc) + Mc) % Mc) * 1.7;
    const fade = (1 - p) ** 1.2 * Math.min(1, a / 0.08) * (style === 'burst' ? [1, 0.8, 0.62][jj] ?? 0.5 : 1);
    if (style === 'clean') {
      ring(R, 16 * u, W, 0.1 * fade, ph); ring(R, 5 * u, W, 0.35 * fade, ph); ring(R, 1.8 * u, W, 1 * fade, ph);
    } else if (style === 'wave' || style === 'burst') {
      if (style === 'burst' && opts.flash && jj === 0 && a < 0.25) { const f = x.createRadialGradient(cx, cy, 0, cx, cy, maxR); f.addColorStop(0, rgba(W, 0.5 * (1 - a / 0.25) * power)); f.addColorStop(1, rgba(W, 0)); x.fillStyle = f; x.fillRect(0, 0, w, h); }
      for (let j = 20; j >= 0; j--) ring(R - j * 2.6 * u, 3.4 * u, W, (j === 0 ? 0.6 : 0.32 * (1 - j / 21) ** 1.5) * fade, ph); // 山：外が明るく、内へ尾を引く
      for (let j = 1; j <= 10; j++) ring(R + j * 2.6 * u, 3.4 * u, [0, 0, 0], 0.09 * (1 - j / 11) * fade, ph); // 谷：外側にわずかな影
      ring(R, 1.6 * u, W, 0.85 * fade, ph);
    } else if (style === 'prism') {
      ring(R + 4.5 * u, 3.5 * u, [255, 120, 90], 0.6 * fade, ph); ring(R - 4.5 * u, 3.5 * u, [90, 190, 255], 0.65 * fade, ph);
      ring(R, 10 * u, W, 0.1 * fade, ph); ring(R, 1.8 * u, W, 0.9 * fade, ph);
    } else { // shock
      const thick = (18 + 30 * p) * u;
      for (let j = 12; j >= 0; j--) ring(R - j * thick / 12, thick / 8, W, 0.3 * (1 - j / 13) * fade, ph);
      ring(R, 2.4 * u, W, fade, ph);
      for (let k = 1; k <= 3; k++) ring(R * (1 - 0.14 * k), 1.2 * u, W, 0.4 * fade / k, ph + k);
      if (a < 0.25) { const f = x.createRadialGradient(cx, cy, 0, cx, cy, maxR); f.addColorStop(0, rgba(W, 0.5 * (1 - a / 0.25) * power)); f.addColorStop(1, rgba(W, 0)); x.fillStyle = f; x.fillRect(0, 0, w, h); }
    }
  }
  const G = st.glow, gx = G.getContext('2d');
  ctx.save();
  gx.clearRect(0, 0, w, h); gx.filter = `blur(${Math.round(10 * u)}px)`; gx.drawImage(L, 0, 0); gx.filter = 'none';
  ctx.globalAlpha = 0.9; ctx.drawImage(G, 0, 0); ctx.globalAlpha = 1;
  ctx.drawImage(L, 0, 0);
  ctx.restore();
}

/*
 * 円形のバリア（TK 2026-12-02）：M の波が広がったあと、中央に うっすら白い円形の膜が残る。
 * 膜は中央ほど濃く、同心円を描くように濃いところと薄いところのむらがある。
 *   prepareShield({ w, h, seed, count }) / drawShield(ctx, sec, st, { loop })
 *   loop なし：1回だけ波が広がって膜が張られ、そのまま残る / loop：膜は張られたまま、波が loop 秒ごとに広がる
 */
function shieldTexture(w, h, Rb, seed) {
  const r = rng(seed), c = canvas(w, h), x = c.getContext('2d'), img = x.createImageData(w, h), D = img.data;
  const cx = w / 2, cy = h / 2, ph = Array.from({ length: 8 }, () => r() * TAU), bands = 5.2 + r() * 1.2;
  const x0 = Math.max(0, Math.floor(cx - Rb * 1.3)), x1 = Math.min(w, Math.ceil(cx + Rb * 1.3)), y0 = Math.max(0, Math.floor(cy - Rb * 1.3)), y1 = Math.min(h, Math.ceil(cy + Rb * 1.3));
  for (let y = y0; y < y1; y++) for (let X = x0; X < x1; X++) {
    const dx = X - cx, dy = y - cy, q = Math.hypot(dx, dy) / Rb, an = Math.atan2(dy, dx);
    if (q > 1.3) continue;
    // 角度で少しゆがむ輪（きれいな同心円になりすぎない）
    const warp = 0.06 * Math.sin(an * 2 + ph[0]) + 0.04 * Math.sin(an * 3 + ph[1]) + 0.025 * Math.sin(an * 5 + ph[2]);
    const band = 0.5 + 0.5 * Math.sin((q + warp) * TAU * bands + ph[3]);
    const band2 = 0.5 + 0.5 * Math.sin((q - warp * 0.7) * TAU * bands * 2.3 + ph[4]);
    const ang = 0.78 + 0.22 * Math.sin(an * 2 + ph[5] + q * 3) * Math.sin(an * 3 + ph[6]);
    let a = 0;
    if (q < 1) a = (0.1 + 0.52 * (1 - q) ** 1.4) * (0.28 + 0.57 * band + 0.15 * band2) * ang;
    a += 0.32 * Math.exp(-(((q - 1) / 0.022) ** 2)) * (0.8 + 0.2 * ang); // 縁：細く明るい
    a += 0.1 * Math.exp(-(((q - 1) / 0.09) ** 2));                     // 縁のにじみ
    const o = (y * w + X) * 4; D[o] = D[o + 1] = D[o + 2] = 255; D[o + 3] = Math.min(255, a * 255);
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function prepareShield({ w, h, seed = 1, count = 3, radius = 0.46 }) {
  const st = prepareBarrier({ w, h, seed, pattern: 'pulse', style: 'burst', count });
  st.Rb = h * radius;
  st.tex = [shieldTexture(w, h, st.Rb, seed * 17 + 1), shieldTexture(w, h, st.Rb, seed * 17 + 2)];
  st.mask = canvas(w, h);
  return st;
}

export function drawShield(ctx, sec, st, opts = {}) {
  const { w, h, u, Rb } = st, D = opts.loop, P = D || 1e9, t = D ? sec % D : sec;
  const maxR = Math.hypot(w, h) * 0.56, life = 1.5;
  // 膜が見える半径：最初の波の先頭について広がる（ループでは張られたまま）
  const p = Math.min(1, t / life), front = maxR * (1 - (1 - p) ** 1.6);
  const open = D ? 1 : Math.min(1, front / (Rb * 1.15));
  const k = D ? 0.5 + 0.5 * Math.sin(TAU * t / D) : 0.5 + 0.5 * Math.sin(sec * 1.3);
  const breathe = D ? 0.9 + 0.1 * Math.cos(TAU * t / D) : 0.9 + 0.1 * Math.cos(sec * 2.1);
  const M = st.mask, mx = M.getContext('2d');
  mx.clearRect(0, 0, w, h);
  mx.globalAlpha = 1 - k; mx.drawImage(st.tex[0], 0, 0); mx.globalAlpha = k; mx.drawImage(st.tex[1], 0, 0); mx.globalAlpha = 1;
  if (open < 1) { // 波の先頭より内側だけ見せる
    const R = Math.max(1, front), g = mx.createRadialGradient(w / 2, h / 2, Math.max(0, R - 40 * u), w / 2, h / 2, R);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mx.globalCompositeOperation = 'destination-in'; mx.fillStyle = g; mx.fillRect(0, 0, w, h); mx.globalCompositeOperation = 'source-over';
  }
  ctx.save(); ctx.globalAlpha = (opts.power ?? 1) * breathe * Math.min(1, t / 0.15 + (D ? 1 : 0)); ctx.drawImage(M, 0, 0); ctx.restore();
  drawPulse(ctx, t, st, D ? { loop: D, period: D, flash: true } : { once: true, period: 1e9, flash: true });
}
