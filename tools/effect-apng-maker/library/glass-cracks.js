/*
 * 演出APNGメーカー — ガラスのひびの形（ひびが入る／割れる で使う）
 * 参考：手描きのひび（細長いくさび形の割れ目が放射状にのび、中心は細かく砕け、ところどころ輪のひびでつながる）。
 * buildCracks() は「最後にこうなる」ひびの形を、描く部品の一覧で返す。各部品は t（0..1、中心から何番目に走るか）を持つので、
 * drawCracks(ctx, cracks, upto) の upto を 0→1 に進めると、ひびが中心から外へ走るアニメーションになる。
 */
import { rng, clamp, TAU } from './kit.js';

// 形の種類（参考画像の系統）
export const CRACK_STYLES = {
  // A 丸く割れる：外側に大きな輪のひび、その内側に扇形の破片
  round: { rad: [11, 15], len: [0.9, 0.97], rings: [[0.4, 0.35]], roundRing: 0.9, crush: 0.6, sliver: 1.2, branch: 0.25, hair: 0.3, stopAtRing: true },
  // B 細かい蜘蛛の巣：輪のひびが何重にも入る
  web: { rad: [16, 22], len: [0.55, 1.0], rings: [[0.18, 0.7], [0.32, 0.6], [0.5, 0.5], [0.7, 0.35]], crush: 1, sliver: 0.9, branch: 0.4, hair: 0.6 },
  // C 放射：長いくさびが四方へのび、輪のひびは少ない
  star: { rad: [12, 16], len: [0.45, 1.05], rings: [[0.22, 0.45]], crush: 0.8, sliver: 1.5, branch: 0.55, hair: 0.4 },
  // D 中心が砕ける：中心に細かい破片が密集し、短いひびが広がる
  crushed: { rad: [18, 26], len: [0.3, 0.75], rings: [[0.12, 0.8], [0.22, 0.6], [0.36, 0.3]], crush: 2.2, sliver: 0.8, branch: 0.6, hair: 1 },
  // E 細いひび：細くて淡い線が広がる
  fine: { rad: [14, 18], len: [0.5, 1.0], rings: [[0.3, 0.4], [0.6, 0.25]], crush: 0.5, sliver: 0.45, branch: 0.5, hair: 0.8, faint: true },
  // F 大きく割れる：本数が少なく、大きな角ばった破片
  shards: { rad: [7, 9], len: [0.75, 1.05], rings: [[0.4, 0.8], [0.75, 0.5]], crush: 0.4, sliver: 1.8, branch: 0.3, hair: 0.2, angular: true }
};

/** 中心から外へ、少しずつ向きを変えながらのびる線 */
function walk(r, x, y, ang, len, step, wobble, kink) {
  const pts = [[x, y]];
  let d = 0;
  while (d < len) {
    const s = Math.min(step * (0.6 + r() * 0.8), len - d);
    ang += (r() - 0.5) * wobble + (r() < kink ? (r() - 0.5) * 0.7 : 0);
    x += Math.cos(ang) * s;
    y += Math.sin(ang) * s;
    d += s;
    pts.push([x, y]);
  }
  return pts;
}

/** 2点のあいだの折れ曲がった線 */
function jag(r, a, b, amp, depth) {
  let pts = [a, b];
  let k = amp;
  for (let i = 0; i < depth; i++) {
    const next = [pts[0]];
    for (let j = 0; j < pts.length - 1; j++) {
      const [ax, ay] = pts[j], [bx, by] = pts[j + 1];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      const off = (r() - 0.5) * 2 * k * len;
      const t = 0.35 + r() * 0.3;
      next.push([ax + dx * t - dy / len * off, ay + dy * t + dx / len * off], pts[j + 1]);
    }
    pts = next;
    k *= 0.55;
  }
  return pts;
}

/**
 * ひびの形を作る。R はひびの届く半径（px）、u は大きさの単位（h/540）。
 * 返り値：{ parts: [{ kind: 'sliver'|'line', pts, width?, alpha, t }] , cx, cy, R }
 */
export function buildCracks({ style = 'star', seed = 1, cx, cy, R, u = 1, density = 1, aspect = 16 / 9 }) {
  const st = CRACK_STYLES[style] || CRACK_STYLES.star;
  const r = rng(seed * 101 + 13);
  const parts = [];
  // 横長の画面：ひびが届く範囲は縦の半径 R、横の半径 R*aspect の楕円。向きごとの届く距離 E(ang)
  const Rx = R * aspect;
  const E = ang => (Rx * R) / Math.hypot(R * Math.cos(ang), Rx * Math.sin(ang));
  const nd = (x, y) => Math.hypot((x - cx) / aspect, y - cy) / R; // 楕円で測った中心からの近さ（0..1）
  // 横に長いぶん、ひびの本数も増やす
  const n = Math.round((st.rad[0] + r() * (st.rad[1] - st.rad[0])) * density * (1 + aspect) / 2);
  const crushR = (10 + 10 * st.crush) * u;

  // 1. 放射のひび（くさび形）。角度は不ぞろいに
  const base = r() * TAU;
  const angs = [];
  // 楕円のふちで間隔がそろうように、届く距離に比例した密度で向きを決める
  const G = 720, cdf = [0];
  for (let k = 0; k < G; k++) cdf.push(cdf[k] + E(base + (k + 0.5) / G * TAU));
  const angAt = f => {
    const target = f * cdf[G];
    let k = 0;
    while (k < G - 1 && cdf[k + 1] < target) k++;
    return base + (k + (target - cdf[k]) / (cdf[k + 1] - cdf[k])) / G * TAU;
  };
  for (let i = 0; i < n; i++) angs.push(angAt((i + 0.5 + (r() - 0.5) * 0.8) / n));
  angs.sort((a, b) => a - b);
  const radials = angs.map(ang => {
    const len = E(ang) * (st.len[0] + r() * (st.len[1] - st.len[0]));
    const start = crushR * (0.3 + r() * 0.7);
    // ほぼまっすぐで、ところどころで折れる
    const pts = walk(r, cx + Math.cos(ang) * start, cy + Math.sin(ang) * start, ang, len - start, (st.angular ? 70 : 42) * u, 0.05, st.angular ? 0.3 : 0.22);
    const width = (3 + r() * 7) * st.sliver * u;
    parts.push({ kind: 'sliver', pts, width, spindle: r() < 0.45, alpha: st.faint ? 0.55 : 0.95, t0: 0, t1: 0.55 + 0.4 * (len / E(ang)) });
    return { ang, len, pts };
  });

  // 2. 枝分かれ
  for (const rd of radials) {
    const m = rd.pts.length;
    for (let j = 2; j < m - 1; j++) {
      if (r() > st.branch * 0.35) continue;
      const [x, y] = rd.pts[j];
      const near = nd(x, y);
      const ang = Math.atan2(y - cy, x - cx) + (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.5);
      const len = (1 - near) * E(ang) * (0.15 + r() * 0.35);
      if (len < 12 * u) continue;
      const pts = walk(r, x, y, ang, len, 30 * u, 0.06, 0.2);
      const t0 = 0.55 * near;
      parts.push(r() < 0.55
        ? { kind: 'sliver', pts, spindle: true, width: (2 + r() * 4) * st.sliver * u, alpha: st.faint ? 0.5 : 0.85, t0, t1: t0 + 0.25 }
        : { kind: 'line', pts, width: 0.9 * u, alpha: st.faint ? 0.45 : 0.75, t0, t1: t0 + 0.25 });
    }
  }

  // 3. 輪のひび：となりあう放射のひびの間を、折れ曲がった線でつなぐ
  const pointAt = (rd, dist) => {
    for (let j = 1; j < rd.pts.length; j++) {
      if (nd(rd.pts[j][0], rd.pts[j][1]) * R >= dist) return rd.pts[j];
    }
    return null;
  };
  for (const [frac, prob] of st.rings) {
    for (let i = 0; i < radials.length; i++) {
      if (r() > prob) continue;
      const a = radials[i], b = radials[(i + 1) % radials.length];
      const ra = R * frac * (0.85 + r() * 0.3), rb = st.stopAtRing ? ra * (0.95 + r() * 0.1) : R * frac * (0.85 + r() * 0.3);
      const pa = pointAt(a, ra), pb = pointAt(b, rb);
      if (!pa || !pb) continue;
      // 丸く割れる形は、弧に沿わせる
      let pts;
      if (st.stopAtRing && frac > 0.9) {
        const a0 = Math.atan2(pa[1] - cy, pa[0] - cx);
        let a1 = Math.atan2(pb[1] - cy, pb[0] - cx);
        while (a1 < a0) a1 += TAU;
        const rr0 = Math.hypot(pa[0] - cx, pa[1] - cy), rr1 = Math.hypot(pb[0] - cx, pb[1] - cy);
        pts = Array.from({ length: 7 }, (_, k) => {
          const f = k / 6, an = a0 + (a1 - a0) * f, rr = rr0 + (rr1 - rr0) * f + (k > 0 && k < 6 ? (r() - 0.5) * 10 * u : 0);
          return [cx + Math.cos(an) * rr, cy + Math.sin(an) * rr];
        });
      } else pts = jag(r, pa, pb, st.angular ? 0.06 : 0.1, 2);
      const t0 = 0.5 * frac + 0.1;
      if (r() < 0.6 * st.sliver) parts.push({ kind: 'sliver', pts, spindle: true, width: (2 + r() * 5) * st.sliver * u, alpha: st.faint ? 0.5 : 0.85, t0, t1: t0 + 0.3 });
      else parts.push({ kind: 'line', pts, width: (0.8 + r() * 0.5) * u, alpha: st.faint ? 0.45 : 0.8, t0, t1: t0 + 0.3 });
    }
  }

  // 3b. 丸く割れる形：外側をぐるりと囲む輪のひび（ところどころ切れる）
  if (st.roundRing) {
    const N = 64, ph = r() * TAU;
    const ring = Array.from({ length: N + 1 }, (_, i) => {
      const an = base + (i / N) * TAU;
      const rr = E(an) * st.roundRing * (1 + 0.035 * Math.sin(an * 3 + ph) + (r() - 0.5) * 0.02);
      return [cx + Math.cos(an) * rr, cy + Math.sin(an) * rr];
    });
    let i = 0;
    while (i < N) {
      const len = 3 + Math.floor(r() * 6);
      const seg = ring.slice(i, Math.min(N, i + len) + 1);
      i += len;
      if (r() < 0.12 || seg.length < 2) continue; // ところどころ切れる
      const t0 = 0.6 + 0.25 * (i / N);
      parts.push(r() < 0.6
        ? { kind: 'sliver', pts: seg, spindle: true, width: (2 + r() * 4) * st.sliver * u, alpha: 0.9, t0, t1: t0 + 0.12 }
        : { kind: 'line', pts: seg, width: 1.1 * u, alpha: 0.85, t0, t1: t0 + 0.12 });
    }
    // 輪の外へ少しだけはみ出すひび
    for (let k = 0; k < 4; k++) {
      const an = r() * TAU, rr = E(an) * st.roundRing;
      const pts = walk(r, cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, an + (r() - 0.5) * 0.4, R * (0.08 + r() * 0.15), 20 * u, 0.1, 0.2);
      parts.push({ kind: 'line', pts, width: 0.9 * u, alpha: 0.7, t0: 0.85, t1: 1 });
    }
  }

  // 4. 中心の細かい砕け
  const nCrush = Math.round(30 * st.crush * density);
  for (let i = 0; i < nCrush; i++) {
    const ang = r() * TAU, d = Math.pow(r(), 0.8) * crushR * 2.2;
    const x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d;
    const a2 = r() * TAU, l = (4 + r() * 12) * u;
    // 小さな破片の輪郭（閉じた三角形・四角形）か、短い線
    const pts = r() < 0.35
      ? [[x, y], [x + Math.cos(a2) * l, y + Math.sin(a2) * l]]
      : [[x, y], [x + Math.cos(a2) * l, y + Math.sin(a2) * l], [x + Math.cos(a2 + 1.4 + r()) * l * 0.8, y + Math.sin(a2 + 1.4 + r()) * l * 0.8], [x, y]];
    parts.push({ kind: 'line', crush: true, pts, width: (0.6 + r() * 0.7) * u, alpha: 0.55 + r() * 0.4, t0: 0, t1: 0.12 });
  }

  // 5. 細い髪の毛のようなひび
  const nHair = Math.round(40 * st.hair * density);
  for (let i = 0; i < nHair; i++) {
    const rd = radials[Math.floor(r() * radials.length)];
    const j = 1 + Math.floor(r() * (rd.pts.length - 1));
    const [x, y] = rd.pts[j];
    const ang = Math.atan2(y - cy, x - cx) + (r() - 0.5) * 2.2;
    const pts = walk(r, x, y, ang, (6 + r() * 22) * u, 6 * u, 0.5, 0.2);
    const t0 = 0.55 * nd(x, y) + 0.05;
    parts.push({ kind: 'line', pts, width: 0.55 * u, alpha: 0.35 + r() * 0.3, t0, t1: t0 + 0.1 });
  }
  // sx：太さを決めるときの楕円の横の倍率（drawCracks が使う）
  return { parts, cx, cy, R, sx: aspect };
}

/** 線の両側にずらした輪郭（くさび形：根元が太く、先が細い）。thick(x, y) で場所ごとに太さを変える */
function sliverOutline(pts, width, spindle, thick) {
  const L = [], Rt = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const f = 1 - i / (n - 1);
    // 根元が太いくさび、または中ほどが太い紡錘形。両端（先）は細く閉じる
    const prof = spindle ? Math.pow(Math.sin(Math.PI * (i / (n - 1))), 0.7) : 0.2 + 0.8 * Math.pow(f, 0.7);
    const w = width * prof * thick(p[0], p[1]) * (i === n - 1 ? 0 : 1) / 2;
    L.push([p[0] - dy / len * w, p[1] + dx / len * w]);
    Rt.push([p[0] + dy / len * w, p[1] - dx / len * w]);
  }
  return { L, R: Rt };
}

function trace(ctx, pts, n = pts.length) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
}

/** 線を1区間ずつ描く（区間ごとに太さを変える） */
function strokeVar(ctx, pts, width, thick) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    ctx.lineWidth = width * thick((ax + bx) / 2, (ay + by) / 2);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
}

/**
 * ひびを描く。upto（0..1）まで走ったところを描く。u は大きさの単位。
 * opts.tone: 'white'（白いひび・黒い影）／'black'（黒いひび・白い照り返し）
 * ひびの線は、中心に近いほど太い。
 */
export function drawCracks(ctx, cracks, upto = 1, u = 1, opts = {}) {
  const black = opts.tone === 'black';
  const main = black ? '0,0,0' : '255,255,255';
  const edge = black ? '255,255,255' : '0,0,0';
  const { cx, cy, R } = cracks;
  const sx = cracks.sx || 1;
  const thick = (x, y) => 1 + 1.0 * Math.pow(1 - clamp(Math.hypot((x - cx) / sx, y - cy) / R), 1.6);
  const wedge = (x, y) => Math.sqrt(thick(x, y)); // くさびの幅は控えめに太らせる
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const pass of ['edge', 'main']) {
    for (const p of cracks.parts) {
      const g = clamp((upto - p.t0) / Math.max(0.0001, p.t1 - p.t0));
      if (g <= 0) continue;
      const n = Math.max(2, Math.ceil(p.pts.length * g));
      const pts = g < 1 ? p.pts.slice(0, n) : p.pts;
      if (p.kind === 'sliver') {
        const { L, R: Rr } = sliverOutline(pts, p.width, p.spindle, wedge);
        ctx.beginPath();
        trace(ctx, L);
        for (let i = Rr.length - 1; i >= 0; i--) ctx.lineTo(Rr[i][0], Rr[i][1]);
        ctx.closePath();
        if (pass === 'edge') {
          ctx.fillStyle = `rgba(${edge},${(black ? 0.12 : 0.3) * p.alpha})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${edge},${(black ? 0.3 : 0.35) * p.alpha})`;
          strokeVar(ctx, L, 2.2 * u, thick);
          strokeVar(ctx, Rr, 2.2 * u, thick);
        } else {
          // 割れ目のなか
          ctx.fillStyle = `rgba(${main},${(black ? 0.18 : 0.16) * p.alpha})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${main},${p.alpha})`;
          strokeVar(ctx, L, 0.95 * u, thick);
          strokeVar(ctx, Rr, 0.95 * u, thick);
        }
      } else if (pass === 'edge') {
        ctx.strokeStyle = `rgba(${edge},${(black ? 0.25 : 0.3) * p.alpha})`;
        strokeVar(ctx, pts, p.width + 1.6 * u, thick);
      } else {
        ctx.strokeStyle = `rgba(${main},${p.alpha})`;
        strokeVar(ctx, pts, p.width, thick);
      }
    }
  }
  ctx.restore();
}
