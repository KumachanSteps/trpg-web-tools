// 弾痕（輪郭線のすっきりした見た目。TK 2026-12-16 に「A 輪郭線だけ」で決定）
// めくれた金属のぎざぎざの形を白い細い線（下に暗い線）で描き、穴は黒＋白い縁。重なった形は外側の輪郭だけを残す
// ショットガン（combat/shotgun）で使う。サブマシンガンは bullet-sketch.js（手描きふう）
export const TAU = Math.PI * 2;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// めくれた金属の形：穴のまわりのぎざぎざの輪郭（ところどころ長めの花びら）
function petalPath(R, rr) {
  const n = 72, pts = [], spikes = Array.from({ length: 4 + Math.floor(rr() * 4) }, () => [rr() * TAU, 0.3 + rr() * 0.25, 0.15 + rr() * 0.45]);
  const ph1 = rr() * TAU, ph2 = rr() * TAU;
  for (let j = 0; j < n; j++) {
    const th = j / n * TAU;
    let k = 1.42 + 0.14 * Math.sin(th * 3 + ph1) + 0.09 * Math.sin(th * 7 + ph2) + 0.05 * Math.sin(th * 17 + ph1 * 3) + (rr() - 0.5) * 0.3 * (j % 2 ? 1 : 0.4);
    for (const [c, w, h] of spikes) { const dth = Math.atan2(Math.sin(th - c), Math.cos(th - c)); k += h * Math.exp(-(dth * dth) / (w * w * 0.25)); }
    pts.push([Math.cos(th) * R * k, Math.sin(th) * R * k]);
  }
  const p = new Path2D(); pts.forEach(([x, y], j) => j ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath();
  return p;
}
function holePath(R, rr) {
  const p = new Path2D(), n = 28;
  for (let j = 0; j < n; j++) { const th = j / n * TAU, k = 1 + (rr() - 0.5) * 0.1; j ? p.lineTo(Math.cos(th) * R * k, Math.sin(th) * R * k) : p.moveTo(Math.cos(th) * R * k, Math.sin(th) * R * k); }
  p.closePath(); return p;
}
// layer：'metal'＝輪郭線 / 'fill'＝形の中（輪郭の内側を消すのに使う） / 'hole'＝穴
function drawPart(ctx, x, y, R, seed, layer, look) {
  const rr = rng(seed);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rr() * TAU); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const p = petalPath(R, rr), lw = Math.max(1.2, R * 0.075);
  if (layer === 'fill') { ctx.fillStyle = '#000'; ctx.fill(p); }
  else if (layer === 'metal') {
    ctx.strokeStyle = look.under; ctx.lineWidth = lw * 2.6; ctx.stroke(p);
    ctx.strokeStyle = look.col; ctx.lineWidth = lw; ctx.stroke(p);
  } else {
    const hp = holePath(R * 0.98, rng(seed + 5));
    ctx.fillStyle = '#060608'; ctx.fill(hp);
    ctx.strokeStyle = look.col; ctx.lineWidth = lw * 0.9; ctx.stroke(hp);
    ctx.fillStyle = '#060608'; ctx.save(); ctx.scale(0.9, 0.9); ctx.fill(hp); ctx.restore();
  }
  ctx.restore();
}
// 線の色：'white'＝白い線（暗い背景向け。既定）／'black'＝黒い線（明るい背景向け）。穴はどちらも黒
export const LOOKS = {
  white: { col: 'rgba(245,246,248,0.95)', under: 'rgba(0,0,0,0.4)' },
  black: { col: '#141416', under: 'rgba(255,255,255,0.5)' }
};
/** 穴の一覧（x, y：画面の割合、r：高さに対する半径、s：形の seed）を一枚の絵にする */
export function drawHoles(W, H, holes, color = 'white') {
  const look = LOOKS[color] || LOOKS.white;
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d');
  const m = new OffscreenCanvas(W, H), mx = m.getContext('2d');
  for (const h of holes) drawPart(mx, h.x * W, h.y * H, h.r * H, h.s, 'metal', look);
  mx.globalCompositeOperation = 'destination-out';
  for (const h of holes) drawPart(mx, h.x * W, h.y * H, h.r * H, h.s, 'fill', look);
  x.drawImage(m, 0, 0);
  for (const h of holes) drawPart(x, h.x * W, h.y * H, h.r * H, h.s, 'hole', look);
  return c;
}
