// 銃撃のバリエーション（TK 2026-12-16）。戦闘機の機銃（jet-weapons.js）をもとに、撃つ人の目線から画面の中央へ
// prepareShotgun / drawShotgun：ショットガン。大きな銃口炎と、散らばる散弾、広めの着弾、銃口の煙。shots 2 でポンプして 2 発目
// prepareSmg / drawSmg：サブマシンガン。mode 'burst'＝3 点バースト、'auto'＝約 10 発の連射。反動で着弾が少しずつ上がり、薬莢が右へ飛ぶ
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const depth = t => 1 - Math.pow(1 - cl(t), 2.6);

/* ---------- 共通の部品 ---------- */
// 銃口の光：画面の下の端の外にある銃口から、中央へ向けて炎の舌が伸びる
function muzzle(ctx, x, y, k, R, aim, spikes, u, big) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, R * 1.6);
  g.addColorStop(0, `rgba(255,252,228,${0.98 * k})`); g.addColorStop(0.28, `rgba(255,196,90,${0.75 * k})`); g.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 1.6, 0, TAU); ctx.fill();
  // 前へ伸びる炎（細長い楕円）
  ctx.save(); ctx.translate(x, y); ctx.rotate(aim);
  const L = R * (big ? 2.1 : 1.5), fg = ctx.createLinearGradient(0, 0, L, 0);
  fg.addColorStop(0, `rgba(255,250,220,${0.95 * k})`); fg.addColorStop(0.5, `rgba(255,190,80,${0.7 * k})`); fg.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(L * 0.45, 0, L * 0.55, R * (big ? 0.42 : 0.3), 0, 0, TAU); ctx.fill();
  // 銃口の横へ広がる短い炎（十字の閃き）
  for (const sd of [-1, 1]) { const lg = ctx.createLinearGradient(0, 0, 0, sd * R * 0.9); lg.addColorStop(0, `rgba(255,240,190,${0.8 * k})`); lg.addColorStop(1, 'rgba(255,140,40,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(R * 0.25, sd * R * 0.4, R * 0.12, R * 0.45, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = `rgba(255,236,175,${0.85 * k})`; ctx.lineWidth = (big ? 5 : 3.5) * u;
  for (const [a, l] of spikes) { const aa = aim + (a / TAU - 0.5) * (big ? 1.0 : 0.8); const LL = R * l * (big ? 1.7 : 1.4); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(aa) * LL, y + Math.sin(aa) * LL); ctx.stroke(); }
}
// 弾の筋：頭と尾を奥行きのカーブで動かす。近いほど太く長い
function tracer(ctx, s, ta, u, wMax, tail, alpha) {
  const p1 = depth(ta), p0 = depth(Math.max(0, ta - tail));
  const x1 = s.ox + (s.tx - s.ox) * p1, y1 = s.oy + (s.ty - s.oy) * p1, x0 = s.ox + (s.tx - s.ox) * p0, y0 = s.oy + (s.ty - s.oy) * p0;
  const wd = (1.4 + wMax * Math.pow(1 - p1, 1.5)) * u;
  ctx.strokeStyle = `rgba(255,140,40,${0.4 * alpha})`; ctx.lineWidth = wd * 3.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(255,150,50,0)'); g.addColorStop(0.6, `rgba(255,205,95,${0.9 * alpha})`); g.addColorStop(1, `rgba(255,255,232,${alpha})`);
  ctx.strokeStyle = g; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
// 着弾：小さな閃光と、重力で少し落ちる火花
function impact(ctx, s, hi, u, size, life) {
  const k = 1 - hi / life, R = 16 * u * size * (0.6 + 0.4 * s.sp[1][1]);
  const g = ctx.createRadialGradient(s.tx, s.ty, 0, s.tx, s.ty, R * 2);
  g.addColorStop(0, `rgba(255,250,215,${k})`); g.addColorStop(0.35, `rgba(255,180,70,${0.7 * k})`); g.addColorStop(1, 'rgba(255,100,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.tx, s.ty, R * 2, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,220,140,${k})`; ctx.lineWidth = 1.5 * u;
  for (const [a, l] of s.sp) { const d0 = R * 0.4 + hi * 170 * u * l * size, d1 = d0 + 9 * u * l; ctx.beginPath(); ctx.moveTo(s.tx + Math.cos(a) * d0, s.ty + Math.sin(a) * d0 + hi * hi * 320 * u); ctx.lineTo(s.tx + Math.cos(a) * d1, s.ty + Math.sin(a) * d1 + hi * hi * 320 * u); ctx.stroke(); }
}
// 銃口の煙：上へ流れて広がり、薄れる
function smoke(ctx, puffs, sec, u) {
  for (const p of puffs) {
    const age = sec - p.t0; if (age < 0) continue;
    const a = p.a * cl(age / 0.06) * Math.exp(-age / p.life); if (a < 0.01) continue;
    const x = p.x + p.vx * u * age, y = p.y - p.vy * u * (1 - Math.exp(-age * 1.6)), R = p.r * u * (1 + age * 1.8);
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(215,215,220,${a})`); g.addColorStop(0.6, `rgba(180,180,188,${a * 0.5})`); g.addColorStop(1, 'rgba(160,160,168,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  }
}
function puffsAt(r, t0, x, y, n, scale) {
  return Array.from({ length: n }, () => ({ t0: t0 + r() * 0.08, x: x + (r() - 0.5) * 90 * scale, y: y - r() * 30 * scale, vx: (r() - 0.7) * 90, vy: 70 + r() * 110, r: (16 + r() * 20) * scale, a: 0.12 + r() * 0.1, life: 0.5 + r() * 0.4 }));
}
// 薬莢：くるくる回りながら右上へ飛び、重力で落ちる
function casing(ctx, c, sec, u, shell) {
  const age = sec - c.t0; if (age < 0 || age > 0.6) return;
  const x = c.x + c.vx * u * age, y = c.y + (c.vy * age + 0.5 * 2200 * age * age) * u;
  ctx.save(); ctx.translate(x, y); ctx.rotate(c.rot + c.spin * age);
  const L = (shell ? 34 : 24) * u * c.s, Wd = (shell ? 13 : 8) * u * c.s;
  if (shell) { // 赤いショットシェル＋真鍮の底
    ctx.fillStyle = '#a3221c'; ctx.fillRect(-L / 2, -Wd / 2, L * 0.72, Wd);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-L / 2, -Wd / 2, L * 0.72, Wd * 0.3);
    const bg = ctx.createLinearGradient(0, -Wd / 2, 0, Wd / 2); bg.addColorStop(0, '#f6dc8a'); bg.addColorStop(0.5, '#c89a3c'); bg.addColorStop(1, '#6e4f18');
    ctx.fillStyle = bg; ctx.fillRect(L * 0.22, -Wd * 0.58, L * 0.28, Wd * 1.16);
  } else {
    const bg = ctx.createLinearGradient(0, -Wd / 2, 0, Wd / 2); bg.addColorStop(0, '#fbe6a0'); bg.addColorStop(0.45, '#d2a446'); bg.addColorStop(1, '#6b4c16');
    ctx.fillStyle = bg; ctx.fillRect(-L / 2, -Wd / 2, L, Wd);
    ctx.fillStyle = '#7a5a20'; ctx.fillRect(L / 2 - 2.5 * u, -Wd * 0.6, 2.5 * u, Wd * 1.2);
  }
  ctx.restore();
}
function centreGlow(ctx, st, sec, t0, t1, R, a) {
  const on = cl((sec - t0) / 0.05) * cl((t1 - sec) / 0.2);
  if (on <= 0) return;
  const fl = 0.6 + 0.4 * Math.sin(sec * 90) * Math.sin(sec * 53);
  const g = ctx.createRadialGradient(st.cx, st.cy, 0, st.cx, st.cy, R);
  g.addColorStop(0, `rgba(255,190,90,${a * on * fl})`); g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(st.cx, st.cy, R, 0, TAU); ctx.fill();
}

/* ---------- ショットガン ---------- */
export function prepareShotgun({ w, h, seed = 1, shots = 1, pellets = 12, gap = 0.75, fly = 0.17 }) {
  const r = rng(seed * 97 + 3), u = h / 540, cx = w / 2, cy = h * 0.48;
  const ox = w * 0.66, oy = h * 1.02, aim = Math.atan2(cy - oy, cx - ox);
  const blasts = [], pel = [], puffs = [], shells = [];
  for (let n = 0; n < shots; n++) {
    const t0 = n * gap;
    // 2 発目は少しずれた場所に散る
    const bx = cx + (n ? (r() - 0.5) * 50 * u : 0), by = cy + (n ? -12 * u : 0);
    blasts.push({ t0, sp: Array.from({ length: 9 }, () => [r() * TAU, 0.5 + r()]) });
    for (let i = 0; i < pellets; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 120 * u;
      pel.push({ t0: t0 + r() * 0.012, fly: fly * (0.85 + r() * 0.3), ox: ox + (r() - 0.5) * 20 * u, oy, tx: bx + Math.cos(a) * d, ty: by + Math.sin(a) * d * 0.68, sp: Array.from({ length: 3 }, () => [r() * TAU, 0.5 + r()]) });
    }
    puffs.push(...puffsAt(r, t0 + 0.03, ox - 30 * u, oy - 30 * u, 14, 1.2));
    // ポンプして空のシェルが飛ぶ（2 発目の前）
    if (n < shots - 1) shells.push({ t0: t0 + gap * 0.55, x: ox + 40 * u, y: oy - 70 * u, vx: 420, vy: -900, rot: -0.4, spin: 14, s: 1 });
  }
  const tEnd = (shots - 1) * gap + fly + 1.0;
  return { w, h, u, cx, cy, ox, oy, aim, blasts, pel, puffs, shells, fly, gap, shots, tEnd };
}
export function drawShotgun(ctx, sec, st) {
  const { u } = st;
  ctx.save(); smoke(ctx, st.puffs, sec, u); ctx.restore();
  for (const c of st.shells) casing(ctx, c, sec, u, true);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const b of st.blasts) {
    const age = sec - b.t0;
    if (age >= 0 && age < 0.09) muzzle(ctx, st.ox, st.oy - 36 * u, 1 - age / 0.09, 150 * u * (1 - 0.3 * age / 0.09), st.aim, b.sp, u, true);
    // 撃った瞬間の画面全体のかすかな閃き
    if (age >= 0 && age < 0.07) { ctx.fillStyle = `rgba(255,200,120,${0.12 * (1 - age / 0.07)})`; ctx.fillRect(0, 0, st.w, st.h); }
  }
  for (const s of st.pel) {
    const age = sec - s.t0; if (age < 0) continue;
    const ta = age / s.fly;
    if (ta < 1) tracer(ctx, s, ta, u, 6, 0.3, 0.85);
    const hi = age - s.fly;
    if (hi >= 0 && hi < 0.2) impact(ctx, s, hi, u, 0.75, 0.2);
  }
  for (const b of st.blasts) centreGlow(ctx, st, sec, b.t0 + st.fly * 0.9, b.t0 + st.fly + 0.3, 150 * u, 0.3);
  ctx.restore();
}

/* ---------- サブマシンガン ---------- */
export function prepareSmg({ w, h, seed = 1, mode = 'burst', rate = 0.072, fly = 0.15 }) {
  const r = rng(seed * 53 + 11), u = h / 540, cx = w / 2, cy = h * 0.48;
  const ox = w * 0.68, oy = h * 1.03, aim = Math.atan2(cy - oy, cx - ox);
  const n = mode === 'auto' ? 10 : 3, shots = [], puffs = [], cases = [];
  let drift = 0;
  for (let i = 0; i < n; i++) {
    const t0 = i * rate;
    // 反動：撃つほど着弾が上へ、左右に少しぶれる
    drift += (r() - 0.5) * 14 * u;
    const a = r() * TAU, d = Math.sqrt(r()) * 16 * u;
    shots.push({ t0, ox: ox + (r() - 0.5) * 8 * u, oy, tx: cx + drift + Math.cos(a) * d, ty: cy - i * 8 * u + Math.sin(a) * d * 0.7, sp: Array.from({ length: 5 }, () => [r() * TAU, 0.5 + r()]) });
    cases.push({ t0: t0 + 0.02, x: ox + 70 * u, y: oy - 90 * u, vx: 380 + r() * 220, vy: -(700 + r() * 300), rot: r() * TAU, spin: 18 + r() * 14, s: 0.9 + r() * 0.2 });
  }
  const last = (n - 1) * rate;
  puffs.push(...puffsAt(r, last * 0.5, ox - 20 * u, oy - 25 * u, mode === 'auto' ? 10 : 6, 0.9));
  return { w, h, u, cx, cy, ox, oy, aim, shots, puffs, cases, fly, last, tEnd: last + fly + 0.75 };
}
export function drawSmg(ctx, sec, st) {
  const { u } = st;
  ctx.save(); smoke(ctx, st.puffs, sec, u); ctx.restore();
  for (const c of st.cases) casing(ctx, c, sec, u, false);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const s of st.shots) {
    const age = sec - s.t0; if (age < 0) continue;
    if (age < 0.066) muzzle(ctx, s.ox, s.oy - 30 * u, 1 - age / 0.066, (85 + 25 * s.sp[0][1]) * u, st.aim, s.sp, u, false);
    const ta = age / st.fly;
    if (ta < 1) tracer(ctx, s, ta, u, 9, 0.26, 1);
    const hi = age - st.fly;
    if (hi >= 0 && hi < 0.17) impact(ctx, s, hi, u, 1, 0.17);
  }
  centreGlow(ctx, st, sec, st.fly, st.last + st.fly + 0.15, 80 * u, 0.33);
  ctx.restore();
}
