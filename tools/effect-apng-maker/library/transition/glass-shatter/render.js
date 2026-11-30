import { rng, clamp, span, TAU, glowDot } from '../../kit.js';

/*
 * ガラスが割れる（場面転換）
 * 割れる中心から放射状のひびと輪のひびで画面を破片に分ける。ひびは細かく折れ曲がった線で、となりの破片と共有する。
 * 時間 q（0..1）で
 *   0〜0.3  中心が光り、ひびが中心から外へ走る
 *   0.3〜   破片が中心に近いものから順に落ちる（または手前に飛び散る）
 * 覆うとき（out）: ガラス＝いまの場面。破片の形に穴をあけた「選んだ色」を描くので、破片が落ちると色が見える。
 *                 画像を選んだときは、破片に画像を写して落とす。
 * 現れるとき（in / inout の後半）: ガラス＝選んだ色（または画像）。割れ落ちると次の場面が見える。
 */

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** 2点のあいだを、細かく折れ曲がったひびの線にする（両端は動かさない） */
function jagged(a, b, r, amp, depth) {
  let pts = [a, b];
  let k = amp;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      const off = (r() - 0.5) * 2 * k * len;
      const t = 0.4 + r() * 0.2;
      next.push([ax + dx * t - dy / len * off, ay + dy * t + dx / len * off], pts[i + 1]);
    }
    pts = next;
    k *= 0.6;
  }
  return pts;
}

export default {
  setup(P, S) {
    const { w, h } = S;
    const u = h / 540;
    const r = rng(S.seed * 11 + 7);
    const cx = P.center.x * w, cy = P.center.y * h;
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy)) * 1.08;
    const k = P.pieces ?? 1;
    const A = Math.max(6, Math.round(10 * k));
    const K = Math.max(3, Math.round(4.5 * k));

    // 頂点 V[ring][ray]（ring 0 は中心）。放射の向きと輪の半径を少しずつずらす
    const base = r() * TAU;
    const angles = Array.from({ length: A }, (_, a) => base + (a + (r() - 0.5) * 0.6) * TAU / A);
    const curve = x => Math.pow(x, 1.5);
    const V = [];
    let vid = 0;
    for (let ring = 0; ring <= K; ring++) {
      const row = [];
      for (let a = 0; a < A; a++) {
        if (ring === 0) { row.push(a === 0 ? { id: vid++, p: [cx, cy] } : row[0]); continue; }
        const gap = curve(ring / K) - curve((ring - 1) / K);
        const rad = ring === K ? far * 1.3 : far * (curve(ring / K) + (r() - 0.5) * gap * 0.6);
        const ang = angles[a] + (ring === K ? 0 : (r() - 0.5) * 0.4 * TAU / A);
        row.push({ id: vid++, p: [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad] });
      }
      V.push(row);
    }
    const radial = pt => Math.hypot(pt[0] - cx, pt[1] - cy) / far;

    // ひび（辺）。となりの破片と同じ線を使う
    const edges = new Map();
    const edge = (A0, B0, kind) => {
      const key = A0.id < B0.id ? `${A0.id}-${B0.id}` : `${B0.id}-${A0.id}`;
      let e = edges.get(key);
      if (!e) {
        // 中心に近い端から遠い端へ
        const [n, f] = radial(A0.p) <= radial(B0.p) ? [A0, B0] : [B0, A0];
        const len = Math.hypot(f.p[0] - n.p[0], f.p[1] - n.p[1]);
        const amp = kind === 'ray' ? 0.05 : 0.09;
        const pts = jagged(n.p, f.p, r, amp, len > 120 * u ? 4 : 3);
        const reach = Math.max(radial(n.p), radial(f.p));
        const t = kind === 'ray' ? 0.02 + 0.1 * radial(n.p) : kind === 'ring' ? 0.08 + 0.14 * reach + r() * 0.04 : 0.14 + 0.12 * reach + r() * 0.05;
        e = { from: n.id, pts, t, kind, bright: 0.7 + r() * 0.3, shards: [] };
        edges.set(key, e);
      }
      // A0 → B0 の向きの点の列
      return { e, pts: e.from === A0.id ? e.pts : e.pts.slice().reverse() };
    };

    const shards = [];
    const addShard = (verts, kinds) => {
      const parts = verts.map((v, i) => edge(v, verts[(i + 1) % verts.length], kinds[i]));
      const pts = [];
      parts.forEach(({ pts: ep }) => { for (let i = 0; i < ep.length - 1; i++) pts.push(ep[i]); });
      let mx = 0, my = 0;
      verts.forEach(v => { mx += v.p[0]; my += v.p[1]; });
      mx /= verts.length;
      my /= verts.length;
      const d = Math.hypot(mx - cx, my - cy) / far;
      const s = {
        pts, mx, my, d, dir: Math.atan2(my - cy, mx - cx),
        tsFall: 0.42 + 0.22 * d + r() * 0.07,
        tsBurst: 0.4 + 0.12 * d + r() * 0.05,
        spin: (r() - 0.5) * 6,
        drift: (r() - 0.5) * 0.25,
        pop: 0.4 + r() * 0.6,
        sheen: 0.02 + r() * 0.04,
        sheenPhase: r() * TAU
      };
      parts.forEach(({ e }) => e.shards.push(s));
      shards.push(s);
    };
    for (let ring = 0; ring < K; ring++) {
      for (let a = 0; a < A; a++) {
        const a2 = (a + 1) % A;
        if (ring === 0) {
          addShard([V[0][0], V[1][a], V[1][a2]], ['ray', 'ring', 'ray']);
          continue;
        }
        const p00 = V[ring][a], p01 = V[ring][a2], p10 = V[ring + 1][a], p11 = V[ring + 1][a2];
        // 外側の大きな破片は2つに割る。内側はそのまま（四角い破片）にすることもある
        if (ring >= 1 && (ring > K * 0.4 || r() < 0.5)) {
          if (r() < 0.5) {
            addShard([p00, p10, p11], ['ray', 'ring', 'diag']);
            addShard([p00, p11, p01], ['diag', 'ray', 'ring']);
          } else {
            addShard([p00, p10, p01], ['ray', 'diag', 'ring']);
            addShard([p10, p11, p01], ['ring', 'ray', 'diag']);
          }
        } else {
          addShard([p00, p10, p11, p01], ['ray', 'ring', 'ray', 'ring']);
        }
      }
    }
    const tsOf = s => (P.fall === 'burst' ? s.tsBurst : s.tsFall);
    const firstFall = P.crackOnly ? Infinity : Math.min(...shards.map(tsOf));
    const edgeList = [...edges.values()];
    edgeList.forEach(e => { e.loose = P.crackOnly ? Infinity : Math.min(...e.shards.map(tsOf)); });
    if (P.crackOnly) {
      // ひびだけ（ガラスの「ひびが入る」で使う）：割れ落ちないので、外側の輪のひびは間引いて、放射のひびを目立たせる
      edgeList.forEach(e => {
        if (e.kind === 'ray') return;
        const reach = Math.max(...e.pts.map(radial));
        e.hidden = r() < (e.kind === 'diag' ? 0.35 : 0) + clamp((reach - 0.25) / 0.5) * 0.85;
      });
    }

    // 細かいガラスの粒
    const dust = Array.from({ length: Math.round(90 * k) }, () => ({
      a: r() * TAU, d: Math.pow(r(), 0.7) * far * 0.6, ts: 0.3 + r() * 0.25, v: 0.6 + r() * 1.2, s: 1 + r() * 2.5, spin: (r() - 0.5) * 20
    }));

    // ガラスに写す絵（画像を画面いっぱいに切り抜く）
    let content = null;
    if (P.image) {
      content = makeCanvas(w, h);
      const x = content.getContext('2d');
      const iw = P.image.width, ih = P.image.height;
      const s = Math.max(w / iw, h / ih);
      x.drawImage(P.image, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
    }
    // 当たったところの細かい砕け（小さな三角形）
    const crush = Array.from({ length: 26 }, () => {
      const ang = r() * TAU, rad = Math.pow(r(), 1.5) * 22, s = 3 + r() * 7;
      const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad, b = r() * TAU;
      return [x + Math.cos(b) * s, y + Math.sin(b) * s, x + Math.cos(b + 2.2) * s, y + Math.sin(b + 2.2) * s, x + Math.cos(b + 4.1) * s * 0.6, y + Math.sin(b + 4.1) * s * 0.6, 0.12 + r() * 0.3];
    });
    return { cx, cy, far, shards, edges: edgeList, dust, firstFall, content, crush };
  },

  cover(ctx, p, P, st, S) {
    const { w, h } = S;
    const u = h / 540;
    const revealing = !!S.revealing;
    const q = revealing ? 1 - p : p;
    const burst = P.fall === 'burst';
    const { cx, cy, far, shards, content, firstFall } = st;
    // 破片に写すもの：現れるときは色か画像、覆うときは画像（なければ穴）
    const paneFill = P.crackOnly ? null : revealing ? (content || P.color) : content;
    const endFade = 1 - span(q, 0.9, 1);

    const fillPane = () => {
      if (typeof paneFill === 'string') { ctx.fillStyle = paneFill; ctx.fillRect(0, 0, w, h); } else ctx.drawImage(paneFill, 0, 0);
    };
    const tracePoly = pts => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
    // 破片の動き：平行移動・回転（破片の重心まわり）・拡大・不透明度
    const STILL = { dx: 0, dy: 0, rot: 0, sc: 1, alpha: 1 };
    const motion = s => {
      const tau = q - (burst ? s.tsBurst : s.tsFall);
      if (tau <= 0) return null;
      if (burst) {
        const out = (0.35 + s.d) * far * (tau * 2.6 + tau * tau * 4);
        return {
          dx: Math.cos(s.dir) * out, dy: Math.sin(s.dir) * out + h * 1.2 * tau * tau,
          rot: s.spin * tau * 1.4, sc: 1 + tau * 3.2, alpha: clamp(1 - tau / 0.3) * endFade, tau
        };
      }
      const popK = Math.min(1, tau * 12) * s.pop * 16 * u;
      return {
        dx: s.drift * w * tau + Math.cos(s.dir) * popK,
        dy: h * 20 * tau * tau + Math.sin(s.dir) * popK,
        rot: s.spin * tau, sc: 1, alpha: endFade, tau
      };
    };
    const applyMotion = (s, m) => {
      ctx.translate(s.mx + m.dx, s.my + m.dy);
      ctx.rotate(m.rot);
      ctx.scale(m.sc, m.sc);
      ctx.translate(-s.mx, -s.my);
    };

    const started = q >= firstFall;
    const moving = shards.map(s => motion(s));

    // 1. 後ろの色（覆うとき）。どれかの破片が落ちはじめてから
    if (!revealing && started) {
      ctx.fillStyle = P.color;
      ctx.fillRect(0, 0, w, h);
      if (!content) {
        // 破片の形に穴をあける（いまの場面がガラスとして見える）。落ちていく破片は、だんだん色に沈む
        ctx.globalCompositeOperation = 'destination-out';
        shards.forEach((s, i) => {
          const m = moving[i] || STILL;
          const hole = m.alpha * (m.tau ? 1 - clamp(m.tau / 0.3) ** 1.5 : 1);
          if (hole <= 0) return;
          ctx.save();
          ctx.globalAlpha = hole;
          applyMotion(s, m);
          tracePoly(s.pts);
          ctx.fill();
          ctx.restore();
        });
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // 2. ガラスの中身（色・画像）
    if (paneFill) {
      if (!started) fillPane();
      else {
        shards.forEach((s, i) => {
          const m = moving[i] || STILL;
          if (m.alpha <= 0) return;
          ctx.save();
          ctx.globalAlpha = m.alpha;
          applyMotion(s, m);
          tracePoly(s.pts);
          ctx.clip();
          fillPane();
          ctx.restore();
        });
      }
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 3. ひび（まだはまっている破片のあいだ）。中心に近い端からのびる
    for (const e of st.edges) {
      if (e.hidden || q >= e.loose + 0.02) continue;
      const g = clamp((q - e.t) / 0.05);
      if (g <= 0) continue;
      const n = Math.max(2, Math.ceil(e.pts.length * g));
      ctx.beginPath();
      ctx.moveTo(e.pts[0][0], e.pts[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(e.pts[i][0], e.pts[i][1]);
      const a = clamp((q - e.t) / 0.02);
      const bold = P.crackOnly ? 1.35 : 1; // ひびだけのときは、ひびが主役なので少し太く
      ctx.strokeStyle = `rgba(0,0,0,${(P.crackOnly ? 0.42 : 0.28) * a})`;
      ctx.lineWidth = 2.6 * u * bold;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, e.bright * bold) * a * (e.kind === 'ray' ? 1 : 0.8)})`;
      ctx.lineWidth = (e.kind === 'ray' ? 1.4 : 1.05) * u * bold;
      ctx.stroke();
    }

    // 3b. 当たったところの細かく砕けた白い跡
    if (q > 0.02 && q < firstFall + 0.05) {
      const a = clamp((q - 0.02) / 0.04) * (1 - span(q, firstFall, firstFall + 0.05));
      ctx.save();
      ctx.globalAlpha = a;
      for (const c of st.crush) {
        ctx.beginPath();
        ctx.moveTo(cx + c[0] * u, cy + c[1] * u);
        ctx.lineTo(cx + c[2] * u, cy + c[3] * u);
        ctx.lineTo(cx + c[4] * u, cy + c[5] * u);
        ctx.closePath();
        ctx.fillStyle = `rgba(255,255,255,${c[6]})`;
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. 落ちていく破片のつやとふち（回転で光の当たり方が変わる）
    shards.forEach((s, i) => {
      const m = moving[i];
      if (!m || m.alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = m.alpha;
      applyMotion(s, m);
      tracePoly(s.pts);
      const sk = typeof paneFill === 'string' ? 0.5 : 1; // 色のガラスは、つやを控えめに
      ctx.fillStyle = `rgba(255,255,255,${sk * (s.sheen + 0.08 * Math.abs(Math.sin(s.sheenPhase + m.rot * 2)) ** 3)})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.9 * u / m.sc;
      ctx.stroke();
      ctx.restore();
    });

    // 5. 割れた瞬間の光
    if (q < 0.16) {
      const flash = 1 - span(q, 0.02, 0.16);
      glowDot(ctx, cx, cy, 90 * u * (0.6 + q * 4), '#ffffff', 0.9 * flash);
      ctx.save();
      ctx.globalAlpha = 0.3 * flash;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 6. 細かいガラスの粒
    for (const g of (P.crackOnly ? [] : st.dust)) {
      const tau = q - g.ts;
      if (tau <= 0) continue;
      const x = cx + Math.cos(g.a) * (g.d + far * 0.5 * g.v * tau);
      const y = cy + Math.sin(g.a) * (g.d + far * 0.5 * g.v * tau) + h * 6 * tau * tau;
      const a = clamp(1 - tau / 0.5) * endFade;
      if (a <= 0 || y > h + 20) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(g.spin * tau);
      ctx.globalAlpha = a * (0.5 + 0.5 * Math.abs(Math.sin(g.spin * tau * 2)));
      ctx.fillStyle = '#ffffff';
      const s = g.s * u;
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.4);
      ctx.lineTo(s, -s * 0.8);
      ctx.lineTo(s * 0.2, s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
};
