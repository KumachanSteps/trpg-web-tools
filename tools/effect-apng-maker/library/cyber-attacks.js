// 電子攻撃（TK 2026-12-18 攻撃エフェクト拡張 7、v0.62 で登録）：EMP・ハッキング・レーザー
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), eo = t => 1 - Math.pow(1 - cl(t), 3);
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function glow(ctx, blur, col, f) { ctx.save(); ctx.shadowBlur = blur; ctx.shadowColor = col; f(); ctx.restore(); }

/* ---------- EMP：中心でためて青い輪が一気に広がり、通ったあとがノイズとグリッチで一瞬乱れる（1.4 秒） ---------- */
export const EMP_END = 1.4;
export function prepareEmp({ w, h, seed = 1 }) { return { w, h, u: h / 540, cx: w / 2, cy: h * 0.54, seed }; }
const RING = (t, u) => (t - 0.12) < 0 ? -1 : (40 + 680 * eo((t - 0.12) / 0.75)) * u;
export function drawEmp(ctx, t, st) {
  if (t < 0 || t > EMP_END) return;
  const { u, cx, cy } = st, fb = Math.floor(t * 24), r = rng(st.seed * 977 + fb * 31), out = 1 - cl((t - 1.1) / 0.3);
  // ため：中心の光と小さな放電
  if (t < 0.25) { const k = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.13;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 90 * u); g.addColorStop(0, `rgba(220,240,255,${k})`); g.addColorStop(0.3, `rgba(90,170,255,${0.6 * k})`); g.addColorStop(1, 'rgba(40,110,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 90 * u, 0, TAU); ctx.fill(); }
  const R = RING(t, u), R2 = RING(t - 0.1, u);
  // 通過後の乱れ：輪の内側の帯（輪に近いほど強い）
  if (R > 0) for (let i = 0; i < 46; i++) {
    const y = cy + (r() - 0.5) * 2 * Math.min(R * 0.9, st.h * 0.6), dy = (y - cy) / 0.9, hw = Math.sqrt(Math.max(0, R * R - dy * dy)); if (hw <= 0) { r(); r(); r(); continue; }
    const x = cx + (r() * 2 - 1) * hw, wd = (20 + r() * 140) * u, k = cl(1 - (R - Math.hypot(x - cx, dy)) / (260 * u)) * out;
    ctx.fillStyle = `rgba(${r() < 0.5 ? '120,200,255' : '210,240,255'},${(0.1 + r() * 0.35) * k})`; ctx.fillRect(x - wd / 2, y, wd, (1.5 + r() * 5) * u);
  }
  if (R > 0) for (let i = 0; i < 14; i++) { const a = r() * TAU, d = r() * R * 0.95, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.9, k = cl(1 - (R - d) / (200 * u)) * out; ctx.fillStyle = `rgba(80,170,255,${(0.12 + r() * 0.2) * k})`; ctx.fillRect(x, y, (10 + r() * 50) * u, (6 + r() * 22) * u); }
  // 輪（2 重）
  for (const [RR, a] of [[R, 1], [R2, 0.45]]) { if (RR <= 0) continue; const al = a * out;
    const g = ctx.createRadialGradient(0, 0, RR * 0.75, 0, 0, RR * 1.06); g.addColorStop(0, 'rgba(60,140,255,0)'); g.addColorStop(0.75, `rgba(60,150,255,${0.22 * al})`); g.addColorStop(0.92, `rgba(170,225,255,${0.85 * al})`); g.addColorStop(1, 'rgba(60,140,255,0)');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.9); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, RR * 1.06, 0, TAU); ctx.fill(); ctx.restore();
    glow(ctx, 18 * u, '#5af', () => { ctx.strokeStyle = `rgba(230,248,255,${0.95 * al})`; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.ellipse(cx, cy, RR, RR * 0.9, 0, 0, TAU); ctx.stroke(); });
  }
  // 輪の上の放電（1/24 秒ごとに描きかえ）
  if (R > 0) for (let k = 0; k < 10; k++) { const a = r() * TAU; let x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.9;
    glow(ctx, 10 * u, '#8cf', () => { ctx.strokeStyle = `rgba(220,245,255,${0.9 * out})`; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (Math.cos(a) * 10 + (r() - 0.5) * 24) * u; y += (Math.sin(a) * 10 + (r() - 0.5) * 24) * u; ctx.lineTo(x, y); } ctx.stroke(); }); }
}

/* ---------- ハッキング：命中点から回路のようなデータ線がのびて網になり、ブロック状のグリッチが走り、明滅して消える（1.6 秒） ---------- */
export const HACK_END = 1.6;
export function prepareHack({ w, h, seed = 1 }) {
  const r = rng(seed * 61 + 5), u = h / 540, cx = w / 2, cy = h * 0.54;
  const traces = Array.from({ length: 34 }, () => {
    let x = 0, y = 0, dir = Math.floor(r() * 4); const pts = [[0, 0]], col = r() < 0.55 ? '90,255,170' : '80,230,255';
    for (let s = 0; s < 5; s++) { const L = 30 + r() * 75; if (s && r() < 0.5) dir = (dir + (r() < 0.5 ? 1 : 3)) % 4; x += [L, 0, -L, 0][dir]; y += [0, L, 0, -L][dir] * 0.8; pts.push([x, y]); }
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), len = seg.reduce((a, b) => a + b, 0);
    return { pts, seg, len, col, t0: 0.05 + r() * 0.2, sp: 0.35 + r() * 0.25, node: r() < 0.5, off: 1.05 + r() * 0.35 };
  });
  return { w, h, u, cx, cy, seed, traces };
}
export function drawHack(ctx, t, st) {
  if (t < 0 || t > HACK_END) return;
  const { u, cx, cy } = st, fb = Math.floor(t * 20), r = rng(st.seed * 131 + fb * 17);
  const P = ([x, y]) => [cx + x * u, cy + y * u];
  for (const tr of st.traces) {
    if (t > tr.off && (Math.floor(t * 30) + tr.len | 0) % 3 === 0) continue; // 消える前の明滅
    if (t > tr.off + 0.15) continue;
    let rem = tr.len * eo((t - tr.t0) / tr.sp); if (rem <= 0) continue;
    const pts = [P(tr.pts[0])]; let head = pts[0];
    for (let i = 0; i < tr.seg.length && rem > 0; i++) { const k = Math.min(1, rem / tr.seg[i]), a = P(tr.pts[i]), b = P(tr.pts[i + 1]); head = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; pts.push(head); rem -= tr.seg[i]; }
    const done = rem >= -1e-6 && pts.length === tr.pts.length;
    glow(ctx, 8 * u, `rgb(${tr.col})`, () => {
      ctx.strokeStyle = `rgba(${tr.col},0.8)`; ctx.lineWidth = 1.6 * u; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
      ctx.fillStyle = done ? `rgba(${tr.col},1)` : 'rgba(235,255,245,1)'; ctx.fillRect(head[0] - 3 * u, head[1] - 3 * u, 6 * u, 6 * u);
    });
    if (tr.node && pts.length > 2) { const [x, y] = pts[2]; ctx.strokeStyle = `rgba(${tr.col},0.9)`; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.arc(x, y, 4 * u, 0, TAU); ctx.stroke(); }
  }
  // ブロック状のグリッチ（1/20 秒ごとに描きかえ）
  const gk = cl((t - 0.25) / 0.1) * (1 - cl((t - 1.15) / 0.3));
  if (gk > 0) for (let i = 0; i < 18; i++) { const x = cx + (r() - 0.5) * 600 * u, y = cy + (r() - 0.5) * 340 * u, wd = (8 + r() * 80) * u, hh = (3 + r() * 18) * u; ctx.fillStyle = `rgba(${r() < 0.5 ? '90,255,170' : '80,230,255'},${(0.12 + r() * 0.35) * gk})`; ctx.fillRect(x, y, wd, hh); }
  // 中心の侵入点
  const ck = (t < 0.08 ? t / 0.08 : 1) * (1 - cl((t - 1.3) / 0.25)), pl = 1 + 0.25 * Math.sin(t * 30);
  if (ck > 0) glow(ctx, 20 * u, '#5fa', () => { ctx.strokeStyle = `rgba(160,255,210,${ck})`; ctx.lineWidth = 2 * u; const s = 14 * u * pl; ctx.strokeRect(cx - s, cy - s, s * 2, s * 2); ctx.fillStyle = `rgba(160,255,210,${0.8 * ck})`; ctx.fillRect(cx - 6 * u, cy - 6 * u, 12 * u, 12 * u); });
}

/* ---------- レーザー：画面の端から細いビームが一瞬で走り、命中点で閃光・火花、焦げ跡が赤く残って冷える（1.0 秒） ---------- */
export const LASER_END = 1.0;
export function prepareLaser({ w, h, seed = 1 }) { return { w, h, u: h / 540, cx: w * 0.54, cy: h * 0.56, sx: 0, sy: h * 0.11, seed }; }
export function drawLaser(ctx, t, st) {
  if (t < 0 || t > LASER_END) return;
  const { u, cx, cy, sx, sy } = st, fb = Math.floor(t * 30), r = rng(st.seed * 53 + fb * 7), ang = Math.atan2(cy - sy, cx - sx);
  // 焦げ跡：赤熱 → 冷えて黒 → 消える
  if (t > 0.06) { const q = cl((t - 0.06) / 0.6), fo = 1 - cl((t - 0.8) / 0.2);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 46 * u); g.addColorStop(0, `rgba(20,10,8,${0.95 * fo})`); g.addColorStop(0.6, `rgba(40,20,15,${0.6 * fo})`); g.addColorStop(1, 'rgba(40,20,15,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, 46 * u, 34 * u, 0, 0, TAU); ctx.fill();
    glow(ctx, 20 * u, '#f80', () => { ctx.fillStyle = `rgba(255,${140 - 80 * q | 0},${60 - 40 * q | 0},${(0.95 - 0.75 * q) * fo})`; ctx.beginPath(); ctx.ellipse(cx, cy, 14 * u, 10 * u, 0, 0, TAU); ctx.fill(); }); }
  // ビーム：0.05 秒で端から命中点へ、0.45 秒まで照射（ゆらぐ太さ）、0.55 秒で細くなって消える
  const ext = eo(t / 0.05), bk = t < 0.45 ? 1 : 1 - cl((t - 0.45) / 0.1);
  if (bk > 0) { const ex = sx + (cx - sx) * ext, ey = sy + (cy - sy) * ext, wv = 0.85 + 0.3 * r();
    glow(ctx, 30 * u, '#f33', () => { ctx.strokeStyle = `rgba(255,60,70,${0.55 * bk})`; ctx.lineWidth = 12 * u * wv * bk; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); });
    ctx.strokeStyle = `rgba(255,235,235,${bk})`; ctx.lineWidth = 3 * u * (0.5 + 0.5 * bk); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); }
  // 閃光の十字
  const fk = t < 0.05 ? 0 : t < 0.08 ? (t - 0.05) / 0.03 : t < 0.45 ? 0.75 + 0.25 * r() : 1 - cl((t - 0.45) / 0.15);
  if (fk > 0) glow(ctx, 30 * u, '#f55', () => { ctx.fillStyle = `rgba(255,245,240,${fk})`; const s = (t < 0.12 ? 1.4 : 1) * u;
    for (const [a, l, wd] of [[0, 90, 3], [Math.PI / 2, 60, 3], [Math.PI / 4, 36, 2], [-Math.PI / 4, 36, 2]]) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-l * s, 0); ctx.lineTo(0, -wd * u); ctx.lineTo(l * s, 0); ctx.lineTo(0, wd * u); ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.arc(cx, cy, 9 * u, 0, TAU); ctx.fill(); });
  // 火花：照射中に跳ね返る
  if (t > 0.05 && t < 0.55) for (let i = 0; i < 22; i++) { const a = ang + Math.PI + (r() - 0.5) * 2.4, d = (15 + r() * 100) * u, L = (8 + r() * 14) * u;
    ctx.strokeStyle = `rgba(255,${150 + r() * 90 | 0},90,${0.6 + r() * 0.4})`; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); ctx.lineTo(cx + Math.cos(a) * (d + L), cy + Math.sin(a) * (d + L)); ctx.stroke(); }
  // 細い煙
  if (t > 0.3) for (let i = 0; i < 5; i++) { const q = cl((t - 0.3 - i * 0.06) / 0.6); if (q <= 0 || q >= 1) continue; const y = cy - q * 90 * u, x = cx + Math.sin(q * 6 + i) * 10 * u, R = (12 + q * 26) * u;
    const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(150,140,135,${0.22 * Math.sin(q * Math.PI)})`); g.addColorStop(1, 'rgba(150,140,135,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); }
}
