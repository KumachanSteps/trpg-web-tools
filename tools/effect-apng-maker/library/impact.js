import { rng } from './kit.js';

/*
 * 打撃の衝撃（TK キュー #13 Impact burst、2026-12-03）
 *   prepareImpact({ w, h, seed, style, cx, cy }) → st
 *   drawImpact(ctx, sec, st, { t0, scale }) … sec は秒。t0 で打撃の瞬間をずらせる
 * style：white（白い閃光）/ heavy（重い一撃・橙）/ shock（衝撃波の輪が主役）/ dark（魔の一撃・黒と紫）/ multi（連打）
 */

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a).toFixed(3)})`;
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);

export const IMPACT_LOOKS = {
  white: { core: [255, 255, 255], mid: [215, 235, 255], glow: [150, 195, 255], ring: [235, 245, 255], spark: [255, 250, 235], spikes: 1, ringW: 1, dust: 0 },
  heavy: { core: [255, 250, 225], mid: [255, 190, 90], glow: [255, 110, 30], ring: [255, 215, 160], spark: [255, 200, 110], spikes: 1.25, ringW: 1.6, dust: 1, double: 1 },
  shock: { core: [245, 250, 255], mid: [200, 215, 235], glow: [140, 160, 190], ring: [240, 245, 255], spark: [230, 235, 245], spikes: 0.4, ringW: 2.6, dust: 1.4, double: 1, wake: 1 },
  dark:  { core: [10, 0, 18], mid: [150, 70, 255], glow: [110, 40, 220], ring: [200, 150, 255], spark: [190, 140, 255], spikes: 1, ringW: 1.3, dust: 0, inverse: 1 }
};

function burst(r, w, h, cx, cy, size, look) {
  const u = h / 540, L = IMPACT_LOOKS[look] || IMPACT_LOOKS.white;
  const spikes = []; const ns = Math.round(14 * L.spikes);
  for (let i = 0; i < ns; i++) { const a = (i + r() * 0.8) / ns * Math.PI * 2; spikes.push({ a, len: (0.45 + r() * 0.75) * size, wd: (0.012 + r() * 0.02) * size, d: r() * 0.04 }); }
  const sparks = []; for (let i = 0; i < 26 * (L.spikes + 0.3); i++) { const a = r() * Math.PI * 2, v = (0.6 + r() * 1.6) * size * 2.2; sparks.push({ a, v, life: 0.25 + r() * 0.35, s: (0.8 + r() * 1.6) * u, g: 0 }); }
  const dust = []; for (let i = 0; i < 22 * L.dust; i++) { const a = r() * Math.PI * 2; dust.push({ a, v: (0.5 + r() * 0.7) * size * 1.4, R: (0.05 + r() * 0.08) * size, life: 0.5 + r() * 0.4 }); }
  return { cx, cy, size, L, u, spikes, sparks, dust, rot: r() * Math.PI };
}

export function prepareImpact({ w, h, seed = 1, style = 'white', cx = 0.5, cy = 0.5 }) {
  const r = rng(seed * 97 + 13), size = h * 0.34;
  if (style === 'multi') {
    const pts = [[0.42, 0.42, 0, 0.7], [0.6, 0.55, 0.16, 0.8], [0.47, 0.62, 0.3, 0.65], [0.55, 0.38, 0.44, 1.05]];
    return withEnd({ w, h, hits: pts.map(([x, y, t0, k]) => ({ ...burst(r, w, h, w * x, h * y, size * k, 'white'), t0 })) });
  }
  return withEnd({ w, h, hits: [{ ...burst(r, w, h, w * cx, h * cy, size, style), t0: 0 }] });
}

/** tEnd：すべての光・輪・火花・砂ぼこりが消えきる時刻（秒）。短い長さのときは render 側で時間を縮めて収める */
function withEnd(st) {
  st.tEnd = Math.max(...st.hits.map(b => b.t0 + Math.max(0.55, ...b.sparks.map(p => p.life), ...b.dust.map(p => p.life))));
  return st;
}

function drawHit(x, sec, b) {
  const t = sec; if (t < 0) return;
  const { cx, cy, size, L, u } = b;
  const flash = t < 0.03 ? t / 0.03 : Math.exp(-(t - 0.03) / 0.07);
  // 外側のにじみ
  const gR = size * (0.9 + 0.5 * easeOut(t / 0.2));
  let g = x.createRadialGradient(cx, cy, 0, cx, cy, gR);
  g.addColorStop(0, rgba(L.glow, 0.55 * flash)); g.addColorStop(0.4, rgba(L.glow, 0.18 * flash)); g.addColorStop(1, rgba(L.glow, 0));
  x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(cx - gR, cy - gR, gR * 2, gR * 2);
  // 衝撃波の輪
  const rings = L.double ? [[0, 1], [0.07, 0.75]] : [[0, 1]];
  for (const [d, k] of rings) {
    const tt = t - d; if (tt <= 0) continue;
    const R = size * 1.5 * k * easeOut(tt / 0.45), a = clamp(1 - tt / 0.5) * (L.dust ? 0.9 : 0.8), lw = (3 + 9 * (1 - clamp(tt / 0.5))) * u * L.ringW;
    if (L.wake) { // 輪の内側の空気のゆがみ（明暗の帯）
      x.globalCompositeOperation = 'source-over';
      const wg = x.createRadialGradient(cx, cy, Math.max(0, R - lw * 5), cx, cy, R);
      wg.addColorStop(0, 'rgba(0,0,0,0)'); wg.addColorStop(0.6, `rgba(10,12,18,${(0.22 * a).toFixed(3)})`); wg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = wg; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
    }
    x.globalCompositeOperation = 'lighter';
    for (const [m, al] of [[3.2, 0.18], [1.6, 0.35], [0.6, 0.9]]) { x.strokeStyle = rgba(L.ring, a * al); x.lineWidth = lw * m; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke(); }
  }
  // 砂ぼこりの輪（衝撃で吹き飛ぶ粉）
  x.globalCompositeOperation = 'source-over';
  for (const p of b.dust) {
    const k = clamp(t / p.life); if (k >= 1) continue;
    const dd = p.v * easeOut(k), R = p.R * (1 + 2.2 * k), px = cx + Math.cos(p.a) * dd, py = cy + Math.sin(p.a) * dd * 0.85;
    const dg = x.createRadialGradient(px, py, 0, px, py, R); dg.addColorStop(0, `rgba(185,175,160,${(0.28 * (1 - k)).toFixed(3)})`); dg.addColorStop(1, 'rgba(185,175,160,0)');
    x.fillStyle = dg; x.fillRect(px - R, py - R, R * 2, R * 2);
  }
  // 放射状のトゲ（打撃の閃光）
  const sk = t < 0.02 ? t / 0.02 : Math.exp(-(t - 0.02) / 0.06);
  if (sk > 0.01) {
    x.globalCompositeOperation = L.inverse ? 'source-over' : 'lighter';
    for (const s of b.spikes) {
      const len = s.len * (0.6 + 0.6 * easeOut(t / 0.08)), ca = Math.cos(s.a + b.rot), sa = Math.sin(s.a + b.rot), nx = -sa, ny = ca;
      for (const [m, col, al] of L.inverse ? [[2.2, L.mid, 0.45], [1, L.core, 0.95]] : [[2.6, L.glow, 0.35], [1, L.mid, 0.8], [0.35, L.core, 1]]) {
        const wd = s.wd * m; x.fillStyle = rgba(col, al * sk);
        x.beginPath(); x.moveTo(cx + nx * wd, cy + ny * wd); x.lineTo(cx + ca * len, cy + sa * len); x.lineTo(cx - nx * wd, cy - ny * wd); x.closePath(); x.fill();
      }
    }
  }
  // 中心の閃光
  const cR = size * (0.22 + 0.25 * easeOut(t / 0.1));
  if (L.inverse) { // 黒い芯＋紫の縁
    x.globalCompositeOperation = 'lighter';
    g = x.createRadialGradient(cx, cy, cR * 0.5, cx, cy, cR * 1.6); g.addColorStop(0, rgba(L.mid, 0)); g.addColorStop(0.45, rgba(L.mid, 0.9 * flash)); g.addColorStop(1, rgba(L.glow, 0));
    x.fillStyle = g; x.fillRect(cx - cR * 2, cy - cR * 2, cR * 4, cR * 4);
    x.globalCompositeOperation = 'source-over';
    g = x.createRadialGradient(cx, cy, 0, cx, cy, cR * 0.95); g.addColorStop(0, rgba(L.core, 0.97 * clamp(flash * 1.4))); g.addColorStop(0.75, rgba(L.core, 0.9 * flash)); g.addColorStop(1, rgba(L.core, 0));
    x.fillStyle = g; x.fillRect(cx - cR, cy - cR, cR * 2, cR * 2);
  } else {
    x.globalCompositeOperation = 'lighter';
    g = x.createRadialGradient(cx, cy, 0, cx, cy, cR); g.addColorStop(0, rgba(L.core, flash)); g.addColorStop(0.35, rgba(L.core, 0.85 * flash)); g.addColorStop(0.7, rgba(L.mid, 0.45 * flash)); g.addColorStop(1, rgba(L.mid, 0));
    x.fillStyle = g; x.fillRect(cx - cR, cy - cR, cR * 2, cR * 2);
    // 横に伸びる光の筋
    const fl = cR * 3.2; g = x.createLinearGradient(cx - fl, cy, cx + fl, cy);
    g.addColorStop(0, rgba(L.mid, 0)); g.addColorStop(0.5, rgba(L.core, 0.75 * flash)); g.addColorStop(1, rgba(L.mid, 0));
    x.fillStyle = g; x.fillRect(cx - fl, cy - 2.5 * u, fl * 2, 5 * u);
  }
  // 火花
  x.globalCompositeOperation = 'lighter';
  for (const p of b.sparks) {
    const k = clamp(t / p.life); if (k >= 1 || t <= 0) continue;
    const d0 = p.v * easeOut(k), d1 = p.v * easeOut(Math.max(0, k - 0.08)), ca = Math.cos(p.a), sa = Math.sin(p.a), fall = 120 * u * k * k;
    x.strokeStyle = rgba(L.spark, 0.95 * (1 - k)); x.lineWidth = p.s;
    x.beginPath(); x.moveTo(cx + ca * d1, cy + sa * d1 + fall * 0.8); x.lineTo(cx + ca * d0, cy + sa * d0 + fall); x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
}

export function drawImpact(ctx, sec, st, { t0 = 0 } = {}) {
  for (const b of st.hits) drawHit(ctx, sec - t0 - b.t0, b);
}
