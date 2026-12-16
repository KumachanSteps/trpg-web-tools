// 弾痕（手描きのペン画ふう。TK 2026-12-16 の参考画像）：ぎざぎざの太い縁の線、放射状の細く長いひび（小さな横線・枝つき）、
// 縁のまわりの二重・三重の弧。線だけで描くので、後ろの絵をあまり隠さない。col＝線の色、under＝線の下の縁取り（見やすさ用）
import { TAU, rng } from './bullet-holes.js';

function wob(rr, n) { const ph = Array.from({ length: 3 }, () => rr() * TAU); return th => Math.sin(th * 3 + ph[0]) * 0.5 + Math.sin(th * 5 + ph[1]) * 0.3 + Math.sin(th * 9 + ph[2]) * 0.2; }

export function drawSketchHole(ctx, x, y, R, seed, { col = '#f4f4f2', under = 'rgba(0,0,0,0.55)', hole = 'rgba(6,6,8,0.92)', lw = 1, part = 'all' } = {}) {
  const rr = rng(seed * 7 + 1), w = wob(rr);
  const strokes = [];   // [path(points), width]
  const line = (pts, wd) => strokes.push([pts, wd]);
  const edge = th => R * (1 + 0.12 * w(th));
  // 1) 縁：接線方向の筆の線を何本も重ねた、太くてざらついた輪（参考画像の黒い縁）
  for (let q = 0; q < 24; q++) {
    const th0 = rr() * TAU, span = 0.25 + rr() * 0.7, rad = R * (1.0 + rr() * 0.26), pts = [];
    for (let j = 0; j <= 8; j++) { const th = th0 + span * j / 8, rk = (edge(th) / R) * rad * (1 + (rr() - 0.5) * 0.05); pts.push([Math.cos(th) * rk, Math.sin(th) * rk]); }
    line(pts, (0.6 + rr() * 1.7) * lw);
  }
  // 2) 縁のぎざぎざ：穴の内側へ向く短いとげと、外へ出る短い筋
  for (let q = 0; q < 30; q++) {
    const th = rr() * TAU, inw = rr() < 0.55, r0 = edge(th) * (inw ? 1.02 : 1.1), r1 = inw ? r0 - R * (0.1 + rr() * 0.18) : r0 + R * (0.08 + rr() * 0.22);
    line([[Math.cos(th) * r0, Math.sin(th) * r0], [Math.cos(th + (rr() - 0.5) * 0.1) * r1, Math.sin(th + (rr() - 0.5) * 0.1) * r1]], (0.8 + rr() * 1.6) * lw);
  }
  // 3) 放射状の長いひび：とても細く、ほぼまっすぐ（小さな折れ）。縁に近いところに、ひびを横切る短い線
  const nC = 10 + Math.floor(rr() * 3), off = rr() * TAU;
  for (let q = 0; q < nC; q++) {
    const th = off + q / nC * TAU + (rr() - 0.5) * 0.45;
    const L = R * (0.9 + rr() * 1.0), seg = 6;
    let px = Math.cos(th) * edge(th) * 1.12, py = Math.sin(th) * edge(th) * 1.12, a = th; const pts = [[px, py]];
    for (let j = 0; j < seg; j++) {
      a += (rr() - 0.5) * 0.22; a += (th - a) * 0.3;
      px += Math.cos(a) * L / seg; py += Math.sin(a) * L / seg; pts.push([px, py]);
      const d = Math.hypot(px, py) / R;
      if (d < 2.0 && rr() < 0.4) { // 縁の近くの横線
        const tl = R * (0.06 + rr() * 0.1), pa = a + Math.PI / 2 + (rr() - 0.5) * 0.6;
        line([[px - Math.cos(pa) * tl, py - Math.sin(pa) * tl], [px + Math.cos(pa) * tl, py + Math.sin(pa) * tl]], 0.8 * lw);
      }
      if (rr() < 0.08) { const ba = a + (rr() < 0.5 ? -1 : 1) * (0.35 + rr() * 0.3), bl = R * (0.3 + rr() * 0.4); line([[px, py], [px + Math.cos(ba) * bl, py + Math.sin(ba) * bl]], 0.7 * lw); }
    }
    line(pts, (0.7 + rr() * 0.5) * lw);
  }
  // 4) 円いひび：穴を囲む輪のひびを 2〜3 周。ところどころ切れていて、1 周の 5〜8 割。少しかくかく（ひびの間をつなぐ線）
  const nR = 2 + Math.floor(rr() * 2);
  for (let q = 0; q < nR; q++) {
    const rad = R * (1.38 + q * 0.26 + rr() * 0.06), cover = 0.5 + rr() * 0.3, nSeg = 3 + Math.floor(rr() * 3);
    const start = rr() * TAU, gapTot = TAU * (1 - cover);
    let th = start;
    for (let g = 0; g < nSeg; g++) {
      const span = TAU * cover / nSeg * (0.7 + rr() * 0.6), pts = [], m = Math.max(4, Math.round(span / 0.22));
      for (let j = 0; j <= m; j++) { const t = th + span * j / m, rk = rad * (1 + (rr() - 0.5) * 0.05); pts.push([Math.cos(t) * rk, Math.sin(t) * rk]); }
      line(pts, (0.7 + rr() * 0.5) * lw);
      // ところどころ 2 本・3 本の平行な線になる（参考画像の重なった弧）
      if (rr() < 0.45) { const pts2 = pts.slice(1, -1).map(([px, py]) => { const k = 1 + 0.06 + rr() * 0.01; return [px * k, py * k]; }); if (pts2.length > 1) line(pts2, 0.65 * lw); }
      th += span + gapTot / nSeg * (0.6 + rr() * 0.8);
    }
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rr() * TAU); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 穴の中（暗く。hole を null にすると穴の中は透明）
  // part：'lines'＝線だけ、'hole'＝穴の中だけ（穴をあとで重ねると、ほかの穴のひびが穴の中を横切らない）
  if (hole && part !== 'lines') { ctx.beginPath(); for (let j = 0; j < 36; j++) { const th = j / 36 * TAU, rad = edge(th); j ? ctx.lineTo(Math.cos(th) * rad, Math.sin(th) * rad) : ctx.moveTo(Math.cos(th) * rad, Math.sin(th) * rad); } ctx.closePath(); ctx.fillStyle = hole; ctx.fill(); }
  if (part === 'hole') { ctx.restore(); return; }
  const path = pts => { ctx.beginPath(); pts.forEach(([a, b], j) => j ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); };
  if (under) { ctx.strokeStyle = under; for (const [p, wd] of strokes) { path(p); ctx.lineWidth = wd + 1.6 * lw; ctx.stroke(); } }
  ctx.strokeStyle = col; for (const [p, wd] of strokes) { path(p); ctx.lineWidth = wd; ctx.stroke(); }
  ctx.restore();
}
