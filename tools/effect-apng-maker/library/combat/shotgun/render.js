// ショットガン（TK 2026-12-16）：BANG の一瞬で、散弾の穴がまとめて空間に打ちこまれる。ひびがのびる動きはなし
// 穴は bullet-holes.js（輪郭線のすっきりした見た目）
// color：'white'＝白い線（暗い背景向け）／'black'＝黒い線（明るい背景向け）。黒のときは閃きを濃い橙で普通に重ねる（明るい背景でも見える）
// shots：'1'＝1発（丸い散らばり 1 つ）、'2'＝2連（二連銃身。2発ぶんが同時に当たり、少し斜めにずれた丸い散らばりが 2 つ）
import { TAU, rng, drawHoles } from '../../bullet-holes.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const T0 = 0.06, HOLD = 1.5, FADE = 0.35;

// 穴の配置（画面の割合 x,y と半径 r＝高さに対する割合）
export function shotgunHoles(n, seed = 1) {
  const r = rng(seed * 977 + n * 31), holes = [];
  // 2発：丸い散らばりが2つ、少し斜めにずれる（左上と右下。少しだけ重なる）
  const centres = n === 2 ? [[0.43, 0.39], [0.57, 0.62]] : [[0.5, 0.5]];
  const per = n === 2 ? 14 : 15;
  for (const [cx, cy] of centres) {
    for (let i = 0, tries = 0; i < per && tries < 2000; tries++) {
      const a = r() * TAU, d = Math.pow(r(), n === 2 ? 0.6 : 0.7) * (n === 2 ? 0.19 : 0.2);
      const x = cx + Math.cos(a) * d * (n === 2 ? 0.5625 : 0.56), y = cy + Math.sin(a) * d * (n === 2 ? 1 : 0.95);
      // 少しは重なってよい（つながる穴もある）
      if (holes.some(h => Math.hypot((h.x - x) * 16 / 9, h.y - y) < 0.052)) continue;
      holes.push({ x, y, r: 0.026 + r() * 0.006, s: Math.floor(r() * 1e6) }); i++;
    }
  }
  return holes;
}

export default {
  setup(P, S) {
    const n = P.shots === '2' ? 2 : 1;
    const holes = shotgunHoles(n);
    return { c: drawHoles(S.w, S.h, holes, P.color), dark: P.color === 'black', holes, tEnd: T0 + HOLD + FADE, cx: 0.5 * S.w, cy: 0.5 * S.h };
  },
  draw(ctx, t, P, st, S) {
    const sec = t * S.duration * Math.max(1, st.tEnd / (S.duration * 0.99)), W = S.w, H = S.h, u = H / 540;
    const a = sec - T0;
    if (a < 0) return;
    // BANG：当たった瞬間に少しだけ大きく、細かく揺れてから止まる
    const pop = 1 + 0.07 * Math.exp(-a * 30), sh = 7 * u * Math.exp(-a * 18);
    const jx = Math.sin(a * 170) * sh, jy = Math.cos(a * 130) * sh;
    const fade = 1 - cl((a - HOLD) / FADE);
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(st.cx + jx, st.cy + jy); ctx.scale(pop, pop); ctx.translate(-st.cx, -st.cy);
    ctx.drawImage(st.c, 0, 0);
    ctx.restore();
    // 当たった瞬間の白い閃き（ごく短い）
    if (a < 0.1) {
      const k = 1 - a / 0.1;
      ctx.save(); ctx.globalCompositeOperation = st.dark ? 'source-over' : 'lighter';
      for (const h of st.holes) {
        const x = h.x * W, y = h.y * H, R = h.r * H * 2.6;
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        if (st.dark) { g.addColorStop(0, `rgba(255,190,80,${0.85 * k})`); g.addColorStop(0.4, `rgba(235,110,20,${0.45 * k})`); g.addColorStop(1, 'rgba(220,90,10,0)'); }
        else { g.addColorStop(0, `rgba(255,250,230,${0.9 * k})`); g.addColorStop(0.4, `rgba(255,210,140,${0.45 * k})`); g.addColorStop(1, 'rgba(255,170,90,0)'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  }
};
