// サブマシンガン（TK 2026-12-16）：曳光弾は描かず、当たったところに火花が散って弾痕が1つずつ空間に残る
// 穴は bullet-holes.js（ショットガンと同じ輪郭線の見た目）
// mode：'burst'＝3点バースト（短い間隔で3発、ほぼ同じ場所）／'auto'＝約10発の連射（反動で左下から右上へ少しずつずれる）
import { TAU, rng, drawHoles } from '../../bullet-holes.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const T0 = 0.06, RATE = 0.075, HOLD = 1.3, FADE = 0.35, SPARK = 0.3;

export function smgHoles(mode, seed = 1) {
  const r = rng(seed * 613 + (mode === 'auto' ? 7 : 3)), holes = [];
  const n = mode === 'auto' ? 10 : 3;
  for (let i = 0, tries = 0; i < n && tries < 2000; tries++) {
    let x, y;
    if (mode === 'auto') { const k = i / (n - 1); x = 0.33 + 0.34 * k + (r() - 0.5) * 0.06; y = 0.64 - 0.28 * k + (r() - 0.5) * 0.12; }
    else { x = 0.47 + i * 0.035 + (r() - 0.5) * 0.03; y = 0.53 - i * 0.04 + (r() - 0.5) * 0.04; }
    if (holes.some(h => Math.hypot((h.x - x) * 16 / 9, h.y - y) < 0.06)) continue;
    holes.push({ x, y, r: 0.027 + r() * 0.005, s: Math.floor(r() * 1e6), t: T0 + i * RATE, sp: Array.from({ length: 11 }, () => [r() * TAU, 0.45 + r() * 0.8, r()]) });
    i++;
  }
  return holes;
}

export default {
  setup(P, S) {
    const holes = smgHoles(P.mode === 'auto' ? 'auto' : 'burst');
    // 当たった数ごとの絵を先に作っておく（重なった輪郭がきれいにつながるように、毎回まとめて描く）
    const layers = holes.map((_, i) => drawHoles(S.w, S.h, holes.slice(0, i + 1)));
    const last = holes[holes.length - 1].t;
    return { holes, layers, last, tEnd: last + HOLD + FADE };
  },
  draw(ctx, t, P, st, S) {
    const sec = t * S.duration * Math.max(1, st.tEnd / (S.duration * 0.99)), W = S.w, H = S.h, u = H / 540;
    let k = -1; st.holes.forEach((h, i) => { if (sec >= h.t) k = i; });
    if (k < 0) return;
    const fade = 1 - cl((sec - st.last - HOLD) / FADE);
    if (fade <= 0) return;
    // 撃っている間は画面が細かく揺れる
    let sh = 0; for (const h of st.holes) { const a = sec - h.t; if (a >= 0) sh += Math.exp(-a * 22); }
    sh = Math.min(1.3, sh) * 4 * u;
    ctx.save(); ctx.globalAlpha = fade; ctx.drawImage(st.layers[k], Math.sin(sec * 170) * sh, Math.cos(sec * 130) * sh); ctx.restore();
    // 火花：当たった瞬間の閃光と、四方へ飛んで少し落ちる細い火花
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const h of st.holes) {
      const a = sec - h.t; if (a < 0 || a > SPARK) continue;
      const x = h.x * W, y = h.y * H, R = h.r * H;
      if (a < 0.09) {
        const q = 1 - a / 0.09, G = R * 3.2;
        const g = ctx.createRadialGradient(x, y, 0, x, y, G);
        g.addColorStop(0, `rgba(255,252,235,${q})`); g.addColorStop(0.3, `rgba(255,205,120,${0.6 * q})`); g.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, G, 0, TAU); ctx.fill();
        // 十字の短い光
        ctx.strokeStyle = `rgba(255,245,210,${0.85 * q})`; ctx.lineWidth = 2 * u;
        const L = R * 3.4 * (0.6 + 0.4 * q), a0 = h.sp[0][0];
        for (let j = 0; j < 4; j++) { const th = a0 + j * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(th) * R * 0.6, y + Math.sin(th) * R * 0.6); ctx.lineTo(x + Math.cos(th) * L, y + Math.sin(th) * L); ctx.stroke(); }
      }
      const q = 1 - a / SPARK;
      for (const [th, sp, w] of h.sp) {
        const d0 = R * 0.8 + a * 420 * u * sp, d1 = d0 + (10 + 14 * q) * u * sp, gy = a * a * 600 * u;
        ctx.strokeStyle = `rgba(255,${190 + 50 * w | 0},${110 + 80 * w | 0},${q})`; ctx.lineWidth = (1.2 + 1.2 * w) * u;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(th) * d0, y + Math.sin(th) * d0 + gy * 0.6); ctx.lineTo(x + Math.cos(th) * d1, y + Math.sin(th) * d1 + gy); ctx.stroke();
      }
    }
    ctx.restore();
  }
};
