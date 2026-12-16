import { rng } from './kit.js';
// 槍の突き（正面）：画面中央へ突き込み、赤い衝撃が広がる。TK 2026-12-08
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const eo = t => 1 - Math.pow(1 - cl(t), 3);
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${cl(a).toFixed(3)})`;
export function prepareSpear({ w, h, seed = 1, drops: dropsOn = false }) {
  const r = rng(seed * 13 + 5), u = h / 540, R = Math.hypot(w, h) / 2;
  const lines = Array.from({ length: 70 }, () => ({ a: r() * Math.PI * 2, r0: 0.35 + r() * 0.5, l: 0.15 + r() * 0.35, wd: (1 + r() * 2.5) * u, d: r() * 0.05 }));
  const spikes = Array.from({ length: 16 }, (_, i) => ({ a: i / 16 * Math.PI * 2 + (r() - 0.5) * 0.25, L: (0.22 + r() * 0.45), wd: (0.025 + r() * 0.035) }));
  const drops = Array.from({ length: 34 }, () => ({ a: r() * Math.PI * 2, v: (0.2 + r() * 0.6) * R, s: (1.5 + r() * 3.5) * u, d: r() * 0.04 }));
  return { w, h, u, R, c: [w / 2, h / 2], lines, spikes, drops, dropsOn, T: 0.12, tEnd: 0.9 };
}
export function drawSpear(ctx, t, st) {
  const { u, R, T } = st, [cx, cy] = st.c, s = t - T;
  ctx.save();
  // 1) 突き込み：周囲から中央へ集まる速度線（赤黒）
  if (t > 0 && t < T + 0.12) {
    const k = eo(t / T), f = t < T ? 1 : 1 - (t - T) / 0.12;
    for (const l of st.lines) {
      if (t < l.d) continue;
      const r1 = R * (l.r0 + 0.4) * (1 - 0.7 * k), r0 = Math.max(R * 0.06, r1 - R * l.l);
      const x0 = cx + Math.cos(l.a) * r0, y0 = cy + Math.sin(l.a) * r0, x1 = cx + Math.cos(l.a) * r1, y1 = cy + Math.sin(l.a) * r1;
      const g = ctx.createLinearGradient(x1, y1, x0, y0); g.addColorStop(0, rgba([120, 0, 10], 0)); g.addColorStop(1, rgba([230, 40, 50], 0.8 * f));
      ctx.strokeStyle = g; ctx.lineWidth = l.wd; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x0, y0); ctx.stroke();
    }
    // 迫ってくる穂先（菱形のシルエットが中央で急拡大）
    if (t < T) {
      const sz = (8 + 150 * Math.pow(t / T, 2.2)) * u;
      ctx.save(); ctx.translate(cx, cy); ctx.shadowColor = 'rgba(255,60,60,0.9)'; ctx.shadowBlur = 18 * u;
      ctx.fillStyle = 'rgba(70,60,62,0.97)'; ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.32, 0); ctx.lineTo(0, sz); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(25,18,20,0.97)'; ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(-sz * 0.32, 0); ctx.lineTo(0, sz); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,200,200,0.9)'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(0, sz); ctx.stroke();
      ctx.restore();
    }
  }
  if (s > 0) {
    // 2) 画面全体の赤いフラッシュとビネット
    const fl = Math.exp(-s / 0.06);
    ctx.fillStyle = rgba([255, 40, 40], 0.25 * fl); ctx.fillRect(0, 0, st.w, st.h);
    const vf = 1 - cl((s - 0.25) / 0.45), vg = ctx.createRadialGradient(cx, cy, R * 0.35, cx, cy, R * 1.05);
    vg.addColorStop(0, rgba([120, 0, 0], 0)); vg.addColorStop(1, rgba([110, 0, 5], 0.55 * vf)); ctx.fillStyle = vg; ctx.fillRect(0, 0, st.w, st.h);
    // 3) 中心から放射する赤い棘
    const gk = eo(s / 0.1), sf = 1 - cl((s - 0.12) / 0.35);
    ctx.save(); ctx.translate(cx, cy);
    for (const p of st.spikes) {
      const L = p.L * R * gk, wd = p.wd;
      ctx.save(); ctx.rotate(p.a); ctx.shadowColor = 'rgba(255,0,20,1)'; ctx.shadowBlur = 16 * u;
      ctx.fillStyle = rgba([215, 15, 30], 0.95 * sf);
      ctx.beginPath(); ctx.moveTo(0, -L * wd); ctx.lineTo(L, 0); ctx.lineTo(0, L * wd); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba([255, 170, 170], 0.7 * sf);
      ctx.beginPath(); ctx.moveTo(0, -L * wd * 0.3); ctx.lineTo(L * 0.7, 0); ctx.lineTo(0, L * wd * 0.3); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // 4) 広がる赤い衝撃リング（2重）
    for (let i = 0; i < 2; i++) {
      const si = s - i * 0.06; if (si <= 0) continue;
      const rr = R * (0.08 + 0.85 * eo(si / 0.4)), a = 1 - cl(si / 0.4);
      ctx.strokeStyle = rgba([230, 30, 40], 0.85 * a); ctx.lineWidth = (8 - i * 4) * u * a + 1;
      ctx.shadowColor = 'rgba(255,0,20,1)'; ctx.shadowBlur = 20 * u; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 7); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // 5) 中心の刺さった傷（暗い穴＋白熱の芯）
    const hf = 1 - cl((s - 0.3) / 0.4);
    const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, 60 * u); hg.addColorStop(0, rgba([20, 0, 0], 0.9 * hf)); hg.addColorStop(1, rgba([60, 0, 0], 0));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 60 * u, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 140 * u); cg.addColorStop(0, rgba([255, 230, 230], fl)); cg.addColorStop(0.3, rgba([255, 40, 50], 0.8 * fl)); cg.addColorStop(1, rgba([255, 0, 0], 0));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 140 * u, 0, 7); ctx.fill();
    ctx.restore();
    // 6) 手前へ飛び散る赤い飛沫
    if (st.dropsOn) for (const p of st.drops) {
      const e = s - p.d; if (e <= 0) continue;
      const k = eo(e / 0.5), a = 1 - cl((e - 0.2) / 0.4), rr = p.v * k, sz = p.s * (1 + 2 * k);
      ctx.fillStyle = rgba([190, 10, 25], 0.9 * a); ctx.beginPath(); ctx.ellipse(cx + Math.cos(p.a) * rr, cy + Math.sin(p.a) * rr, sz * 1.6, sz, p.a, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
