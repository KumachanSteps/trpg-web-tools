/*
 * 演出APNGメーカー — 古いフィルム（TK キュー #10、視覚効果）。背景に重ねるだけ（画像は加工しない）。
 *   prepareOldFilm({ w, h, seed, style, duration }) / drawOldFilm(ctx, sec, st)
 * style: sepia セピア / mono 白黒の無声映画 / light 傷とほこりだけ / damaged 傷んだフィルム（光もれ・焼け）
 * 1コマごとに変わるもの（粒子・ほこり・ちらつき）は「コマ番号」で決めるので、同じ時刻はいつも同じ絵になる。
 */
import { rng, clamp } from './kit.js';

function canvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

const STYLES = {
  sepia:   { tint: [112, 74, 34], tintA: 0.26, veil: [236, 214, 170], veilA: 0.07, vig: [40, 24, 10], vigA: 0.62, grain: 0.11, scratches: 2, dust: 10, hairs: 0.5, flicker: 0.05, gate: 0, leak: 0, cue: 0 },
  mono:    { tint: [60, 58, 54], tintA: 0.30, veil: [225, 225, 220], veilA: 0.08, vig: [6, 6, 6], vigA: 0.75, grain: 0.13, scratches: 2, dust: 12, hairs: 0.6, flicker: 0.07, gate: 1, leak: 0, cue: 0 },
  light:   { tint: null, tintA: 0, veil: null, veilA: 0, vig: [20, 14, 8], vigA: 0.25, grain: 0.06, scratches: 2, dust: 8, hairs: 0.4, flicker: 0.02, gate: 0, leak: 0, cue: 0 },
  damaged: { tint: [120, 70, 30], tintA: 0.24, veil: [240, 210, 160], veilA: 0.08, vig: [30, 16, 6], vigA: 0.7, grain: 0.14, scratches: 4, dust: 18, hairs: 0.8, flicker: 0.09, gate: 0, leak: 1, cue: 1 }
};

/** 粒子のタイル（数枚を使い回す） */
function grainTile(seed, S = 256) {
  const r = rng(seed), c = canvas(S, S), x = c.getContext('2d'), img = x.createImageData(S, S), D = img.data;
  for (let i = 0; i < S * S; i++) {
    const v = r() + r() + r() - 1.5, o = i * 4, light = v > 0;
    D[o] = D[o + 1] = D[o + 2] = light ? 255 : 0; D[o + 3] = Math.min(255, Math.abs(v) * 2 * 255);
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** むらのある周辺減光（フィルムの端が焼けたような） */
function vignetteLayer(w, h, col, a, seed) {
  const c = canvas(w, h), x = c.getContext('2d'), r = rng(seed);
  const g = x.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.55, `rgba(${col},${a * 0.35})`); g.addColorStop(1, `rgba(${col},${a})`);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // むら：端にやわらかい濃いしみ
  x.filter = `blur(${Math.round(h * 0.05)}px)`;
  for (let i = 0; i < 14; i++) {
    const t = r(), side = Math.floor(r() * 4), R = (0.06 + r() * 0.12) * h;
    const px = side === 0 ? t * w : side === 1 ? w : side === 2 ? t * w : 0, py = side === 0 ? 0 : side === 1 ? t * h : side === 2 ? h : t * h;
    x.fillStyle = `rgba(${col},${a * (0.25 + r() * 0.35)})`; x.beginPath(); x.arc(px, py, R, 0, Math.PI * 2); x.fill();
  }
  x.filter = 'none';
  return c;
}

/** 角の丸い映写窓（白黒の無声映画用） */
function gateLayer(w, h) {
  const c = canvas(w, h), x = c.getContext('2d'), R = h * 0.09, m = h * 0.012;
  x.fillStyle = '#050505'; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-out'; x.filter = `blur(${Math.max(1, h * 0.006)}px)`;
  x.beginPath(); x.roundRect(m, m, w - 2 * m, h - 2 * m, R); x.fill();
  x.filter = 'none'; x.globalCompositeOperation = 'source-over';
  return c;
}

export function prepareOldFilm({ w, h, seed = 1, style = 'sepia', duration = 3, fps = 12 }) {
  const S = STYLES[style] || STYLES.sepia, u = h / 540;
  return {
    w, h, u, S, seed, duration, fps, style,
    grain: [1, 2, 3, 4, 5, 6].map(i => grainTile(seed * 31 + i)),
    vig: vignetteLayer(w, h, S.vig.join(','), S.vigA, seed * 7 + 1),
    gate: S.gate ? gateLayer(w, h) : null
  };
}

/** 縦の傷：少し揺れながら、上下の一部だけに出る */
function scratch(x, r, w, h, u, light) {
  const x0 = (0.05 + r() * 0.9) * w, y0 = r() < 0.5 ? -10 : r() * h * 0.5, len = (0.4 + r() * 0.8) * h, wd = (0.6 + r() * 1.4) * u;
  x.strokeStyle = light ? `rgba(245,240,225,${0.18 + r() * 0.27})` : `rgba(20,14,8,${0.22 + r() * 0.28})`;
  x.lineWidth = wd; x.beginPath(); x.moveTo(x0, y0);
  let px = x0;
  for (let y = y0; y < y0 + len; y += 18 * u) { px += (r() - 0.5) * 1.6 * u; x.lineTo(px, y); }
  x.stroke();
}

/** ほこり（暗い点・明るい点・ちいさなかたまり）と毛 */
function dust(x, r, w, h, u, n, hairs) {
  for (let i = 0; i < n; i++) {
    const px = r() * w, py = r() * h, s = (0.8 + r() ** 3 * 5) * u, light = r() < 0.3;
    x.fillStyle = light ? `rgba(240,232,212,${0.35 + r() * 0.4})` : `rgba(18,12,6,${0.45 + r() * 0.45})`;
    x.beginPath();
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = s * (0.6 + r() * 0.6); (k ? x.lineTo : x.moveTo).call(x, px + Math.cos(a) * rr, py + Math.sin(a) * rr); }
    x.fill();
  }
  if (r() < hairs) { // 毛：細い曲線
    const px = r() * w, py = r() * h, L = (30 + r() * 70) * u;
    x.strokeStyle = `rgba(14,10,6,${0.5 + r() * 0.3})`; x.lineWidth = 0.9 * u; x.beginPath(); x.moveTo(px, py);
    x.bezierCurveTo(px + (r() - 0.5) * L, py + (r() - 0.5) * L, px + (r() - 0.5) * L, py + (r() - 0.5) * L, px + (r() - 0.5) * L, py + (r() - 0.5) * L);
    x.stroke();
  }
}

export function drawOldFilm(ctx, sec, st) {
  const { w, h, u, S } = st, f = Math.floor(sec * st.fps), r = rng(st.seed * 1000 + f * 7919 + 3);
  const flick = 1 + (r() - 0.5) * 2 * S.flicker;
  // 1) 色あせ：全体に薄く色をかぶせる（セピア・灰）＋明るいもや
  if (S.tint) { ctx.fillStyle = `rgba(${S.tint.join(',')},${S.tintA * flick})`; ctx.fillRect(0, 0, w, h); }
  if (S.veil) { ctx.fillStyle = `rgba(${S.veil.join(',')},${S.veilA * (2 - flick)})`; ctx.fillRect(0, 0, w, h); }
  // 2) ちらつき：明るさがコマごとに少し揺れる
  const fl = (flick - 1);
  ctx.fillStyle = fl > 0 ? `rgba(255,248,230,${fl * 0.8})` : `rgba(0,0,0,${-fl * 1.2})`; ctx.fillRect(0, 0, w, h);
  // 3) 周辺減光（コマごとに少しずれる＝映写のゆれ）
  ctx.globalAlpha = 0.92 + (r() - 0.5) * 0.12; ctx.drawImage(st.vig, (r() - 0.5) * 3 * u, (r() - 0.5) * 3 * u); ctx.globalAlpha = 1;
  // 4) 粒子
  const G = st.grain[f % st.grain.length], ox = Math.floor(r() * 256), oy = Math.floor(r() * 256);
  ctx.globalAlpha = S.grain; const pat = ctx.createPattern(G, 'repeat');
  ctx.save(); ctx.translate(-ox, -oy); ctx.fillStyle = pat; ctx.fillRect(ox, oy, w + 256, h + 256); ctx.restore(); ctx.globalAlpha = 1;
  // 5) 傷とほこり
  // TK 2026-12-02：縦線は少なめに。コマごとの短い傷は出ないコマのほうが多い
  if (r() < S.scratches * 0.12) scratch(ctx, r, w, h, u, r() < 0.6);
  // 長く残る傷（数コマ続く）
  const rr = rng(st.seed * 77 + Math.floor(f / 6));
  if (rr() < 0.3) scratch(ctx, rr, w, h, u, true);
  dust(ctx, r, w, h, u, Math.floor(S.dust * (0.4 + r())), S.hairs);
  // 6) 傷んだフィルム：端からの光もれ、焼け
  if (S.leak) {
    const lr = rng(st.seed * 13 + Math.floor(f / 4)), lx = lr() < 0.5 ? 0 : w, ly = lr() * h, R = (0.3 + lr() * 0.3) * h;
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, R);
    g.addColorStop(0, `rgba(255,170,90,${0.35 + lr() * 0.2})`); g.addColorStop(0.5, 'rgba(255,110,40,0.12)'); g.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
  }
  if (S.cue && (f % 24) < 2) { // 右上の丸い焼け（パンチマーク）
    const cx = w * 0.9, cy = h * 0.12, R = 16 * u;
    const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
    g.addColorStop(0, 'rgba(10,6,3,0.85)'); g.addColorStop(0.75, 'rgba(10,6,3,0.7)'); g.addColorStop(1, 'rgba(10,6,3,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  }
  // 7) 映写窓
  if (st.gate) ctx.drawImage(st.gate, 0, 0);
}
