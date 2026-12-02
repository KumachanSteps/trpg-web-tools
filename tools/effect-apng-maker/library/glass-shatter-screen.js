/*
 * 演出APNGメーカー — ひびの入ったガラスが「バリーン」と弾け飛ぶ（TK 2026-12-01 の依頼）
 *   ・ひびの入った画面（glass：場面＋ひびの絵）を、中央のハブのまわりは細かく、外は大きめの破片に分ける
 *   ・中央から順に、破片が外向き・手前に飛び出し、回りながら落ちて消える。うしろは選んだ色（黒／白）、または透明
 *   ・弾けた瞬間に白い光と揺れ、細かなきらめく粉
 * prepareShatter() で破片を作り、drawShatter(ctx, sec, st) で sec 秒目を描く。
 */
import { rng, TAU } from './kit.js';
import { prepareGlassBreak, drawGlassBreak } from './glass-crack-screen.js';

/** 凸多角形 poly を、点 a より点 b に近い側を切り落として返す（ボロノイの作り方） */
function clipHalf(poly, ax, ay, bx, by) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2, nx = bx - ax, ny = by - ay;
  const side = ([x, y]) => (x - mx) * nx + (y - my) * ny; // <= 0 なら a 側
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p);
    if ((sp <= 0) !== (sq <= 0)) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

export function prepareShatter({ w, h, seed = 1, hub, count = 1, tone = 'white' }) {
  const r = rng(seed * 3571 + 3);
  const u = h / 360;
  const hx = hub ? hub.x : w / 2, hy = hub ? hub.y : h / 2;
  const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - hx, y - hy)));
  // 破片の種：ハブのまわりに多く
  const seeds = [];
  const nIn = Math.round(70 * count), nOut = Math.round(60 * count);
  for (let i = 0; i < nIn; i++) {
    const a = r() * TAU, d = Math.pow(r(), 1.4) * far * 0.45;
    seeds.push([hx + Math.cos(a) * d * 1.3, hy + Math.sin(a) * d * 0.9]);
  }
  for (let i = 0; i < nOut; i++) seeds.push([r() * w, r() * h]);
  const rect = [[-2, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2]];
  const pieces = [];
  for (let i = 0; i < seeds.length; i++) {
    const [ax, ay] = seeds[i];
    if (ax < -2 || ax > w + 2 || ay < -2 || ay > h + 2) continue;
    let poly = rect;
    for (let j = 0; j < seeds.length && poly.length; j++) if (j !== i) poly = clipHalf(poly, ax, ay, seeds[j][0], seeds[j][1]);
    if (poly.length < 3) continue;
    let cx = 0, cy = 0;
    poly.forEach(([x, y]) => { cx += x; cy += y; });
    cx /= poly.length; cy /= poly.length;
    const dx = cx - hx, dy = cy - hy, d = Math.hypot(dx, dy) || 1;
    const k = d / far;
    pieces.push({
      poly: poly.map(([x, y]) => [x - cx, y - cy]), cx, cy,
      dirx: dx / d, diry: dy / d, k,
      delay: k * 0.2 + r() * 0.04,                       // 中央から順に
      speed: (260 + 520 * (1 - k) + r() * 160) * u,     // 中央ほど速い
      grow: 0.9 + r() * 1.8 * (1 - k * 0.5),            // 手前に飛んでくる（大きくなる）
      spin: (r() - 0.5) * 7, flip: 3 + r() * 9, flip0: r() * TAU,
      fade0: 0.28 + r() * 0.2
    });
  }
  // 弾けたときの細かい粉
  const dust = Array.from({ length: Math.round(160 * count) }, () => {
    const a = r() * TAU, d = Math.pow(r(), 0.7) * far * 0.35;
    return { x: hx + Math.cos(a) * d * 0.4, y: hy + Math.sin(a) * d * 0.3, vx: Math.cos(a) * (200 + r() * 700) * u, vy: Math.sin(a) * (200 + r() * 700) * u - 80 * u, s: (0.6 + r() * 1.6) * u, life: 0.3 + r() * 0.5, tw: r() * TAU };
  });
  // 破片の縁と粉の色はひびの色に合わせる（黒いひびなら黒）
  return { w, h, u, hx, hy, pieces, dust, edge: tone === 'black' ? '0,0,0' : '255,255,255' };
}

/**
 * sec 秒目（0 = 弾ける瞬間）を描く。
 * glass：場面＋ひびの絵（破片に写す）。bg：うしろの色（'#000' / '#fff'）、null なら透明。
 */
export function drawShatter(ctx, sec, st, glass, bg = '#000') {
  const { w, h, u, hx, hy, pieces, dust, edge = '255,255,255' } = st;
  ctx.save();
  // 揺れ（弾けた瞬間に大きく、すぐ収まる）
  if (sec >= 0) {
    const e = Math.exp(-sec / 0.1) * 12 * u;
    ctx.translate(Math.round(Math.cos(sec * 70) * e), Math.round(Math.sin(sec * 53) * e * 0.6));
  }
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(-40 * u, -40 * u, w + 80 * u, h + 80 * u); }
  else ctx.clearRect(-40 * u, -40 * u, w + 80 * u, h + 80 * u);
  const g = 1400 * u;
  // まだ飛んでいない破片を先に（奥）、飛んでいる破片をあとに（手前）
  const list = pieces.map(p => ({ p, tau: sec - p.delay })).sort((a, b) => (a.tau > 0) - (b.tau > 0) || a.tau - b.tau);
  for (const { p, tau } of list) {
    let x = p.cx, y = p.cy, s = 1, rot = 0, fy = 1, alpha = 1, shade = 0;
    if (tau > 0) {
      x += p.dirx * p.speed * tau;
      y += p.diry * p.speed * tau + 0.5 * g * tau * tau * 0.35;
      s = 1 + p.grow * tau * 1.6;
      rot = p.spin * tau;
      fy = Math.cos(p.flip0 + p.flip * tau);
      alpha = Math.max(0, 1 - Math.max(0, tau - p.fade0) / 0.22);
      shade = Math.min(0.6, tau * 1.2);
      // 中心へ寄せてから外へ（手前に飛ぶ感じ）
      x = hx + (x - hx) * (1 + tau * 0.6);
      y = hy + (y - hy) * (1 + tau * 0.6);
    } else if (sec >= 0) {
      // 飛ぶ直前、少しだけ浮く
      x += p.dirx * 2 * u; y += p.diry * 2 * u;
    }
    if (alpha <= 0) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s * (Math.abs(fy) < 0.08 ? 0.08 * Math.sign(fy || 1) : fy));
    ctx.beginPath();
    p.poly.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.save();
    ctx.clip();
    // 破片の形にうしろの色を抜いてから、ガラスの絵（場面＋ひび）を写す。絵のない所は透けて下の背景が見える
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(glass, -p.cx, -p.cy);
    if (shade > 0) { ctx.fillStyle = `rgba(0,0,0,${shade})`; ctx.fill(); }
    // 面の照り返し（回るとちらっと光る）
    const glint = tau > 0 ? Math.max(0, Math.sin(p.flip0 + p.flip * tau * 1.3)) ** 6 * 0.55 : 0;
    if (glint > 0.01) { ctx.fillStyle = `rgba(${edge},${glint})`; ctx.fill(); }
    ctx.restore();
    if (tau > 0 || sec >= 0) {
      // ガラスの断面の光る縁
      ctx.lineWidth = 1.4 * u / s;
      ctx.strokeStyle = `rgba(${edge},${tau > 0 ? 0.75 : 0.35})`;
      ctx.stroke();
    }
    ctx.restore();
  }
  // 粉
  if (sec > 0) {
    ctx.fillStyle = `rgb(${edge})`;
    for (const d of dust) {
      if (sec > d.life) continue;
      const a = (1 - sec / d.life) * (0.5 + 0.5 * Math.abs(Math.sin(d.tw + sec * 40)));
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(d.x + d.vx * sec, d.y + d.vy * sec + 0.5 * g * sec * sec * 0.3, d.s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // 弾けた瞬間の白い光
  if (sec >= 0 && sec < 0.12) {
    ctx.save();
    ctx.globalAlpha = 0.55 * (1 - sec / 0.12);
    const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, Math.max(w, h) * 0.7);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const TO_COLOR = { black: '#000000', white: '#ffffff', transparent: null };
const BURST = 1.05; // 弾けてから破片がすべて消えるまでの秒数（これより長い分は、ひびの入った画面のまま待つ）

/**
 * 場面転換「ガラスが砕ける（白／黒）」。tone はひびの色。TK 2026-12-02 に整理：
 *   はじまり（start）：cracked ひびの入った状態から砕ける / break 「ガラスが割れる」のひびが入ってから砕ける
 *   覆う（out）：ガラス（いまの場面、または選んだ画像）が砕けて、「砕けたあと」の色（黒／白）の画面になる
 *   現れる（in）：「砕けたあと」の色の画面が砕けて、透明になる（次の場面が見える）
 *   覆って現れる（inout）：前半で色の画面になり、後半でその画面にひびが入って砕け、透明になる
 * 前半・後半それぞれで、ひび → （待つ）→ 砕ける を最後まで見せる（短すぎるときは砕ける動きを速める）。
 */
const CRACK = 0.45; // ひびが入って揺れが収まるまで
const PAUSE = 0.15; // ② で、ひびが入ってから砕けるまでの一瞬の間
export function shatterTransition(tone) {
  return {
    setup(P, S) {
      const { w, h } = S;
      const seed = 1 + (S.seed || 1);
      const gb = prepareGlassBreak({ w, h, seed, tone, shards: 0 });
      const anim = prepareGlassBreak({ w, h, seed, tone, shards: 1 }); // ひびが入る動き（揺れ・こぼれる破片つき）
      const crack = makeCanvas(w, h);
      drawGlassBreak(crack.getContext('2d'), 10, gb);
      const to = TO_COLOR[P.to] !== undefined ? TO_COLOR[P.to] : '#000000';
      // 覆うときのガラスの中身：選んだ画像（なければ透明）
      const base = makeCanvas(w, h), b = base.getContext('2d');
      if (P.image) {
        const iw = P.image.width, ih = P.image.height, k = Math.max(w / iw, h / ih);
        b.drawImage(P.image, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
      }
      // 現れるときのガラスの中身：「砕けたあと」の色の画面（透明を選んだときは画像、なければ透明）
      const board = makeCanvas(w, h), bo = board.getContext('2d');
      if (to) { bo.fillStyle = to; bo.fillRect(0, 0, w, h); } else bo.drawImage(base, 0, 0);
      const withCrack = src => { const c = makeCanvas(w, h), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.drawImage(crack, 0, 0); return c; };
      const sh = prepareShatter({ w, h, seed: S.seed || 1, hub: gb.hub, tone, count: P.pieces ?? 1 });
      // 覆って現れるで「透明」のときは、前半で画像はもう消えているので、後半のガラスは透明（ひびだけ）にする
      const clear = makeCanvas(w, h);
      return { sh, anim, base, board, clear, out: withCrack(base), inn: withCrack(board), innClear: withCrack(clear), to, start: P.start === 'break' ? 'break' : 'cracked' };
    },
    cover(ctx, p, P, st, S) {
      const revealing = !!S.revealing, inout = S.direction === 'inout';
      const q = revealing ? 1 - p : p;                       // この半分の中での進み 0→1
      const D = S.duration * (inout ? 0.5 : 1);
      const local = q * D;
      // inout の後半は、色の画面にまだひびがないので、いつもひびから始める
      const doCrack = st.start === 'break' || (inout && revealing);
      const Tc = doCrack ? Math.min(CRACK, D * 0.35) : 0;
      const room = D - Tc;                                    // ひびのあとに残る時間
      const burstAt = Tc + Math.max(0, room - BURST);         // 時間があれば、ひびの入った画面のまま待ってから砕ける
      const speed = room < BURST ? BURST / room : 1;          // 足りなければ砕ける動きを速める
      const keepClear = inout && revealing && !st.to;
      const src = revealing ? (keepClear ? st.clear : st.board) : st.base;
      const glass = revealing ? (keepClear ? st.innClear : st.inn) : st.out, bg = revealing ? null : st.to;
      if (local < burstAt) {
        // 砕ける前：ガラスの中身＋ひび（ひびの入る動き、または入ったまま）
        if (doCrack && local < Tc + 0.6) { ctx.drawImage(src, 0, 0); drawGlassBreak(ctx, local, st.anim); }
        else ctx.drawImage(glass, 0, 0);
        return;
      }
      drawShatter(ctx, (local - burstAt) * speed, st.sh, glass, bg);
    }
  };
}

/**
 * 演出「ガラスが砕ける（白／黒）」（1回再生）。TK 2026-12-02 の整理：
 *   はじまり start：cracked ひびの入った状態から（2秒）／ break 「ガラスが割れる」のあとに（3秒）
 *   砕け方 mode：to-screen 透明（＝いまの場面）のガラスが砕けて、黒／白の画面になる
 *                to-clear  黒／白の画面が砕けて、透明になる
 *   画面の色 to：black / white
 * ひびが入る（break のとき）→ ひびの入ったまま待つ → 砕ける（約1秒）で、最後のコマは 画面の色 か 透明。
 */
export function shatterEffect(tone) {
  return {
    setup(P, S) {
      const { w, h } = S;
      const seed = 1 + (S.seed || 1);
      const gb = prepareGlassBreak({ w, h, seed, tone, shards: 0 });
      const anim = prepareGlassBreak({ w, h, seed, tone, shards: 1 });
      const crack = makeCanvas(w, h);
      drawGlassBreak(crack.getContext('2d'), 10, gb);
      const color = P.to === 'white' ? '#ffffff' : '#000000';
      const toClear = P.mode === 'to-clear';
      // ガラスの中身：to-screen は透明（画像を選んだときはその画像）、to-clear は色の画面
      const base = makeCanvas(w, h), b = base.getContext('2d');
      if (toClear) { b.fillStyle = color; b.fillRect(0, 0, w, h); }
      else if (P.image) {
        const iw = P.image.width, ih = P.image.height, k = Math.max(w / iw, h / ih);
        b.drawImage(P.image, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
      }
      const glass = makeCanvas(w, h), g = glass.getContext('2d');
      g.drawImage(base, 0, 0); g.drawImage(crack, 0, 0);
      const sh = prepareShatter({ w, h, seed: S.seed || 1, hub: gb.hub, tone, count: P.pieces ?? 1 });
      return { sh, anim, base, glass, bg: toClear ? null : color, crackFirst: P.start === 'break' };
    },
    draw(ctx, t, P, st, S) {
      const D = S.duration, sec = t * D;
      const Tc = st.crackFirst ? Math.min(CRACK, D * 0.3) : 0;
      const room = D - Tc;
      // ② 割れてから：ひびが入って揺れが収まったら、すぐ砕ける（こぼれるかけらが落ち切るのは待たない。TK 2026-12-02）
      const burstAt = st.crackFirst ? Math.min(Tc + PAUSE, Tc + Math.max(0, room - BURST)) : Tc + Math.max(0, room - BURST);
      const speed = room < BURST ? BURST / room : 1;
      if (sec < burstAt) {
        if (st.crackFirst) { ctx.drawImage(st.base, 0, 0); drawGlassBreak(ctx, sec, st.anim); }
        else ctx.drawImage(st.glass, 0, 0);
        return;
      }
      drawShatter(ctx, (sec - burstAt) * speed, st.sh, st.glass, st.bg);
    }
  };
}
