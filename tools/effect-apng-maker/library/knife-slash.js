import { rng } from './kit.js';
// ナイフの素早い斬撃（赤）1〜3本。TK 2026-12-08
// tone：'red'（既定。ナイフの斬撃）／'wind'（かまいたち。TK 2026-12-18：白い斬撃、血の粒なし）
const TONES = {
  red: { glow: 'rgba(255,0,20,0.9)', band: [200, 10, 25], core: [255, 120, 120], lineGlow: 'rgba(255,0,30,1)', line: [230, 20, 40], hi: [255, 225, 225], drop: [210, 15, 30], drops: true },
  wind: { glow: 'rgba(170,215,255,0.9)', band: [205, 230, 250], core: [255, 255, 255], lineGlow: 'rgba(150,200,255,1)', line: [235, 245, 255], hi: [255, 255, 255], drop: null, drops: false }
};
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const eo = t => 1 - Math.pow(1 - cl(t), 3);
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${cl(a).toFixed(3)})`;
const PRE = [ // [x0,y0,x1,y1,bend] 画面比
  [0.78, 0.18, 0.24, 0.80, 0.10],
  [0.22, 0.22, 0.80, 0.76, -0.09],
  [0.90, 0.50, 0.12, 0.42, 0.07],
];
export function prepareKnife({ w, h, seed = 1, count = 3, tone = 'red' }) {
  const r = rng(seed * 17 + 3), u = h / 540, gap = 0.13, SW = 0.07;
  const sl = PRE.slice(0, count).map((p, i) => {
    const [x0, y0, x1, y1, b] = p, A = [x0 * w, y0 * h], B = [x1 * w, y1 * h];
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), n = [-dy / L, dx / L];
    const C = [(A[0] + B[0]) / 2 + n[0] * b * L, (A[1] + B[1]) / 2 + n[1] * b * L];
    const sp = Array.from({ length: 16 }, () => ({ s: 0.2 + r() * 0.7, v: (80 + r() * 260) * u, o: (r() - 0.5) * 0.9, sz: (1.5 + r() * 3) * u }));
    return { A, B, C, n, L, t0: i * gap, sw: SW, W: (10 + 3 * (i === 0)) * u, sp };
  });
  return { w, h, u, sl, pal: TONES[tone] || TONES.red, hold: (count - 1) * gap + SW + 0.12, tEnd: (count - 1) * gap + 0.6 };
}
const P = (s, q) => { const a = 1 - q; return [a * a * s.A[0] + 2 * a * q * s.C[0] + q * q * s.B[0], a * a * s.A[1] + 2 * a * q * s.C[1] + q * q * s.B[1]]; };
function band(ctx, s, q0, q1, W, taper) {
  const N = 40, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const q = q0 + (q1 - q0) * i / N, p = P(s, q), p2 = P(s, Math.min(1, q + 0.01)), p1 = P(s, Math.max(0, q - 0.01));
    const tx = p2[0] - p1[0], ty = p2[1] - p1[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
    const k = i / N, wd = W * Math.pow(Math.sin(Math.PI * k), taper) * (0.35 + 0.65 * k); // 頭側が太い三日月
    top.push([p[0] + nx * wd, p[1] + ny * wd]); bot.push([p[0] - nx * wd * 0.35, p[1] - ny * wd * 0.35]);
  }
  ctx.beginPath(); top.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); bot.reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill();
}
export function drawKnife(ctx, t, st) {
  const { u } = st, T = st.pal || TONES.red;
  for (const s of st.sl) {
    const a = t - s.t0; if (a < 0) continue;
    const head = eo(a / s.sw), tail = cl(eo((a - 0.02) / (s.sw * 1.3)) * 0.85 + cl((a - s.sw) / 0.12) * 0.15);
    const swing = a < s.sw + 0.04 ? 1 : 0;
    // 振りの残光（太い赤）
    if (swing || a < s.sw + 0.16) {
      const f = a < s.sw ? 1 : 1 - cl((a - s.sw) / 0.16);
      const q0 = Math.max(0, head - 0.55);
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = T.glow; ctx.shadowBlur = 24 * u;
      ctx.fillStyle = rgba(T.band, 0.75 * f); band(ctx, s, q0, head, s.W * 2.2, 0.8); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(T.core, 0.9 * f); band(ctx, s, Math.max(0, head - 0.3), head, s.W * 0.9, 0.8); ctx.restore();
    }
    // 切り口の線（残って消える）
    const lf = 1 - cl((t - st.hold) / 0.3);
    if (lf > 0 && head > 0.02) {
      const q1 = head, q0 = Math.min(q1, tail * 0.25 * cl(1 - (a - s.sw) / 0.1) + cl((t - st.hold) / 0.3) * 0.6);
      ctx.save(); ctx.shadowColor = T.lineGlow; ctx.shadowBlur = 14 * u;
      ctx.fillStyle = rgba(T.line, lf); band(ctx, s, q0, q1, 6 * u, 0.6);
      ctx.globalCompositeOperation = 'lighter'; ctx.shadowBlur = 0; ctx.fillStyle = rgba(T.hi, lf); band(ctx, s, q0, q1, 2 * u, 0.6); ctx.restore();
    }
    // 赤い飛沫の粒
    const e = a - s.sw * 0.4;
    if (T.drops && e > 0 && e < 0.45) for (const p of s.sp) {
      if (p.s > head) continue; const o = P(s, p.s), k = eo(e / 0.4), dl = 1 - cl(e / 0.45);
      const dx = (s.B[0] - s.A[0]) / s.L, dy = (s.B[1] - s.A[1]) / s.L;
      const x = o[0] + (dx * 0.6 + s.n[0] * p.o) * p.v * k, y = o[1] + (dy * 0.6 + s.n[1] * p.o) * p.v * k + 60 * u * e * e * 4;
      ctx.fillStyle = rgba(T.drop, 0.9 * dl); ctx.beginPath(); ctx.arc(x, y, p.sz * (0.5 + 0.5 * dl), 0, 7); ctx.fill();
    }
  }
}
