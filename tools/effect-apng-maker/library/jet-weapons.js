// 戦闘機の機銃・ミサイル（TK 2026-12-15）。HUD なしで、操縦席から画面の中央（遠く）に向けて撃つ
// prepareGuns / drawGuns：左右の翼の機銃から曳光弾が中央へ吸い込まれ、着弾の火花
// prepareMissile / drawMissile：右下からミサイルが煙を引いて中央へ飛び、爆発（explosion-screen.js）
import { prepareExplosion, drawExplosion } from './explosion-screen.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// 遠ざかるほど画面上では遅くなる（奥行きの見え方）
const depth = t => 1 - Math.pow(1 - cl(t), 2.6);

/* ---------- 機銃 ---------- */
export function prepareGuns({ w, h, seed = 1, burst = 1.0, rate = 0.055, fly = 0.24 }) {
  const r = rng(seed * 131 + 7), u = h / 540, cx = w / 2, cy = h * 0.48;
  const guns = [[w * 0.2, h * 1.06], [w * 0.8, h * 1.06]];
  const shots = [];
  for (let t = 0, i = 0; t < burst; t += rate, i++) {
    const g = i % 2, [ox, oy] = guns[g];
    const a = r() * TAU, d = Math.sqrt(r()) * 34 * u;
    shots.push({ t0: t, g, ox, oy, tx: cx + Math.cos(a) * d, ty: cy + Math.sin(a) * d * 0.7, tracer: true, sp: Array.from({ length: 5 }, () => [r() * TAU, 0.5 + r()]) });
  }
  return { w, h, u, cx, cy, guns, shots, fly, burst, tEnd: burst + fly + 0.35 };
}
export function drawGuns(ctx, sec, st) {
  const { u, shots, fly } = st;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const s of shots) {
    const age = sec - s.t0; if (age < 0) continue;
    // 銃口の光（画面の下の端から少しのぞく）
    if (age < 0.045) {
      const k = 1 - age / 0.045, R = (70 + 30 * s.sp[0][1]) * u * k;
      const g = ctx.createRadialGradient(s.ox, s.oy - 30 * u, 0, s.ox, s.oy - 30 * u, R * 1.6);
      g.addColorStop(0, `rgba(255,250,220,${0.95 * k})`); g.addColorStop(0.3, `rgba(255,190,80,${0.7 * k})`); g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.ox, s.oy - 30 * u, R * 1.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,235,170,${0.8 * k})`; ctx.lineWidth = 4 * u;
      for (const [a, l] of s.sp) { const aa = -Math.PI / 2 + (a / TAU - 0.5) * 2.2; ctx.beginPath(); ctx.moveTo(s.ox, s.oy - 30 * u); ctx.lineTo(s.ox + Math.cos(aa) * R * l * 1.4, s.oy - 30 * u + Math.sin(aa) * R * l * 1.4); ctx.stroke(); }
    }
    // 曳光弾：頭と尾を奥行きのカーブで動かす。近いほど太く長い
    const ta = age / fly;
    if (ta < 1 && s.tracer) {
      const p1 = depth(ta), p0 = depth(Math.max(0, ta - 0.24));
      const x1 = s.ox + (s.tx - s.ox) * p1, y1 = s.oy + (s.ty - s.oy) * p1, x0 = s.ox + (s.tx - s.ox) * p0, y0 = s.oy + (s.ty - s.oy) * p0;
      const wd = (1.8 + 11 * Math.pow(1 - p1, 1.5)) * u;
      ctx.strokeStyle = 'rgba(255,140,40,0.45)'; ctx.lineWidth = wd * 3.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(255,150,50,0)'); g.addColorStop(0.6, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(255,255,230,1)');
      ctx.strokeStyle = g; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    // 着弾：小さな閃光と火花
    const hi = age - fly;
    if (hi >= 0 && hi < 0.16) {
      const k = 1 - hi / 0.16, R = 16 * u * (0.6 + 0.4 * s.sp[1][1]);
      const g = ctx.createRadialGradient(s.tx, s.ty, 0, s.tx, s.ty, R * 2);
      g.addColorStop(0, `rgba(255,250,215,${k})`); g.addColorStop(0.35, `rgba(255,180,70,${0.7 * k})`); g.addColorStop(1, 'rgba(255,100,20,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.tx, s.ty, R * 2, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,220,140,${k})`; ctx.lineWidth = 1.6 * u;
      for (const [a, l] of s.sp) { const d0 = R * 0.4 + hi * 160 * u * l, d1 = d0 + 9 * u * l; ctx.beginPath(); ctx.moveTo(s.tx + Math.cos(a) * d0, s.ty + Math.sin(a) * d0 + hi * hi * 300 * u); ctx.lineTo(s.tx + Math.cos(a) * d1, s.ty + Math.sin(a) * d1 + hi * hi * 300 * u); ctx.stroke(); }
    }
  }
  // 撃っている間、中央に着弾の明かりがちらつく
  const on = cl(sec / 0.3) * cl((st.burst + st.fly + 0.15 - sec) / 0.2);
  if (sec > st.fly && on > 0) {
    const fl = 0.55 + 0.45 * Math.sin(sec * 90) * Math.sin(sec * 53), R = 70 * u;
    const g = ctx.createRadialGradient(st.cx, st.cy, 0, st.cx, st.cy, R);
    g.addColorStop(0, `rgba(255,190,90,${0.35 * on * fl})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(st.cx, st.cy, R, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------- ミサイル ---------- */
export function prepareMissile({ w, h, seed = 1, fly = 0.9, side = 1 }) {
  const u = h / 540, cx = w / 2, cy = h * 0.48;
  const P0 = [w * (0.5 + 0.24 * side), h * 1.12], P1 = [w * (0.5 + 0.2 * side), h * 0.62], P2 = [cx, cy];
  const ex = prepareExplosion({ w, h, seed, x: 0.5, y: 0.48, size: 0.3, debris: 0.8, sparks: 1, smoke: 1, delay: fly });
  return { w, h, u, cx, cy, P0, P1, P2, fly, ex, seed, tEnd: fly + 2.0 };
}
function bez(st, s) { const { P0, P1, P2 } = st, a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s; return [P0[0] * a + P1[0] * b + P2[0] * c, P0[1] * a + P1[1] * b + P2[1] * c]; }
const mS = t => 1 - Math.pow(1 - cl(t), 1.7); // 進み具合 → 経路上の位置
export function drawMissile(ctx, sec, st) {
  const { u, fly } = st;
  // 煙の尾：飛んだ道のりに沿って、時間ごとに置いた煙のかたまり（あとから広がって薄れる）
  const rr = rng(st.seed * 71 + 5);
  ctx.save();
  for (let ti = 0.02; ti < Math.min(sec, fly); ti += 0.012) {
    const age = sec - ti, s = mS(ti / fly), [x, y] = bez(st, s), sc = 1 - s * 0.93;
    const jx = (rr() - 0.5) * 10 * u * sc, jy = (rr() - 0.5) * 10 * u * sc;
    const vr = 0.7 + rr() * 0.6, R = (8 + 26 * sc) * u * vr * (1 + age * 1.3), a = 0.42 * (0.75 + rr() * 0.4) * Math.exp(-age / 0.8) * cl(age / 0.05 + 0.3);
    if (a < 0.01) continue;
    const g = ctx.createRadialGradient(x + jx, y + jy, 0, x + jx, y + jy, R);
    g.addColorStop(0, `rgba(225,225,228,${a})`); g.addColorStop(0.6, `rgba(190,190,196,${a * 0.5})`); g.addColorStop(1, 'rgba(170,170,176,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + jx, y + jy, R, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // 発射の光（画面の下の端）
  if (sec < 0.18) {
    const k = 1 - sec / 0.18, [x, y] = st.P0, R = 150 * u;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y - 40 * u, 0, x, y - 40 * u, R); g.addColorStop(0, `rgba(255,245,210,${k})`); g.addColorStop(0.4, `rgba(255,170,70,${0.6 * k})`); g.addColorStop(1, 'rgba(255,100,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 40 * u, R, 0, TAU); ctx.fill(); ctx.restore();
  }
  // ミサイル本体と噴射の炎
  if (sec < fly) {
    const s = mS(sec / fly), [x, y] = bez(st, s), [xa, ya] = bez(st, Math.max(0, s - 0.02)), ang = Math.atan2(y - ya, x - xa);
    const sc = Math.pow(1 - s, 1.4) * 0.97 + 0.03, L = 150 * u * sc, Wd = 13 * u * sc;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    // 炎（後ろ）
    ctx.globalCompositeOperation = 'lighter';
    const fl = 0.85 + 0.15 * Math.sin(sec * 120);
    const fg = ctx.createRadialGradient(-L * 0.5, 0, 0, -L * 0.5, 0, L * 0.7 * fl); fg.addColorStop(0, 'rgba(255,255,240,1)'); fg.addColorStop(0.25, 'rgba(255,210,120,0.9)'); fg.addColorStop(1, 'rgba(255,110,30,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(-L * 0.62, 0, L * 0.45 * fl, Wd * 1.5, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // 胴体（灰色の円筒、先が丸い）＋尾翼
    const bg = ctx.createLinearGradient(0, -Wd, 0, Wd); bg.addColorStop(0, '#d8dbe0'); bg.addColorStop(0.45, '#9aa0a8'); bg.addColorStop(1, '#3c4047');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-L * 0.5, -Wd * 0.5); ctx.lineTo(L * 0.32, -Wd * 0.5); ctx.quadraticCurveTo(L * 0.5, -Wd * 0.45, L * 0.52, 0); ctx.quadraticCurveTo(L * 0.5, Wd * 0.45, L * 0.32, Wd * 0.5); ctx.lineTo(-L * 0.5, Wd * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a5f67';
    for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-L * 0.5, sy * Wd * 0.5); ctx.lineTo(-L * 0.42, sy * Wd * 1.25); ctx.lineTo(-L * 0.3, sy * Wd * 1.25); ctx.lineTo(-L * 0.22, sy * Wd * 0.5); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  // 命中：白い閃光 → 爆発
  const hi = sec - fly;
  if (hi >= 0) {
    drawExplosion(ctx, sec, st.ex);
    if (hi < 0.25) {
      const k = 1 - hi / 0.25, R = 220 * u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(st.cx, st.cy, 0, st.cx, st.cy, R); g.addColorStop(0, `rgba(255,255,245,${k})`); g.addColorStop(0.3, `rgba(255,220,150,${0.7 * k})`); g.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(st.cx, st.cy, R, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
}
