/*
 * 演出APNGメーカー — ひび割れる画面（TK キュー #8、ホラー）
 *   buildEdgeCracks(...) … 画面の端から内側へ走るひび（枝分かれ・ぎざぎざ・先ほど細い）。点ごとに「根元からの距離」を持つので、
 *                          あとで「端からひびが走って広がる」動きにそのまま使える。
 *   drawEdgeCracks(ctx, cracks, reach, style) … reach（px）まで伸びたひびを描く。割れ落ちない。
 * style: dark 暗いひび / ember 赤く光るひび / seep 闇がにじむひび / pale 白く光るひび
 */
import { rng, clamp } from './kit.js';

function canvas(w, h) {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

/** 端の点と、内向きの向き */
function edgeStart(r, w, h) {
  const per = 2 * (w + h), p = r() * per;
  if (p < w) return [p, 0, Math.PI / 2];
  if (p < w + h) return [w, p - w, Math.PI];
  if (p < 2 * w + h) return [2 * w + h - p, h, -Math.PI / 2];
  return [0, per - p, 0];
}

/**
 * ひびを作る。count 本の太いひびが端から入り、内へ進みながら枝分かれする。
 * depth：どこまで内側へ入るか（短い辺に対する割合）。
 */
export function buildEdgeCracks({ w, h, seed = 1, count = 10, depth = 0.45, branch = 1, width = 1 }) {
  const r = rng(seed * 977 + 13), u = Math.min(w, h) / 540, cracks = [];
  const cx = w / 2, cy = h / 2;
  // 太いひびの出発点：端をおおよそ均等に分けて、少しずらす
  const per = 2 * (w + h), off = r();
  const grow = (x, y, a, len, w0, d0, gen) => {
    const pts = [{ x, y, d: d0, wd: w0 }];
    let d = d0, step = (4 + r() * 3) * u, base = a, wander = 0;
    const n = Math.ceil(len / step);
    for (let i = 1; i <= n; i++) {
      // 本物のひび：全体の向きはほぼまっすぐ。小さな折れ（ジグザグ）はその区間だけで、たまっていかない
      wander = wander * 0.9 + (r() - 0.5) * 0.08;
      if (r() < 0.04) base += (r() - 0.5) * 0.7; // ときどき向きが変わる
      const zig = (r() - 0.5) * 1.1 * (r() < 0.25 ? 1.6 : 1);
      const ang = base + wander + zig;
      const s = step * (0.5 + r() * 1.0);
      x += Math.cos(ang) * s; y += Math.sin(ang) * s; d += s;
      const t = i / n, wd = w0 * (1 - t) ** 0.8 * (0.8 + r() * 0.4) + 0.35 * u;
      pts.push({ x, y, d, wd });
      // 枝分かれ
      if (gen < 3 && i > 2 && i < n - 3 && r() < 0.028 * branch * (gen === 0 ? 1.5 : 0.8)) {
        const side = r() < 0.5 ? -1 : 1;
        grow(x, y, base + side * (0.45 + r() * 0.7), len * (1 - t) * (0.45 + r() * 0.5), wd * 0.75, d, gen + 1);
      }
      // ごく細いひび（毛のような）
      if (gen < 2 && r() < 0.025 * branch) {
        const side = r() < 0.5 ? -1 : 1;
        grow(x, y, base + side * (0.8 + r() * 0.8), (10 + r() * 26) * u, 0.5 * u, d, 3);
      }
    }
    cracks.push({ pts, gen });
  };
  for (let i = 0; i < count; i++) {
    const p = ((i + off + (r() - 0.5) * 0.5) / count) * per;
    const rr = rng(Math.floor(p * 1000) + seed);
    let [x, y, a] = edgeStart(() => (p % per) / per, w, h);
    a += (rr() - 0.5) * 0.8;
    const len = depth * Math.min(w, h) * (0.7 + r() * 0.6) * (Math.abs(Math.cos(a)) > 0.7 ? w / h * 0.85 : 1);
    grow(x, y, a, len, (2.2 + r() * 1.6) * u * width, 0, 0);
  }
  const maxD = Math.max(...cracks.flatMap(c => c.pts.map(p => p.d)));
  return { w, h, u, cracks, maxD };
}

/** 1本のひびを reach まで、太さを変えながら描く */
function strokeCrack(x, pts, reach, wk, add = 0, ox = 0, oy = 0) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; if (a.d >= reach) break;
    const t = b.d > reach ? (reach - a.d) / (b.d - a.d) : 1;
    x.lineWidth = Math.max(0.3, (a.wd + b.wd) / 2 * wk + add);
    x.beginPath(); x.moveTo(a.x + ox, a.y + oy); x.lineTo(a.x + (b.x - a.x) * t + ox, a.y + (b.y - a.y) * t + oy); x.stroke();
  }
}

const STYLES = {
  dark:  { core: '10,8,8', halo: 'rgba(0,0,0,0.32)', haloW: 3.2, haloBlur: 3, lip: 'rgba(235,228,220,0.16)', glow: null },
  ember: { core: '22,4,3', halo: 'rgba(0,0,0,0.35)', haloW: 3, haloBlur: 3, lip: 'rgba(255,190,160,0.10)', glow: [255, 40, 18], glowCore: [255, 120, 70] },
  seep:  { core: '4,3,4', halo: 'rgba(0,0,0,0.5)', haloW: 9, haloBlur: 9, lip: 'rgba(220,215,225,0.08)', glow: null, seep: true },
  pale:  { core: '230,236,245', halo: 'rgba(0,0,0,0.25)', haloW: 2.6, haloBlur: 2, lip: null, glow: [170, 200, 255], glowCore: [245, 250, 255], light: true }
};

/** ひびを描く（透過の上に）。reach は根元からの距離（px）。intensity は光る系の明るさ */
export function drawEdgeCracks(ctx, C, reach = Infinity, style = 'dark', intensity = 1) {
  const S = STYLES[style] || STYLES.dark, { w, h, u } = C;
  const x = ctx;
  x.save(); x.lineCap = 'butt'; x.lineJoin = 'miter';
  // 1) ひびのまわりの影（割れ目のくぼみ）。にじむ型は広く、ゆらぐ闇
  const L = canvas(w, h), lx = L.getContext('2d');
  lx.lineCap = 'round'; lx.strokeStyle = S.halo;
  for (const c of C.cracks) strokeCrack(lx, c.pts, reach, S.haloW, 1.5 * u);
  if (S.seep) { // 太いひびの根元ほど濃く広がる闇
    lx.strokeStyle = 'rgba(0,0,0,0.22)';
    for (const c of C.cracks) if (c.gen <= 1) strokeCrack(lx, c.pts, reach, 9, 4 * u);
  }
  x.filter = `blur(${S.haloBlur * u}px)`; x.drawImage(L, 0, 0); x.filter = 'none';
  // 2) 光る型：割れ目の奥から光がもれる（ぼかした光を加算）
  if (S.glow) {
    const G = canvas(w, h), gx = G.getContext('2d'); gx.lineCap = 'round';
    gx.strokeStyle = `rgba(${S.glow.join(',')},${0.55 * intensity})`;
    for (const c of C.cracks) strokeCrack(gx, c.pts, reach, 2.2, 1 * u);
    x.globalCompositeOperation = S.light ? 'lighter' : 'screen';
    x.filter = `blur(${7 * u}px)`; x.drawImage(G, 0, 0);
    x.filter = `blur(${2.5 * u}px)`; x.globalAlpha = 0.8; x.drawImage(G, 0, 0);
    x.filter = 'none'; x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  // 3) 割れ目の芯
  x.strokeStyle = `rgb(${S.core})`;
  for (const c of C.cracks) strokeCrack(x, c.pts, reach, 1);
  if (S.glowCore) { // 光る芯（細く）
    x.strokeStyle = `rgba(${S.glowCore.join(',')},${0.9 * intensity})`;
    for (const c of C.cracks) strokeCrack(x, c.pts, reach, 0.45);
  }
  // 4) 欠けた縁が光を受ける（右下に細く）
  if (S.lip) { x.strokeStyle = S.lip; for (const c of C.cracks) if (c.gen < 3) strokeCrack(x, c.pts, reach, 0.35, 0.3 * u, 0.9 * u, 0.9 * u); }
  x.restore();
}
