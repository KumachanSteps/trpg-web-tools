// サブマシンガン（TK 2026-12-16）：曳光弾は描かず、当たったところに火花が散って弾痕が1つずつ空間に残る
// 穴は bullet-sketch.js（手描きのペン画ふう：ざらついた縁、円いひび、短い放射状のひび。TK の参考画像に寄せた）
// mode：'burst'＝3点バースト（3発が斜めに並ぶ）／'auto'＝約10発の連射（反動で左下から右上へ少しずつずれる）
// color：'white'＝黒い穴＋白い線（暗い背景向け）／'black'＝黒い穴＋黒い線（明るい背景向け）
import { TAU, rng } from '../../bullet-holes.js';
import { drawSketchHole } from '../../bullet-sketch.js';
const LOOK = {
  white: { col: '#f4f4f2', under: 'rgba(0,0,0,0.35)' },
  black: { col: '#141416', under: 'rgba(255,255,255,0.5)' }
};
// 当たった数ぶんの穴を一枚に描く（線を全部描いてから穴を重ねる＝ほかの穴のひびが穴の中を横切らない）
function drawSketchLayer(W, H, holes, look) {
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d'), lw = 1.2 * H / 540;
  for (const h of holes) drawSketchHole(x, h.x * W, h.y * H, h.r * H, h.s, { ...look, lw, part: 'lines' });
  for (const h of holes) drawSketchHole(x, h.x * W, h.y * H, h.r * H, h.s, { ...look, lw, part: 'hole' });
  return c;
}
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const T0 = 0.06, RATE = 0.075, HOLD = 1.3, FADE = 0.35, SPARK = 0.3;

export function smgHoles(mode, seed = 1) {
  const r = rng(seed * 613 + (mode === 'auto' ? 7 : 3)), holes = [];
  const spark = () => Array.from({ length: 11 }, () => [r() * TAU, 0.45 + r() * 0.8, r()]);
  if (mode !== 'auto') {
    // 3点バースト：静止画で TK が確認した並び
    [[0.40, 0.60, 1], [0.51, 0.47, 2], [0.61, 0.36, 3]].forEach(([x, y, s], i) => holes.push({ x, y, r: 0.042, s, t: T0 + i * RATE, sp: spark() }));
    return holes;
  }
  const n = 10;
  for (let i = 0, tries = 0; i < n && tries < 4000; tries++) {
    const k = i / (n - 1), x = 0.27 + 0.46 * k + (r() - 0.5) * 0.07, y = 0.68 - 0.36 * k + (r() - 0.5) * 0.14;
    if (holes.some(h => Math.hypot((h.x - x) * 16 / 9, h.y - y) < 0.1)) continue;
    holes.push({ x, y, r: 0.034 + r() * 0.006, s: 10 + i, t: T0 + i * RATE, sp: spark() });
    i++;
  }
  return holes;
}

export default {
  setup(P, S) {
    const holes = smgHoles(P.mode === 'auto' ? 'auto' : 'burst');
    const look = LOOK[P.color] || LOOK.white;
    // 当たった数ごとの絵を先に作っておく
    const layers = holes.map((_, i) => drawSketchLayer(S.w, S.h, holes.slice(0, i + 1), look));
    const last = holes[holes.length - 1].t;
    return { holes, layers, last, tEnd: last + HOLD + FADE, dark: P.color === 'black' };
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
    // 黒い線（明るい背景）のときは、光を足す重ね方では見えないので、濃い橙を普通に重ねる
    const D = st.dark;
    ctx.save(); ctx.globalCompositeOperation = D ? 'source-over' : 'lighter'; ctx.lineCap = 'round';
    for (const h of st.holes) {
      const a = sec - h.t; if (a < 0 || a > SPARK) continue;
      const x = h.x * W, y = h.y * H, R = h.r * H * 0.75;
      if (a < 0.09) {
        const q = 1 - a / 0.09, G = R * 3.2;
        const g = ctx.createRadialGradient(x, y, 0, x, y, G);
        if (D) { g.addColorStop(0, `rgba(255,200,90,${q})`); g.addColorStop(0.3, `rgba(240,120,25,${0.7 * q})`); g.addColorStop(1, 'rgba(220,90,10,0)'); }
        else { g.addColorStop(0, `rgba(255,252,235,${q})`); g.addColorStop(0.3, `rgba(255,205,120,${0.6 * q})`); g.addColorStop(1, 'rgba(255,150,60,0)'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, G, 0, TAU); ctx.fill();
        // 十字の短い光
        ctx.strokeStyle = D ? `rgba(235,105,15,${0.9 * q})` : `rgba(255,245,210,${0.85 * q})`; ctx.lineWidth = 2 * u;
        const L = R * 3.4 * (0.6 + 0.4 * q), a0 = h.sp[0][0];
        for (let j = 0; j < 4; j++) { const th = a0 + j * Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(th) * R * 0.6, y + Math.sin(th) * R * 0.6); ctx.lineTo(x + Math.cos(th) * L, y + Math.sin(th) * L); ctx.stroke(); }
      }
      const q = 1 - a / SPARK;
      for (const [th, sp, w] of h.sp) {
        const d0 = R * 0.8 + a * 420 * u * sp, d1 = d0 + (10 + 14 * q) * u * sp, gy = a * a * 600 * u;
        ctx.strokeStyle = D ? `rgba(${225 + 25 * w | 0},${95 + 50 * w | 0},${10 + 20 * w | 0},${q})` : `rgba(255,${190 + 50 * w | 0},${110 + 80 * w | 0},${q})`; ctx.lineWidth = (1.2 + 1.2 * w) * u;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(th) * d0, y + Math.sin(th) * d0 + gy * 0.6); ctx.lineTo(x + Math.cos(th) * d1, y + Math.sin(th) * d1 + gy); ctx.stroke();
      }
    }
    ctx.restore();
  }
};
