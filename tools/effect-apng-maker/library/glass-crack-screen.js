/*
 * 演出APNGメーカー — 画面全体に不均一に入るガラスのひび（TK の見本 APNG「ガラスがひび割れる（白／黒）」を参考に）
 *   ・当たったところ（ハブ）が画面のあちこちに数か所。ハブからは細いトゲが放射し、中心は白く砕ける
 *   ・ハブから長いひびが画面の端までのびる。画面を横切る長い直線のひびも数本
 *   ・ガラスの断面が光る太い帯（白く光るすじ）が数本
 *   ・ところどころに細かい泡のような穴のある欠け（チップ）
 *   ・全体にうっすら光がにじむ
 * buildScreenCracks() は部品の一覧を返し、各部品は t（0..1、いつ現れるか）を持つ。drawScreenCracks(ctx, data, upto, tone) で描く。
 */
import { rng, clamp, TAU } from './kit.js';

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** 点 (x, y) から角度 ang へ、ほぼまっすぐ（ときどき折れる）に len だけのびる線。画面の外に出たら止める */
function crackPath(r, x, y, ang, len, u, w, h, kink = 0.18) {
  const pts = [[x, y]];
  let d = 0;
  while (d < len) {
    const s = Math.min((35 + r() * 90) * u, len - d);
    if (r() < 0.45) ang += (r() - 0.5) * kink;
    x += Math.cos(ang) * s;
    y += Math.sin(ang) * s;
    d += s;
    pts.push([x, y]);
    if (x < -20 * u || x > w + 20 * u || y < -20 * u || y > h + 20 * u) break;
  }
  return pts;
}

export function buildScreenCracks({ w, h, seed = 1, density = 1, hubs: hubCount, detail = 0, organic = 0 }) {
  const r = rng(seed * 7919 + 17);
  const u = h / 360;
  const diag = Math.hypot(w, h);
  const parts = [];

  // ハブ：1つは中央寄り、ほかは画面のあちこち（端のほうにも）
  const nh = hubCount ?? (3 + Math.floor(r() * 2));
  const hubs = [{ x: w * (0.4 + r() * 0.2), y: h * (0.38 + r() * 0.24), main: true }];
  for (let i = 1; i < nh; i++) {
    let best = null;
    for (let k = 0; k < 12; k++) {
      const c = { x: w * (0.06 + r() * 0.88), y: h * (0.08 + r() * 0.84) };
      const dmin = Math.min(...hubs.map(o => Math.hypot(o.x - c.x, o.y - c.y)));
      if (!best || dmin > best.dmin) best = { ...c, dmin };
    }
    hubs.push({ x: best.x, y: best.y, main: false });
  }
  hubs.forEach((hb, i) => { hb.t = i === 0 ? 0 : 0.18 + 0.5 * (i / nh) + r() * 0.08; });

  for (const hb of hubs) {
    const k = hb.main ? 1 : 0.55 + r() * 0.35;
    // 1. 細いトゲ（放射の短いひび）
    const nSpike = Math.round((10 + r() * 10) * k * density);
    for (let i = 0; i < nSpike; i++) {
      const ang = r() * TAU, len = (5 + Math.pow(r(), 2.2) * 40) * u * (0.6 + k * 0.4);
      const s0 = (2 + r() * 8) * u;
      parts.push({ kind: 'spike', x: hb.x + Math.cos(ang) * s0, y: hb.y + Math.sin(ang) * s0, ang: ang + (r() - 0.5) * 0.3, len, width: (0.3 + r() * 0.9) * u, alpha: 0.45 + r() * 0.45, t0: hb.t, t1: hb.t + 0.12 });
    }
    // 中心の砕けた欠けの集まり（小さな破片が重なる）
    const nCrumb = Math.round((24 + r() * 16) * k);
    for (let i = 0; i < nCrumb; i++) {
      const a = r() * TAU, d = Math.pow(r(), 1.3) * 22 * u * k;
      const cx = hb.x + Math.cos(a) * d, cy = hb.y + Math.sin(a) * d;
      const L = (2 + r() * 7) * u, b = r() * TAU;
      const pts = Array.from({ length: 3 + Math.floor(r() * 2) }, (_, j) => {
        const aa = b + j * (TAU / 3.5) + (r() - 0.5) * 0.8, rr = L * (0.4 + r() * 0.8);
        return [cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr];
      });
      parts.push({ kind: 'chip', pts, alpha: 0.4 + r() * 0.55, holes: 0, t0: hb.t, t1: hb.t + 0.06 });
    }
    // 2. 中心の白く砕けたかたまり（ぎざぎざの多角形を数枚）
    const nBlob = Math.round((3 + r() * 4) * k);
    for (let i = 0; i < nBlob; i++) {
      const cx = hb.x + (r() - 0.5) * 14 * u * k, cy = hb.y + (r() - 0.5) * 10 * u * k;
      const rad = (2 + r() * 6) * u * k;
      const pts = Array.from({ length: 7 }, (_, j) => {
        const a = (j / 7) * TAU + r() * 0.5, rr = rad * (0.4 + r() * 0.9);
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
      });
      parts.push({ kind: 'chip', pts, alpha: 0.75 + r() * 0.25, holes: 0, t0: hb.t, t1: hb.t + 0.04 });
    }
    // 3. 長いひび（端までのびるものも）
    const nLong = Math.round((18 + r() * 8) * k * density);
    const base = r() * TAU;
    for (let i = 0; i < nLong; i++) {
      const ang = base + (i + (r() - 0.5) * 0.7) * TAU / nLong;
      const len = diag * (0.15 + Math.pow(r(), 0.7) * 0.75) * (0.5 + k * 0.5);
      const pts = crackPath(r, hb.x, hb.y, ang, len, u, w, h);
      parts.push({ kind: 'line', pts, width: (0.35 + Math.pow(r(), 2) * 0.9) * u, alpha: 0.35 + r() * 0.6, t0: hb.t + 0.02, t1: hb.t + 0.3 + r() * 0.15 });
      // ところどころ二重線（細い割れ目）
      if (r() < 0.3) {
        const off = (1.5 + r() * 2.5) * u;
        const p2 = pts.map(([x, y], j) => {
          const a = pts[Math.min(j + 1, pts.length - 1)], b = pts[Math.max(j - 1, 0)];
          const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1;
          return [x - dy / l * off, y + dx / l * off];
        }).slice(1, Math.max(2, Math.floor(pts.length * (0.3 + r() * 0.5))));
        if (p2.length >= 2) parts.push({ kind: 'line', pts: p2, width: 0.6 * u, alpha: 0.5 + r() * 0.3, t0: hb.t + 0.05, t1: hb.t + 0.35 });
      }
      // 枝分かれ
      for (let j = 1; j < pts.length - 1; j++) {
        if (r() > 0.32) continue;
        const [x, y] = pts[j];
        const a = Math.atan2(pts[j + 1][1] - y, pts[j + 1][0] - x) + (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.8);
        const bp = crackPath(r, x, y, a, (20 + r() * 110) * u, u, w, h, 0.3);
        parts.push({ kind: 'line', pts: bp, width: (0.3 + r() * 0.5) * u, alpha: 0.3 + r() * 0.5, t0: hb.t + 0.1, t1: hb.t + 0.4 });
      }
    }
    // 4. ハブのまわりの輪のひび（短い折れ線）
    const nRing = Math.round((10 + r() * 8) * k);
    for (let i = 0; i < nRing; i++) {
      const a0 = r() * TAU, span = 0.3 + r() * 0.7, rad = (18 + r() * 70) * u * k;
      const pts = Array.from({ length: 4 }, (_, j) => {
        const a = a0 + span * j / 3, rr = rad * (0.85 + r() * 0.3);
        return [hb.x + Math.cos(a) * rr, hb.y + Math.sin(a) * rr];
      });
      parts.push({ kind: 'line', pts, width: (0.5 + r() * 0.8) * u, alpha: 0.5 + r() * 0.4, t0: hb.t + 0.08, t1: hb.t + 0.25 });
    }
  }

  // 5. 画面を横切る長い直線のひび
  const nCross = Math.round((10 + r() * 5) * density);
  for (let i = 0; i < nCross; i++) {
    const x = r() * w, y = r() * h, ang = r() * TAU;
    const len = diag * (0.25 + r() * 0.9);
    const pts = crackPath(r, x, y, ang, len, u, w, h, 0.08);
    parts.push({ kind: 'line', pts, width: (0.4 + r() * 0.7) * u, alpha: 0.35 + r() * 0.45, t0: 0.15 + r() * 0.55, t1: 0.75 + r() * 0.2 });
  }

  // ひびの線の区間（帯や欠けを、ひびに沿わせるため）
  const segs = [];
  for (const p of parts) {
    if (p.kind !== 'line' || p.pts.length < 2) continue;
    for (let k = 0; k < p.pts.length - 1; k++) {
      const [ax, ay] = p.pts[k], [bx, by] = p.pts[k + 1];
      if (Math.min(ax, bx) < 0 || Math.max(ax, bx) > w || Math.min(ay, by) < 0 || Math.max(ay, by) > h) continue;
      segs.push({ ax, ay, bx, by, t0: p.t0 + (p.t1 - p.t0) * (k / p.pts.length), t1: p.t1, len: Math.hypot(bx - ax, by - ay) });
    }
  }
  const pickSeg = minLen => {
    for (let k = 0; k < 30; k++) { const sg = segs[Math.floor(r() * segs.length)]; if (sg && sg.len >= minLen) return sg; }
    return segs[Math.floor(r() * segs.length)];
  };

  // 6. ガラスの断面が光る太い帯（長いひびに沿って、片側に光る）
  const nStreak = 7 + Math.floor(r() * 4);
  for (let i = 0; i < nStreak && segs.length; i++) {
    const sg = pickSeg(90 * u);
    const f0 = r() * 0.2, f1 = 0.75 + r() * 0.25;
    const x0 = sg.ax + (sg.bx - sg.ax) * f0, y0 = sg.ay + (sg.by - sg.ay) * f0;
    const x1 = sg.ax + (sg.bx - sg.ax) * f1, y1 = sg.ay + (sg.by - sg.ay) * f1;
    parts.push({ kind: 'streak', x0, y0, x1, y1, side: r() < 0.5 ? 1 : -1, width: (5 + r() * 13) * u, alpha: 0.8 + r() * 0.2, peak: 0.25 + r() * 0.5, t0: sg.t0, t1: sg.t0 + 0.12 });
  }

  // 7. 欠け：ひびに沿った細長い破片（片側はひびの線、反対側はぎざぎざ）。大きいものには泡のような穴
  const nChip = Math.round((170 + r() * 50) * density);
  for (let i = 0; i < nChip && segs.length; i++) {
    const sg = pickSeg(10 * u);
    const L = Math.min(sg.len, (6 + Math.pow(r(), 1.5) * 55) * u);
    const f = r() * Math.max(0, 1 - L / sg.len);
    const dx = (sg.bx - sg.ax) / sg.len, dy = (sg.by - sg.ay) / sg.len;
    const x0 = sg.ax + (sg.bx - sg.ax) * f, y0 = sg.ay + (sg.by - sg.ay) * f;
    const side = r() < 0.5 ? 1 : -1, W = L * (0.06 + r() * 0.26);
    const n = 3 + Math.floor(r() * 2);
    const pts = [[x0, y0]];
    for (let k = 1; k < n; k++) {
      const tt = k / n, bulge = Math.sin(Math.PI * tt) * W * (0.5 + r() * 0.8);
      pts.push([x0 + dx * L * tt - dy * bulge * side, y0 + dy * L * tt + dx * bulge * side]);
    }
    pts.push([x0 + dx * L, y0 + dy * L]);
    parts.push({ kind: 'chip', pts, alpha: 0.45 + r() * 0.5, holes: L > 14 * u ? Math.round(L / u * 1.6) : 0, seed: Math.floor(r() * 1e6), t0: sg.t0, t1: sg.t0 + 0.1 });
  }

  // 7b. 曇った欠け：ひびのまわりの大きめの面に、細かい泡の穴がびっしり
  const nFrost = Math.round((10 + r() * 6) * density);
  for (let i = 0; i < nFrost && segs.length; i++) {
    const sg = pickSeg(40 * u);
    const f = r();
    const cx = sg.ax + (sg.bx - sg.ax) * f, cy = sg.ay + (sg.by - sg.ay) * f;
    const ang = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax);
    const L = (10 + r() * 32) * u, W = L * (0.25 + r() * 0.4);
    const nv = 4 + Math.floor(r() * 3);
    const pts = Array.from({ length: nv }, (_, j) => {
      const a = (j / nv) * TAU + (r() - 0.5) * 0.9;
      const rr = 0.5 + r() * 0.6;
      const ex = Math.cos(a) * L * rr, ey = Math.sin(a) * W * rr;
      return [cx + ex * Math.cos(ang) - ey * Math.sin(ang), cy + ex * Math.sin(ang) + ey * Math.cos(ang)];
    });
    parts.push({ kind: 'chip', pts, alpha: 0.7 + r() * 0.3, holes: r() < 0.5 ? Math.round(L / u * 2) : 0, seed: Math.floor(r() * 1e6), t0: sg.t0, t1: sg.t0 + 0.1 });
  }

  // 7c. 短く折れたひびのかけら（細い直線があちこちに）
  const nBits = Math.round((100 + r() * 40) * density);
  for (let i = 0; i < nBits && segs.length; i++) {
    const sg = pickSeg(10 * u);
    const f = r();
    const x = sg.ax + (sg.bx - sg.ax) * f + (r() - 0.5) * 30 * u, y = sg.ay + (sg.by - sg.ay) * f + (r() - 0.5) * 30 * u;
    const a = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax) + (r() - 0.5) * 2.4, L = (6 + Math.pow(r(), 1.5) * 40) * u;
    parts.push({ kind: 'line', pts: [[x, y], [x + Math.cos(a) * L, y + Math.sin(a) * L]], width: (0.3 + r() * 0.7) * u, alpha: 0.3 + r() * 0.6, t0: sg.t0, t1: sg.t0 + 0.08 });
  }

  // 8. 細かい点（ガラスの粉）
  const nDot = Math.round(60 * density);
  for (let i = 0; i < nDot; i++) {
    const hb = hubs[Math.floor(r() * hubs.length)];
    const a = r() * TAU, d = Math.pow(r(), 0.6) * 200 * u;
    parts.push({ kind: 'dot', x: hb.x + Math.cos(a) * d, y: hb.y + Math.sin(a) * d, r: (0.3 + r() * 0.8) * u, alpha: 0.4 + r() * 0.5, t0: hb.t + 0.03, t1: hb.t + 0.2 });
  }
  // ここから下は「細かさ」detail（0..1）で足す部分。別の乱数を使うので、上で作った形はそのまま残る
  if (detail > 0) addDetail(parts, segs, hubs, rng(seed * 104729 + 7), w, h, u, diag, detail);
  // 見本に寄せる部分 organic（0..1）。これも別の乱数なので、上の形はそのまま
  if (organic > 0) addOrganic(parts, segs, hubs, rng(seed * 15485863 + 11), w, h, u, diag, organic);
  return { w, h, u, parts, hubs };
}

/**
 * 見本 APNG に寄せる部分。ここで足す部品は goo（1: 不透明、2: 半透明の曇り）を持ち、
 * 別のレイヤーに描いてから「ぼかし → しきい値」で溶けたような丸い縁にする（見本の、にじんで泡の穴がある白い形）。
 *   ・ハブの中心：白く飛び散った星形の割れ（太いトゲ＋まわりの粒）
 *   ・ひびに沿った、ふくらんだりくびれたりする太り
 *   ・長いひびに沿った幅広の光る帯（中に丸い穴）
 *   ・曇ったまだらの面（半透明、穴だらけ）
 *   ・ひびのわきに飛んだ小さなしずく・かけら
 */
function addOrganic(parts, segs, hubs, r, w, h, u, diag, k) {
  const pickSeg = minLen => {
    for (let i = 0; i < 40; i++) { const sg = segs[Math.floor(r() * segs.length)]; if (sg && sg.len >= minLen) return sg; }
    return segs[Math.floor(r() * segs.length)];
  };
  if (!segs.length) return;
  // 1. ハブの星形の割れ
  for (const hb of hubs) {
    const s = hb.main ? 1 : 0.55 + r() * 0.35;
    const t0 = hb.t, t1 = hb.t + 0.08;
    parts.push({ kind: 'blob', goo: 1, x: hb.x, y: hb.y, r: (4 + r() * 4) * u * s, alpha: 1, t0, t1 });
    const nT = Math.round((7 + r() * 7) * s * k);
    for (let i = 0; i < nT; i++) {
      const a = r() * TAU, L = (10 + Math.pow(r(), 1.6) * 45) * u * s;
      parts.push({ kind: 'spike', goo: 1, x: hb.x, y: hb.y, ang: a, len: L, width: (1.6 + r() * 2.6) * u * s, alpha: 1, t0, t1: t1 + 0.04 });
    }
    const nB = Math.round((30 + r() * 30) * s * k);
    for (let i = 0; i < nB; i++) {
      const a = r() * TAU, d = (6 + Math.pow(r(), 0.8) * 34) * u * s;
      parts.push({ kind: 'blob', goo: 1, x: hb.x + Math.cos(a) * d, y: hb.y + Math.sin(a) * d, r: (0.6 + Math.pow(r(), 2) * 3) * u, alpha: 1, t0: t0 + 0.02, t1: t1 + 0.05 });
    }
  }
  // 2. ひびに沿った太り（ふくらみ・くびれ）
  const nSw = Math.round((55 + r() * 25) * k);
  for (let i = 0; i < nSw; i++) {
    const sg = pickSeg(25 * u);
    const f0 = r() * 0.7, f1 = Math.min(1, f0 + 0.15 + r() * 0.5);
    const beads = [];
    const L = sg.len * (f1 - f0), n = Math.max(2, Math.round(L / (1.4 * u)));
    const base = (1.0 + r() * 1.6) * u;
    let wob = r() * TAU;
    for (let j = 0; j <= n; j++) {
      const f = f0 + (f1 - f0) * (j / n);
      wob += 0.15 + r() * 0.3;
      const rr = base * (0.55 + 0.6 * Math.max(0, Math.sin(wob))) * (r() < 0.04 ? 1.7 : 1);
      beads.push([sg.ax + (sg.bx - sg.ax) * f, sg.ay + (sg.by - sg.ay) * f, rr]);
    }
    parts.push({ kind: 'beads', goo: 1, beads, alpha: 1, t0: sg.t0 + 0.02, t1: sg.t0 + 0.1 });
  }
  // 3. 幅広の光る帯（中に丸い穴）
  const nBand = Math.round((4 + r() * 3) * k);
  for (let i = 0; i < nBand; i++) {
    const sg = pickSeg(60 * u);
    const ang = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax);
    const f = r() * 0.4, Lb = (80 + r() * 150) * u;
    const x0 = sg.ax + (sg.bx - sg.ax) * f, y0 = sg.ay + (sg.by - sg.ay) * f;
    const side = r() < 0.5 ? -1 : 1;
    parts.push({ kind: 'band', goo: 1, x0, y0, ang, len: Lb, width: (5 + r() * 9) * u, side, holes: Math.round(Lb / u * (0.04 + r() * 0.07)), seed: Math.floor(r() * 1e6), alpha: 0.92, t0: sg.t0 + 0.03, t1: sg.t0 + 0.14 });
  }
  // 4. 曇ったまだらの面（半透明、穴だらけ）
  const nMot = Math.round((9 + r() * 5) * k);
  for (let i = 0; i < nMot; i++) {
    const sg = pickSeg(30 * u);
    const f = r();
    const cx = sg.ax + (sg.bx - sg.ax) * f, cy = sg.ay + (sg.by - sg.ay) * f;
    const R = (12 + r() * 26) * u, ang = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax);
    parts.push({ kind: 'mottle', goo: 2, x: cx, y: cy, R, ang, n: Math.round(R / u * 1.6), holes: Math.round(R / u * 2.2), seed: Math.floor(r() * 1e6), alpha: 1, t0: sg.t0 + 0.04, t1: sg.t0 + 0.14 });
  }
  // 5. ひびのわきのしずく・かけら（ひびの向きに少しのびる）
  const nDrop = Math.round((160 + r() * 80) * k);
  for (let i = 0; i < nDrop; i++) {
    const sg = pickSeg(10 * u);
    const f = r(), ang = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax);
    const off = (r() - 0.5) * 2 * (2 + Math.pow(r(), 2) * 14) * u;
    const x = sg.ax + (sg.bx - sg.ax) * f - Math.sin(ang) * off, y = sg.ay + (sg.by - sg.ay) * f + Math.cos(ang) * off;
    parts.push({ kind: 'drop', goo: 1, x, y, ang: ang + (r() - 0.5) * 0.6, rx: (1.0 + Math.pow(r(), 2) * 4) * u, ry: (0.75 + r() * 0.9) * u, alpha: 1, t0: sg.t0 + 0.03, t1: sg.t0 + 0.12 });
  }
}

/** 形を変えずに、ひびの追加・細いヘアライン・ガラス面の陰影・縁の照り返し・細かい粉を足す */
function addDetail(parts, segs, hubs, r, w, h, u, diag, k) {
  const pickSeg = minLen => {
    for (let i = 0; i < 30; i++) { const sg = segs[Math.floor(r() * segs.length)]; if (sg && sg.len >= minLen) return sg; }
    return segs[Math.floor(r() * segs.length)];
  };
  // 1. ハブから追加の長いひび
  for (const hb of hubs) {
    const n = Math.round((6 + r() * 6) * k * (hb.main ? 1 : 0.6));
    for (let i = 0; i < n; i++) {
      const pts = crackPath(r, hb.x, hb.y, r() * TAU, diag * (0.12 + Math.pow(r(), 0.8) * 0.6), u, w, h);
      parts.push({ kind: 'line', pts, width: (0.3 + Math.pow(r(), 2) * 0.7) * u, alpha: 0.3 + r() * 0.5, t0: hb.t + 0.04, t1: hb.t + 0.4 });
    }
  }
  // 2. 細いヘアライン：ひびとひびのあいだを細かくつなぐ
  const nHair = Math.round(260 * k);
  for (let i = 0; i < nHair && segs.length; i++) {
    const sg = pickSeg(8 * u);
    const f = r();
    const x = sg.ax + (sg.bx - sg.ax) * f, y = sg.ay + (sg.by - sg.ay) * f;
    const a = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax) + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 1.2);
    const pts = crackPath(r, x, y, a, (8 + Math.pow(r(), 1.4) * 70) * u, u * 0.4, w, h, 0.5);
    parts.push({ kind: 'line', pts, width: (0.25 + r() * 0.35) * u, alpha: 0.18 + r() * 0.35, t0: sg.t0 + 0.02, t1: sg.t0 + 0.15 });
  }
  // 3. ガラス面の陰影：ひびを1辺にした三角形を、ひびから離れるほど薄くなるように塗る（面の傾きで光の当たり方が違う感じ）
  const nFacet = Math.round(110 * k);
  for (let i = 0; i < nFacet && segs.length; i++) {
    const sg = pickSeg(25 * u);
    const f0 = r() * 0.5, f1 = f0 + 0.25 + r() * 0.5;
    const ax = sg.ax + (sg.bx - sg.ax) * f0, ay = sg.ay + (sg.by - sg.ay) * f0;
    const bx = sg.ax + (sg.bx - sg.ax) * Math.min(1, f1), by = sg.ay + (sg.by - sg.ay) * Math.min(1, f1);
    const side = r() < 0.5 ? 1 : -1, L = Math.hypot(bx - ax, by - ay) || 1;
    const depth = (12 + r() * 60) * u;
    const mx = (ax + bx) / 2 + (-(by - ay) / L) * depth * side + (r() - 0.5) * L * 0.5;
    const my = (ay + by) / 2 + ((bx - ax) / L) * depth * side + (r() - 0.5) * L * 0.5;
    parts.push({ kind: 'facet', pts: [[ax, ay], [bx, by], [mx, my]], alpha: 0.04 + r() * 0.11, t0: sg.t0 + 0.03, t1: sg.t0 + 0.12 });
  }
  // 4. 縁の照り返し：ひびのすぐ横を走る、明るさが変わる細い線
  const nGlint = Math.round(70 * k);
  for (let i = 0; i < nGlint && segs.length; i++) {
    const sg = pickSeg(30 * u);
    const off = (1.2 + r() * 2.2) * u * (r() < 0.5 ? 1 : -1);
    const nx = -(sg.by - sg.ay) / sg.len * off, ny = (sg.bx - sg.ax) / sg.len * off;
    const f0 = r() * 0.6, f1 = Math.min(1, f0 + 0.15 + r() * 0.5);
    parts.push({ kind: 'glint', x0: sg.ax + (sg.bx - sg.ax) * f0 + nx, y0: sg.ay + (sg.by - sg.ay) * f0 + ny, x1: sg.ax + (sg.bx - sg.ax) * f1 + nx, y1: sg.ay + (sg.by - sg.ay) * f1 + ny, width: (0.6 + r() * 1.2) * u, alpha: 0.45 + r() * 0.5, t0: sg.t0 + 0.02, t1: sg.t0 + 0.1 });
  }
  // 5. ひびに沿った細かい粉
  const nDust = Math.round(420 * k);
  for (let i = 0; i < nDust && segs.length; i++) {
    const sg = pickSeg(5 * u);
    const f = r(), d = (r() - 0.5) * 2 * Math.pow(r(), 2) * 14 * u;
    const x = sg.ax + (sg.bx - sg.ax) * f - (sg.by - sg.ay) / sg.len * d, y = sg.ay + (sg.by - sg.ay) * f + (sg.bx - sg.ax) / sg.len * d;
    parts.push({ kind: 'dot', x, y, r: (0.25 + r() * 0.6) * u, alpha: 0.25 + r() * 0.5, t0: sg.t0, t1: sg.t0 + 0.1 });
  }
}

function drawPart(ctx, p, g, u) {
  ctx.globalAlpha = p.alpha * (g < 1 ? Math.min(1, g * 3) : 1);
  if (p.kind === 'line') {
    const n = Math.max(2, Math.ceil(p.pts.length * g));
    ctx.lineWidth = p.width;
    ctx.beginPath();
    ctx.moveTo(p.pts[0][0], p.pts[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
    ctx.stroke();
  } else if (p.kind === 'spike') {
    // 根元が太く先がとがる細い三角形
    const len = p.len * g, c = Math.cos(p.ang), s = Math.sin(p.ang), hw = p.width;
    ctx.beginPath();
    ctx.moveTo(p.x - s * hw, p.y + c * hw);
    ctx.lineTo(p.x + c * len, p.y + s * len);
    ctx.lineTo(p.x + s * hw, p.y - c * hw);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'streak') {
    const x1 = p.x0 + (p.x1 - p.x0) * g, y1 = p.y0 + (p.y1 - p.y0) * g;
    const dx = p.x1 - p.x0, dy = p.y1 - p.y0, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L * p.width * (p.side || 1), ny = dx / L * p.width * (p.side || 1);
    const grad = ctx.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(p.peak, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0.15)');
    ctx.save();
    ctx.fillStyle = grad;
    // 片側がまっすぐ（割れ目）、反対側が少しふくらむ帯
    ctx.beginPath();
    ctx.moveTo(p.x0, p.y0);
    ctx.lineTo(x1, y1);
    // まっすぐな縁の細長い台形（断面）
    ctx.lineTo(x1 + nx * 0.55, y1 + ny * 0.55);
    ctx.lineTo(p.x0 + (x1 - p.x0) * 0.15 + nx, p.y0 + (y1 - p.y0) * 0.15 + ny);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (p.kind === 'chip') {
    ctx.beginPath();
    ctx.moveTo(p.pts[0][0], p.pts[0][1]);
    for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
    ctx.closePath();
    ctx.fill();
    if (p.holes) {
      // 泡のような穴
      const r = rng(p.seed);
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      p.pts.forEach(([x, y]) => { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); });
      ctx.save();
      ctx.clip();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 1;
      for (let i = 0; i < p.holes; i++) {
        ctx.beginPath();
        ctx.arc(minx + r() * (maxx - minx), miny + r() * (maxy - miny), (0.25 + r() * 0.9) * u, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (p.kind === 'facet') {
    const [[ax, ay], [bx, by], [mx, my]] = p.pts;
    const ex = (ax + bx) / 2, ey = (ay + by) / 2;
    const grad = ctx.createLinearGradient(ex, ey, mx, my);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(mx, my);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (p.kind === 'glint') {
    const grad = ctx.createLinearGradient(p.x0, p.y0, p.x1, p.y1);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = p.width;
    ctx.beginPath();
    ctx.moveTo(p.x0, p.y0);
    ctx.lineTo(p.x0 + (p.x1 - p.x0) * g, p.y0 + (p.y1 - p.y0) * g);
    ctx.stroke();
    ctx.restore();
  } else if (p.kind === 'blob') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * Math.min(1, 0.4 + g), 0, TAU);
    ctx.fill();
  } else if (p.kind === 'beads') {
    const n = Math.max(1, Math.ceil(p.beads.length * g));
    for (let i = 0; i < n; i++) { const [x, y, rr] = p.beads[i]; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill(); }
  } else if (p.kind === 'drop') {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, p.ang, 0, TAU);
    ctx.fill();
  } else if (p.kind === 'band') {
    const L = p.len * g, c = Math.cos(p.ang), s = Math.sin(p.ang);
    const nx = -s * p.width * p.side, ny = c * p.width * p.side;
    const r = rng(p.seed);
    ctx.beginPath();
    ctx.moveTo(p.x0, p.y0);
    ctx.lineTo(p.x0 + c * L, p.y0 + s * L);
    // 反対側の縁はなみうつ
    const m = 8;
    for (let i = m; i >= 0; i--) {
      const f = i / m, wv = Math.sin(f * Math.PI) * (0.55 + r() * 0.45) + 0.15;
      ctx.lineTo(p.x0 + c * L * f + nx * wv, p.y0 + s * L * f + ny * wv);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    for (let i = 0; i < p.holes; i++) {
      const f = r(), q = 0.2 + r() * 0.6;
      ctx.beginPath();
      ctx.arc(p.x0 + c * L * f + nx * q * Math.sin(f * Math.PI), p.y0 + s * L * f + ny * q * Math.sin(f * Math.PI), (0.6 + r() * 1.8) * u, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  } else if (p.kind === 'mottle') {
    // ひびに沿った、とがった面（半透明）に細かい穴
    const r = rng(p.seed), c = Math.cos(p.ang), s = Math.sin(p.ang), sc = Math.min(1, 0.3 + g);
    const nv = 5 + Math.floor(r() * 3);
    ctx.beginPath();
    for (let i = 0; i < nv; i++) {
      const a = (i / nv) * TAU + (r() - 0.5) * 0.7, rr = (0.45 + r() * 0.65) * p.R * sc;
      const ex = Math.cos(a) * rr, ey = Math.sin(a) * rr * 0.45;
      const x = p.x + ex * c - ey * s, y = p.y + ex * s + ey * c;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    for (let i = 0; i < p.holes; i++) {
      const a = r() * TAU, d = Math.pow(r(), 0.5) * p.R * sc;
      const ex = Math.cos(a) * d, ey = Math.sin(a) * d * 0.45;
      ctx.beginPath();
      ctx.arc(p.x + ex * c - ey * s, p.y + ex * s + ey * c, (0.7 + Math.pow(r(), 2) * 2.2) * u, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  } else if (p.kind === 'dot') {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, TAU);
    ctx.fill();
  }
}

/** goo 部品をレイヤーに描き、ぼかしてからしきい値で切って、溶けたような丸い縁にする */
function drawGoo(out, data, upto, kind, opacity, layers) {
  const { w, h, u } = data;
  const G = layers['g' + kind] || (layers['g' + kind] = makeCanvas(w, h));
  const B = layers.gb || (layers.gb = makeCanvas(w, h));
  const g = G.getContext('2d'), b = B.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, w, h);
  g.save();
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';
  let any = false;
  for (const p of data.parts) {
    if (p.goo !== kind) continue;
    const t = clamp((upto - p.t0) / Math.max(0.0001, p.t1 - p.t0));
    if (t <= 0) continue;
    any = true;
    drawPart(g, p, t, u);
  }
  g.restore();
  if (!any) return;
  b.clearRect(0, 0, w, h);
  b.save();
  b.filter = `blur(${0.8 * u}px)`;
  b.drawImage(G, 0, 0);
  b.restore();
  const img = b.getImageData(0, 0, w, h), d = img.data;
  // しきい値（0.42〜0.58 をなめらかに）
  for (let i = 3; i < d.length; i += 4) {
    const v = d[i] / 255;
    const x = Math.min(1, Math.max(0, (v - 0.42) / 0.16));
    d[i] = Math.round(x * x * (3 - 2 * x) * 255 * opacity);
    d[i - 1] = d[i - 2] = d[i - 3] = 255;
  }
  b.putImageData(img, 0, 0);
  out.drawImage(B, 0, 0);
}

/** upto（0..1）までに現れたひびを描く。tone: 'white' | 'black'。glow でうっすら光をにじませる */
export function drawScreenCracks(ctx, data, upto = 1, tone = 'white', layers = {}) {
  const { w, h, u } = data;
  const A = layers.a || (layers.a = makeCanvas(w, h));
  const a = A.getContext('2d');
  a.clearRect(0, 0, w, h);
  a.save();
  a.lineCap = 'round';
  a.lineJoin = 'round';
  a.strokeStyle = '#fff';
  a.fillStyle = '#fff';
  let hasGoo = false;
  for (const p of data.parts) {
    if (p.goo) { hasGoo = true; continue; }
    const g = clamp((upto - p.t0) / Math.max(0.0001, p.t1 - p.t0));
    if (g <= 0) continue;
    drawPart(a, p, g, u);
  }
  a.restore();
  if (hasGoo) {
    drawGoo(a, data, upto, 1, 1, layers);
    drawGoo(a, data, upto, 2, 0.6, layers);
  }
  if (tone === 'black') {
    a.save();
    a.globalCompositeOperation = 'source-in';
    a.fillStyle = '#000';
    a.fillRect(0, 0, w, h);
    a.restore();
  }
  // にじみ（ぼかした複製を下に）→ 本体
  ctx.save();
  ctx.filter = `blur(${2.5 * u}px)`;
  ctx.globalAlpha = 0.75;
  ctx.drawImage(A, 0, 0);
  ctx.filter = `blur(${8 * u}px)`;
  ctx.globalAlpha = 0.45;
  ctx.drawImage(A, 0, 0);
  ctx.restore();
  ctx.drawImage(A, 0, 0);
}

/*
 * 「ガラスが割れる（白／黒）」の動き（TK 2026-12-01 で OK のもの）
 *   ・バンッ：画面の周りのひび → 中ほど → 中央のひび、の3段階で一気に出る（0 / 1/12 / 1/6 秒）
 *   ・段階ごとに画面が揺れて、すぐ収まる（中央のときがいちばん大きい）
 *   ・段階ごとに、ひびの出た場所から細かいガラス片がキラッと光りながらこぼれ落ちる（あとから追加では落ちない）
 * ひびの絵は3枚だけなので、はじめに描いておき、あとは揺れの分ずらして重ねる。
 */
const BREAK_STEPS = [{ t: 0, k: 0.55, amp: 9 }, { t: 1 / 12, k: 0.3, amp: 7 }, { t: 1 / 6, k: -1, amp: 14 }];

export function prepareGlassBreak({ w, h, seed = 2, tone = 'white', shake = 1, shards = 1 }) {
  const d = buildScreenCracks({ w, h, seed, detail: 0, organic: 1 });
  const u = d.u, hub = d.hubs[0];
  const pos = p => {
    if (p.pts) return p.kind === 'line' ? p.pts[0] : p.pts[Math.floor(p.pts.length / 2)];
    if (p.beads) return p.beads[Math.floor(p.beads.length / 2)];
    if (p.x0 !== undefined) return [(p.x0 + (p.x1 ?? p.x0)) / 2, (p.y0 + (p.y1 ?? p.y0)) / 2];
    return [p.x, p.y];
  };
  const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - hub.x, y - hub.y)));
  const r = rng(4242);
  const keyed = d.parts.map(p => { const [x, y] = pos(p); return { p, x, y, k: Math.hypot(x - hub.x, y - hub.y) / far + (r() - 0.5) * 0.08 }; });
  // 3段階のひびの絵（揺れではみ出す分の余白をつける）
  const pad = Math.ceil(30 * u * Math.max(1, shake));
  const layers = {};
  const frames = BREAK_STEPS.map(s => {
    const c = makeCanvas(w + pad * 2, h + pad * 2);
    const x = c.getContext('2d');
    x.translate(pad, pad);
    drawScreenCracks(x, { ...d, parts: keyed.filter(o => o.k >= s.k).map(o => o.p) }, 1, tone, layers);
    return c;
  });
  // 揺れ
  const sr = rng(99);
  const imp = BREAK_STEPS.map(s => ({ ...s, ax: sr() < 0.5 ? -1 : 1, ay: (sr() - 0.5) * 1.6, ph: sr() * 6 }));
  // 破片（24fps で作った動きを秒になおす）
  const fr = rng(777), frags = [];
  const srcs = keyed.filter(o => ['chip', 'streak', 'band', 'spike', 'beads'].includes(o.p.kind));
  const spawn = (f, kMin, kMax, n) => {
    const pool = srcs.filter(o => o.k >= kMin && o.k < kMax);
    for (let i = 0; i < n && pool.length; i++) {
      const o = pool[Math.floor(fr() * pool.length)];
      const s = (1.2 + Math.pow(fr(), 2) * 4.5) * u, nv = 3 + Math.floor(fr() * 2);
      const shape = Array.from({ length: nv }, (_, j) => { const a = (j / nv) * TAU + (fr() - 0.5) * 0.9, rr = s * (0.5 + fr() * 0.7); return [Math.cos(a) * rr, Math.sin(a) * rr * (0.4 + fr() * 0.6)]; });
      frags.push({ f0: f + Math.floor(fr() * 3), x: o.x + (fr() - 0.5) * 30 * u, y: o.y + (fr() - 0.5) * 20 * u, vx: (fr() - 0.5) * 1.6 * u, vy: (-0.6 + fr() * 1.4) * u, rot: fr() * 6, vr: (fr() - 0.5) * 0.5, shape, a: 0.65 + fr() * 0.35 });
    }
  };
  spawn(0, 0.55, 9, Math.round(34 * shards)); spawn(2, 0.3, 0.55, Math.round(26 * shards)); spawn(4, -1, 0.3, Math.round(40 * shards));
  return { w, h, u, pad, frames, imp, frags, shake, hub, col: tone === 'black' ? '0,0,0' : '255,255,255' };
}

/** sec 秒目の絵を描く */
export function drawGlassBreak(ctx, sec, st) {
  const { u, pad, frames, imp, frags, shake, col, h } = st;
  let idx = -1;
  BREAK_STEPS.forEach((s, i) => { if (sec >= s.t - 1e-6) idx = i; });
  if (idx < 0) return;
  const f = sec * 24; // 24fps のコマ数で数える
  let sx = 0, sy = 0;
  for (const s of imp) {
    const t = f - s.t * 24;
    if (t < 0) continue;
    const e = Math.exp(-t / 2.6) * s.amp * u * shake;
    sx += s.ax * Math.cos(t * 2.1 + s.ph) * e;
    sy += s.ay * Math.sin(t * 2.6 + s.ph) * e;
  }
  // 揺れは整数ピクセルにまるめる（収まったあとのコマが同じ絵になり、APNG が軽くなる）
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  ctx.drawImage(frames[idx], -pad, -pad);
  const g = 0.42 * u;
  ctx.fillStyle = `rgb(${col})`;
  ctx.shadowColor = `rgba(${col},0.8)`;
  ctx.shadowBlur = 3 * u;
  for (const p of frags) {
    const tt = f - p.f0;
    if (tt < 0) continue;
    const x = p.x + p.vx * tt, y = p.y + p.vy * tt + 0.5 * g * tt * tt;
    if (y > h + 20 * u) continue;
    const rot = p.rot + p.vr * tt, glint = 0.55 + 0.45 * Math.abs(Math.cos(rot * 1.7));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = p.a * glint * Math.min(1, (tt + 1) / 2);
    ctx.beginPath();
    p.shape.forEach(([a, b], j) => (j ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
