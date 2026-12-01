/*
 * 演出APNGメーカー — ひょう・みぞれ（TK 2026-12-01：イラストっぽくせず、実写のように）
 *   ・粒はカメラのシャッターで写ったように、進む向きに流れた（モーションブラー）光る筋
 *   ・奥の粒は小さく淡く、ピントの合う中ほどはくっきり、手前は大きくぼける（被写界深度）
 *   ・空気中に白っぽいもや、下のほうでは地面に当たって跳ねる粒としぶき
 *   kind 'hail'（ひょう）/ 'sleet'（みぞれ：雨の筋＋とけかけた氷の粒）
 * prepareHail(opts) → st、drawHail(ctx, sec, st)
 */
import { rng } from './kit.js';

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

/* 1つの粒の写り方（横向き：左が尾、右が頭）。R=粒の半径、L=流れの長さ、B=ぼけ */
function streakSprite({ R, L, B, core = '240,245,250', edge = '200,212,224', alpha = 1, hi = 0.9, slush = 0 }) {
  const pad = Math.ceil(R + B * 2 + 2);
  const W = L + pad * 2, H = pad * 2;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const x0 = pad, x1 = pad + L, y = pad;
  if (B > 0.3) x.filter = `blur(${B.toFixed(2)}px)`;
  // 本体：シャッターが開いている間、同じ明るさで流れた光（両端はまるく、ぼけで溶ける）
  const g = x.createLinearGradient(0, y - R, 0, y + R);
  g.addColorStop(0, `rgba(${edge},${0.55 * alpha})`);
  g.addColorStop(0.45, `rgba(${core},${0.92 * alpha})`);
  g.addColorStop(1, `rgba(${edge},${0.5 * alpha})`);
  x.strokeStyle = g;
  x.lineCap = 'round';
  x.lineWidth = R * 2 * (slush ? 1.15 : 1);
  x.beginPath(); x.moveTo(x0, y); x.lineTo(x1, y); x.stroke();
  // 氷の芯のつや：光を受けた細い筋（やや上寄り）
  if (hi > 0 && R > 0.7) {
    x.strokeStyle = `rgba(255,255,255,${0.7 * hi * alpha})`;
    x.lineWidth = Math.max(0.5, R * 0.5);
    x.beginPath(); x.moveTo(x0, y - R * 0.2); x.lineTo(x1, y - R * 0.2); x.stroke();
  }
  // とけかけ（みぞれ）は、ふちが透けて中がにごる
  if (slush) {
    x.globalCompositeOperation = 'destination-out';
    x.strokeStyle = `rgba(0,0,0,${0.35 * slush})`;
    x.lineWidth = R * 0.9;
    x.beginPath(); x.moveTo(x0 + L * 0.1, y + R * 0.2); x.lineTo(x1 - R * 0.3, y + R * 0.2); x.stroke();
  }
  return { c, ox: pad + L, oy: pad }; // ox,oy = 頭の位置
}

/* ひょうの粒：白くにごった氷の玉（少しいびつ）。上から光が当たり、芯は白く、ふちは青白く透ける。
   L だけ進む向きに短く流れる（速いシャッターで玉の形が見えるくらい）。r は形のための乱数 */
function ballSprite({ R, L, B, alpha = 1, r, slush = false }) {
  const pad = Math.ceil(R * 1.3 + B * 2 + 2);
  const bw = Math.ceil(R * 2.6 + 4), ball = makeCanvas(bw, bw), b = ball.getContext('2d');
  const c0 = bw / 2, n = 11, pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rr = R * (0.82 + r() * 0.3); pts.push([c0 + Math.cos(a) * rr, c0 + Math.sin(a) * rr * (0.88 + r() * 0.12)]); }
  b.beginPath();
  pts.forEach((q, i) => { const nx = pts[(i + 1) % n], mx = (q[0] + nx[0]) / 2, my = (q[1] + nx[1]) / 2; i ? b.quadraticCurveTo(q[0], q[1], mx, my) : b.moveTo(mx, my); });
  b.quadraticCurveTo(pts[0][0], pts[0][1], (pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
  b.closePath();
  const g = b.createRadialGradient(c0 - R * 0.3, c0 - R * 0.35, R * 0.05, c0, c0, R * 1.15);
  if (slush) { // とけかけの氷：灰色がかって半分透け、ぬれて光る
    g.addColorStop(0, 'rgba(250,252,255,0.95)');
    g.addColorStop(0.35, 'rgba(222,229,236,0.88)');
    g.addColorStop(0.75, 'rgba(180,192,206,0.65)');
    g.addColorStop(1, 'rgba(140,155,172,0.3)');
  } else {
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(236,242,248,0.97)');
    g.addColorStop(0.8, 'rgba(196,212,228,0.9)');
    g.addColorStop(1, 'rgba(150,170,192,0.75)');
  }
  b.fillStyle = g; b.fill();
  // 下側の影（立体感）
  b.save(); b.clip();
  const g2 = b.createLinearGradient(0, c0 - R, 0, c0 + R);
  g2.addColorStop(0.55, 'rgba(90,105,125,0)'); g2.addColorStop(1, 'rgba(90,105,125,0.35)');
  b.fillStyle = g2; b.fillRect(0, 0, bw, bw);
  b.restore();
  // つや
  if (R > 1.4) { b.fillStyle = 'rgba(255,255,255,0.9)'; b.beginPath(); b.arc(c0 - R * 0.35, c0 - R * 0.4, R * 0.22, 0, Math.PI * 2); b.fill(); }
  // 進む向き（右）へ短く流す：尾ほど淡い残像
  const W = L + pad * 2 + bw, H = pad * 2;
  const c = makeCanvas(W, H), x = c.getContext('2d');
  if (B > 0.3) x.filter = `blur(${B.toFixed(2)}px)`;
  const steps = Math.max(1, Math.ceil(L / Math.max(0.6, R * 0.35)));
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    x.globalAlpha = alpha * (i === steps ? 1 : 0.18 + 0.3 * f);
    x.drawImage(ball, pad + L * f - c0 + bw / 2 - bw / 2, pad - c0);
  }
  return { c, ox: pad + L, oy: pad };
}

/* 雨の筋（細く長く、ほとんど透明） */
function rainSprite({ L, wdt, alpha, B }) {
  const pad = Math.ceil(wdt + B * 2 + 2);
  const c = makeCanvas(L + pad * 2, pad * 2), x = c.getContext('2d');
  if (B > 0.3) x.filter = `blur(${B.toFixed(2)}px)`;
  const g = x.createLinearGradient(pad, 0, pad + L, 0);
  g.addColorStop(0, 'rgba(215,225,235,0)');
  g.addColorStop(0.5, `rgba(215,225,235,${alpha * 0.6})`);
  g.addColorStop(1, `rgba(235,240,248,${alpha})`);
  x.strokeStyle = g; x.lineCap = 'round'; x.lineWidth = wdt;
  x.beginPath(); x.moveTo(pad, pad); x.lineTo(pad + L, pad); x.stroke();
  return { c, ox: pad + L, oy: pad };
}

/* しぶき・もやの丸いぼかし */
function puffSprite(r, col, a) {
  const c = makeCanvas(r * 2, r * 2), x = c.getContext('2d');
  const g = x.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(0.5, `rgba(${col},${a * 0.4})`);
  g.addColorStop(1, `rgba(${col},0)`);
  x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2);
  return c;
}

const DEPTH_BUCKETS = 10;

/**
 * opts: w, h, seed, kind 'hail'|'sleet', amount (0.3..2), angle（垂直からの傾き・ラジアン、＋で右へ流れる）,
 *       size (0.6..1.6) 粒の大きさ, ground (true) 下で跳ねる, haze (0..2) もや
 */
export function prepareHail({ w, h, seed = 1, kind = 'hail', amount = 1, angle = 0.22, size = 1, ground = true, haze = 1, loop = 0 }) {
  const r = rng(seed * 6151 + (kind === 'sleet' ? 77 : 11));
  const u = h / 360;
  const sleet = kind === 'sleet';
  // 深さごとの写り方（z=0 奥 … 1 手前）
  const buckets = [];
  for (let b = 0; b < DEPTH_BUCKETS; b++) {
    const z = (b + 0.5) / DEPTH_BUCKETS;
    const R = (sleet ? 0.9 + Math.pow(z, 1.3) * 3.2 : 0.7 + Math.pow(z, 1.5) * 3.6) * u * size;
    const speed = (sleet ? 520 : 760) * u * (0.55 + z * 1.1);           // 手前ほど画面上で速い
    const L = speed * (sleet ? 0.014 : 0.009);                           // シャッター中に流れる長さ（ひょうは玉の形が見える短さ）
    const focus = Math.abs(z - 0.55);                                    // 中ほどにピント
    const B = (z < 0.55 ? focus * 2.2 : focus * 12) * u;                  // 手前は大きくぼける
    const alpha = z < 0.2 ? 0.35 + z * 1.5 : z > 0.8 ? 0.38 : 0.85; // 手前のぼけた粒は淡く
    const variants = [];
    for (let v = 0; v < 3; v++) {
      const k = 0.8 + v * 0.2;
      variants.push(ballSprite({ R: R * k, L: L * (0.85 + v * 0.15), B, alpha, r, slush: sleet })); continue;
      variants.push(streakSprite({ R: R * k, L: L * (0.85 + v * 0.15), B, alpha, hi: sleet ? 0.4 : 0.9, slush: sleet ? 0.8 : 0,
        core: sleet ? '226,232,238' : '242,246,250', edge: sleet ? '180,192,204' : '205,216,228' }));
    }
    buckets.push({ z, R, speed, L, B, variants });
  }
  // 粒（奥ほど多い）
  const N = Math.round((sleet ? 330 : 380) * amount);
  const parts = [];
  for (let i = 0; i < N; i++) {
    const z = Math.pow(r(), 2.1);
    const b = Math.min(DEPTH_BUCKETS - 1, Math.floor(z * DEPTH_BUCKETS));
    parts.push({ b, x: r(), y: r(), v: Math.floor(r() * 3), jit: 0.85 + r() * 0.3, wob: r() * 6.28, a: 0.35 + Math.pow(r(), 0.6) * 0.65 }); // 明るさはまちまち（光の当たり方・向き）
  }
  parts.sort((a, c) => a.b - c.b);
  // みぞれの雨の筋
  const rain = [];
  if (sleet) {
    const rs = [];
    for (let k = 0; k < 6; k++) { const z = (k + 0.5) / 6; rs.push({ z, speed: 1300 * u * (0.6 + z * 0.9), s: rainSprite({ L: (40 + z * 90) * u, wdt: (0.5 + z * 1.2) * u, alpha: 0.10 + z * 0.22, B: (z > 0.8 ? 1.4 : 0.2) * u }) }); }
    const NR = Math.round(520 * amount);
    for (let i = 0; i < NR; i++) { const z = Math.pow(r(), 1.4); const k = Math.min(5, Math.floor(z * 6)); rain.push({ k, x: r(), y: r(), jit: 0.85 + r() * 0.3, a: 0.4 + r() * 0.6 }); }
    rain.sort((a, c) => a.k - c.k);
    rain.sprites = rs;
  }
  // 地面での跳ね返り（画面の下の帯で、つぎつぎに起きる）
  const hits = [];
  if (ground) {
    const NH = Math.round((sleet ? 70 : 110) * amount);
    for (let i = 0; i < NH; i++) {
      const gy = h * (0.84 + Math.pow(r(), 0.7) * 0.17);               // 手前ほど下
      const near = (gy - h * 0.84) / (h * 0.17);
      const frags = [];
      const nf = sleet ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 3);
      for (let f = 0; f < nf; f++) frags.push({ vx: (r() - 0.5) * (sleet ? 90 : 140) * u, vy: -(sleet ? 40 + r() * 70 : 70 + r() * 170) * u * (0.6 + near * 0.6), s: (sleet ? 0.5 + r() * 0.8 : 0.7 + r() * 1.3) * u * (0.6 + near * 0.8) * size });
      hits.push({ x: r() * w, gy, near, t0: r(), frags, life: sleet ? 0.45 + r() * 0.3 : 0.55 + r() * 0.35, splat: sleet && r() < 0.6 ? (2 + r() * 3) * u * (0.6 + near * 0.8) * size : 0,
        ball: sleet ? null : { vx: (r() - 0.5) * 120 * u, vy: -(140 + r() * 260) * u * (0.6 + near * 0.6), R: (1.2 + r() * 2.2) * u * (0.6 + near * 0.7) * size } });
    }
  }
  // 地面に落ちて転がっている粒（ひょう）
  const rest = [];
  if (ground && !sleet) for (let i = 0; i < Math.round(60 * amount); i++) { const gy = h * (0.86 + Math.pow(r(), 0.7) * 0.15), near = (gy - h * 0.86) / (h * 0.15); rest.push({ x: r() * w, y: gy, R: (0.9 + r() * 1.8) * u * (0.6 + near * 0.7) * size, a: 0.5 + r() * 0.4, v: Math.floor(r() * 3) }); }
  const restBalls = sleet ? [] : [0, 1, 2].map(() => ballSprite({ R: 3 * u, L: 0.01, B: 0, alpha: 1, r }));
  const bounceBalls = restBalls;
  const puff = puffSprite(Math.ceil(14 * u), '232,238,244', 0.5);
  const dot = streakSprite({ R: 1.1 * u, L: 2.5 * u, B: 0.15 * u, alpha: 1, hi: 0.8 });
  const drop = streakSprite({ R: 0.7 * u, L: 2 * u, B: 0.2 * u, alpha: 0.7, hi: 0.5, core: '225,232,240', edge: '190,200,212' });
  // くり返し再生：loop 秒でちょうど元に戻るよう、粒の速さと跳ねる周期を整える
  const span = h * 1.25, ca = Math.cos(angle);
  const fit = (speed, jit) => { if (!loop) return speed * jit; const n = Math.max(1, Math.round(speed * jit * loop * ca / span)); return n * span / (loop * ca); };
  for (const p of parts) p.spd = fit(buckets[p.b].speed, p.jit);
  for (const p of rain) p.spd = fit(rain.sprites[p.k].speed, p.jit);
  if (loop) for (const H of hits) { const L0 = H.life || BOUNCE_LIFE; H.life = loop / Math.max(1, Math.round(loop / L0)); }
  return { w, h, u, kind, sleet, angle, buckets, parts, rain, hits, rest, restBalls, bounceBalls, puff, dot, drop, haze, span, loop };
}

const BOUNCE_LIFE = 0.32;

export function drawHail(ctx, sec, st) {
  const { w, h, u, sleet, angle, buckets, parts, rain, hits, haze } = st;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const dir = Math.PI / 2 - angle; // 進む向き（真下から angle だけ傾ける）
  // 空気中のもや：上（遠く）ほど濃い、冷たい白
  if (haze > 0) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(214,222,230,${0.16 * haze})`);
    g.addColorStop(0.6, `rgba(214,222,230,${0.08 * haze})`);
    g.addColorStop(1, `rgba(226,232,238,${0.12 * haze})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  const span = st.span, ta = Math.tan(angle), spanX = w + span * Math.abs(ta) + 80 * u;
  // 上で生まれて下へ抜けるまで斜めに進み、また同じ所から（くり返しがつながる）
  const place = p => {
    const q = ((p.y * span + p.spd * sec * ca) % span + span) % span;
    return [p.x * spanX - (ta > 0 ? span * ta : 0) - 40 * u + q * ta, q - span * 0.12];
  };
  const stamp = (s, x, y, scale = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(dir); ctx.scale(scale, scale);
    ctx.drawImage(s.c, -s.ox, -s.oy); ctx.restore();
  };
  // 雨の筋（みぞれ）：奥 → 手前
  if (sleet) for (const p of rain) { const R = rain.sprites[p.k]; const [x, y] = place(p); ctx.globalAlpha = p.a; stamp(R.s, x, y); }
  ctx.globalAlpha = 1;
  // 氷の粒：奥 → 手前
  for (const p of parts) {
    const B = buckets[p.b];
    let [x, y] = place(p);
    if (sleet) x += Math.sin(sec * (st.loop ? 2 * Math.PI * Math.max(1, Math.round(st.loop * 0.8)) / st.loop : 5) + p.wob) * 2 * u * B.z; // とけかけは少しゆれる
    ctx.globalAlpha = p.a;
    stamp(B.variants[p.v], x, y);
  }
  ctx.globalAlpha = 1;
  // 地面に転がっている粒
  for (const q of st.rest || []) { const s = st.restBalls[q.v]; ctx.globalAlpha = q.a; const k = q.R / (3 * u); ctx.drawImage(s.c, q.x - s.ox * k, q.y - s.oy * k, s.c.width * k, s.c.height * k); }
  ctx.globalAlpha = 1;
  // 地面で跳ねる粒としぶき
  const G = 2200 * u;
  for (const H of hits) {
    const life = H.life || BOUNCE_LIFE;
    const t = ((sec / life + H.t0) % 1) * life;
    const k = t / life;
    if (H.ball) {
      // ひょうそのものが2回はずむ（2回目は低く）
      const b = H.ball, t1 = -2 * b.vy / G;
      let bx = H.x + b.vx * t, by;
      if (t < t1) by = H.gy + b.vy * t + 0.5 * G * t * t;
      else { const tt = t - t1, vy2 = b.vy * 0.35; by = H.gy + vy2 * tt + 0.5 * G * tt * tt; if (by > H.gy) by = H.gy; }
      const s = st.bounceBalls[0], sc = b.R / (3 * u);
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
      ctx.drawImage(s.c, bx - s.ox * sc, by - s.oy * sc, s.c.width * sc, s.c.height * sc);
      ctx.globalAlpha = 1;
    }
    // みぞれ：つぶれたシャーベットが地面にしばらく残る
    if (H.splat) {
      ctx.globalAlpha = Math.max(0, 1 - k * 1.1) * 0.55;
      ctx.fillStyle = 'rgba(222,230,238,1)';
      ctx.beginPath(); ctx.ellipse(H.x, H.gy, H.splat * (1 + k * 0.4), H.splat * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    // 当たった瞬間の白いしぶき
    const pa = (1 - k) * (sleet ? 0.55 : 0.35) * (0.5 + H.near * 0.5);
    const pr = (4 + k * 10) * u * (0.6 + H.near * 0.8);
    ctx.globalAlpha = pa;
    ctx.drawImage(st.puff, H.x - pr, H.gy - pr * 0.55, pr * 2, pr * 1.1);
    ctx.globalAlpha = 1;
    for (const f of H.frags) {
      const fx = H.x + f.vx * t, fy = H.gy + f.vy * t + 0.5 * 2200 * u * t * t;
      if (fy > H.gy + 2 * u) continue;
      ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
      const s = sleet ? st.drop : st.dot;
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.atan2(f.vy + 2200 * u * t, f.vx)); ctx.scale(f.s / u, f.s / u);
      ctx.drawImage(s.c, -s.ox, -s.oy); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

/* ツールに登録する「ひょう」（TK 2026-12-01 v2：氷の玉・2回はずむ・地面に転がる粒） */
const HAIL_LEVELS = { light: { amount: 0.7, angle: 0.12, haze: 0.7, size: 1 }, heavy: { amount: 1.6, angle: 0.38, haze: 1.6, size: 1.2 } };
export const hailEffect = {
  setup(P, S) {
    const L = HAIL_LEVELS[P.level] || HAIL_LEVELS.light;
    const sgn = P.dir === 'left' ? -1 : 1;
    return prepareHail({ w: S.w, h: S.h, seed: S.seed || 1, kind: 'hail', amount: L.amount * (P.amount ?? 1), angle: L.angle * sgn, haze: L.haze, size: L.size * (P.size ?? 1), ground: P.ground ?? true, loop: S.play === 'loop' ? S.duration : 0 });
  },
  draw(ctx, t, P, st, S) { drawHail(ctx, t * S.duration, st); }
};

/* ツールに登録する「みぞれ」（TK 2026-12-01：雨の筋＋とけかけた氷のかたまり、地面にシャーベットが一瞬残る） */
const SLEET_LEVELS = { light: { amount: 0.8, angle: 0.12, haze: 0.8 }, heavy: { amount: 1.6, angle: 0.35, haze: 1.5 } };
export const sleetEffect = {
  setup(P, S) {
    const L = SLEET_LEVELS[P.level] || SLEET_LEVELS.light;
    const sgn = P.dir === 'left' ? -1 : 1;
    return prepareHail({ w: S.w, h: S.h, seed: S.seed || 1, kind: 'sleet', amount: L.amount * (P.amount ?? 1), angle: L.angle * sgn, haze: L.haze, size: P.size ?? 1, ground: P.ground ?? true, loop: S.play === 'loop' ? S.duration : 0 });
  },
  draw(ctx, t, P, st, S) { drawHail(ctx, t * S.duration, st); }
};
