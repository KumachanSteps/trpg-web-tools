import { rng, clamp, smooth, hexToRgb, TAU } from '../../kit.js';

/*
 * 紙が燃える（場面転換）
 * 画面の各点に「燃える順番 F（0..1）」を前もって決めておき、燃える線 b を F の上で進める。
 *   d = F - b … d < 0 は燃えたところ、0..EMBER は赤く光る燃えさし、その先は焦げ（茶色）、さらに先はまだ燃えていない。
 * 覆うとき（out）: 燃えたところが「焼けたあとの色」になる。場面そのものが紙のように焼けていく。
 * 現れるとき（in / inout の後半）: 画面は「紙の色」の紙で、燃えたところに穴があいて次の場面が見える。
 * 火の粉と灰は、燃える線が通った点から生まれて上へ舞う（p から年齢を出すので、どのコマも同じ絵になる）。
 */

const EMBER = 0.011; // 光る燃えさしの幅（F の単位）
const SCORCH = 0.055; // 焦げの幅
const CHAR_OUT = 0.05; // 覆うとき：燃えた側の灰〜赤い炭の幅
const CHAR_IN = 0.018; // 現れるとき：穴のふちの黒い縁の幅

/* ---------- 値ノイズ（seed 付き） ---------- */
function makeNoise(seed) {
  const r = rng(seed);
  const N = 256;
  const perm = new Uint8Array(N * 2);
  const val = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[i + N] = perm[i];
  const at = (x, y) => val[perm[(perm[x & 255] + y) & 511]];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fbm(noise, x, y, oct) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += amp * noise(x * f + i * 17.3, y * f - i * 9.1);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return s / norm;
}

/* 熱さ 0..1 → 色（白っぽい黄 → 橙 → 赤 → 暗い赤） */
const HEAT = [
  [0, 70, 10, 4],
  [0.2, 140, 24, 6],
  [0.45, 225, 75, 12],
  [0.72, 255, 165, 40],
  [1, 255, 238, 170]
];
function heatColor(h, out) {
  h = clamp(h);
  for (let i = 1; i < HEAT.length; i++) {
    if (h <= HEAT[i][0]) {
      const a = HEAT[i - 1], b = HEAT[i];
      const k = (h - a[0]) / (b[0] - a[0]);
      out[0] = a[1] + (b[1] - a[1]) * k;
      out[1] = a[2] + (b[2] - a[2]) * k;
      out[2] = a[3] + (b[3] - a[3]) * k;
      return out;
    }
  }
  out[0] = 255; out[1] = 238; out[2] = 170;
  return out;
}

export default {
  setup(P, S) {
    const { w, h } = S;
    const r = rng(S.seed * 7 + 3);
    const noise = makeNoise(S.seed * 13 + 5);
    const fine = makeNoise(S.seed * 29 + 11);
    const F = new Float32Array(w * h);
    const tex = new Float32Array(w * h);
    const sc = 3.2 / h; // 画面の高さに 3 つほどのうねり
    const from = P.from || 'bottom';
    const spots = [];
    if (from === 'spots') {
      const n = 4 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) spots.push([(0.1 + r() * 0.8) * w, (0.15 + r() * 0.7) * h]);
    }
    const diag = Math.hypot(w, h);
    let lo = Infinity, hi = -Infinity;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let base;
        switch (from) {
          case 'top': base = y / h; break;
          case 'left': base = x / w; break;
          case 'right': base = 1 - x / w; break;
          case 'center': base = Math.hypot(x - w / 2, y - h / 2) / (diag / 2); break;
          case 'spots': {
            let m = Infinity;
            for (const [sx, sy] of spots) m = Math.min(m, Math.hypot(x - sx, y - sy));
            base = m / (diag * 0.42);
            break;
          }
          default: base = 1 - y / h;
        }
        // 大きなうねり＋細かいぎざぎざ（紙の燃えあとの不規則なふち）
        const n1 = fbm(noise, x * sc, y * sc, 5);
        const n2 = fine(x * sc * 9, y * sc * 9);
        const v = base + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.035;
        const i = y * w + x;
        F[i] = v;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        // 紙のむら（繊維のような細かい明暗）
        tex[i] = 0.93 + 0.07 * fbm(fine, x * sc * 5, y * sc * 5, 3) + 0.05 * (fine(x * 0.7 + 311, y * 0.7 - 57) - 0.5);
      }
    }
    const range = hi - lo || 1;
    for (let i = 0; i < F.length; i++) F[i] = (F[i] - lo) / range;

    // 火の粉と灰：燃える線が通る点から生まれる
    const parts = [];
    const count = Math.round(320 * (P.sparks ?? 1));
    for (let k = 0; k < count; k++) {
      const x = Math.floor(r() * w), y = Math.floor(r() * h);
      parts.push({
        x, y,
        f0: F[y * w + x],
        ember: r() < 0.58,
        life: 0.14 + r() * 0.22,
        rise: 0.12 + r() * 0.32,
        drift: (r() - 0.5) * 0.12,
        wob: r() * TAU,
        wobF: 2 + r() * 4,
        size: 0.6 + r() * 1.4,
        rot: r() * TAU,
        spin: (r() - 0.5) * 10,
        shape: Array.from({ length: 5 }, () => 0.55 + r() * 0.6)
      });
    }
    // 燃えたあと（覆うとき）・燃える紙（現れるとき）の絵：選んだ色に紙のむらを乗せたもの、または画像（画面いっぱいに切り抜く）
    const base = new Uint8ClampedArray(w * h * 4);
    let light = false;
    if (P.image) {
      let c;
      if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(w, h);
      else { c = document.createElement('canvas'); c.width = w; c.height = h; }
      const x = c.getContext('2d');
      const iw = P.image.width, ih = P.image.height;
      const k = Math.max(w / iw, h / ih);
      x.drawImage(P.image, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
      base.set(x.getImageData(0, 0, w, h).data);
      for (let j = 3; j < base.length; j += 4) base[j] = 255;
    } else {
      const [cr, cg, cb] = hexToRgb(P.color);
      light = (0.3 * cr + 0.59 * cg + 0.11 * cb) / 255 > 0.6;
      for (let i = 0, j = 0; i < tex.length; i++, j += 4) {
        base[j] = cr * tex[i]; base[j + 1] = cg * tex[i]; base[j + 2] = cb * tex[i]; base[j + 3] = 255;
      }
    }
    // 燃えたすぐあとの灰の色：白っぽい色に燃えるときは明るい灰
    const ash = light ? [196, 190, 182] : [62, 56, 50];
    // 燃える線から離れたところは、むらのない選んだ色そのもの（最初と最後のコマが選んだ色ちょうどになる）
    const pure = P.image ? null : hexToRgb(P.color);
    return { F, tex, base, ash, pure, parts, img: null, heat: [0, 0, 0] };
  },

  cover(ctx, p, P, st, S) {
    const { w, h } = S;
    const u = h / 540;
    const revealing = !!S.revealing;
    // 現れるときは燃える線を逆向きに進める（穴が広がる）
    const q = revealing ? 1 - p : p;
    const qe = 0.45 * q + 0.55 * smooth(q);
    const charW = revealing ? CHAR_IN : CHAR_OUT;
    // 始まりと終わりのコマが、むらのない選んだ色ちょうど（または何もなし）になるところまで線を進める
    const b0 = -(EMBER + SCORCH * 4) - 0.01, b1 = 1 + charW * 4 + 0.01;
    const b = b0 + (b1 - b0) * qe;

    if (!st.img || st.img.width !== w || st.img.height !== h) st.img = ctx.createImageData(w, h);
    const data = st.img.data;
    const { F, tex } = st;
    const { base, pure } = st;
    const hc = st.heat;
    const flick = q * 40;
    const ASH = st.ash;
    const BROWN = [78, 40, 14];

    for (let i = 0, j = 0; i < F.length; i++, j += 4) {
      const d = F[i] - b;
      const t = tex[i];
      let R = 0, G = 0, B = 0, A = 0;
      if (d < -charW) {
        // 燃えきったところ
        if (!revealing) {
          R = base[j]; G = base[j + 1]; B = base[j + 2]; A = 255;
          if (pure) { const m = clamp((-d - charW) / (charW * 3)); R += (pure[0] - R) * m; G += (pure[1] - G) * m; B += (pure[2] - B) * m; }
        }
      } else if (d < 0) {
        // 燃えた側のふち：灰 → 赤い炭
        const k = (d + charW) / charW; // 0 奥 → 1 燃える線
        const coal = smooth((k - 0.35) / 0.65) * (0.78 + 0.22 * Math.sin(t * 90 + flick));
        heatColor(coal * 0.55, hc);
        if (revealing) {
          A = 255 * Math.pow(k, 0.8);
          const g = smooth(k);
          R = 31 * (1 - coal) + hc[0] * coal; G = 28 * (1 - coal) + hc[1] * coal; B = 25 * (1 - coal) + hc[2] * coal;
          A *= 0.6 + 0.4 * g;
        } else {
          const a = smooth(k);
          const br = base[j] * (1 - a) + ASH[0] * t * a, bg = base[j + 1] * (1 - a) + ASH[1] * t * a, bb = base[j + 2] * (1 - a) + ASH[2] * t * a;
          R = br * (1 - coal) + hc[0] * coal; G = bg * (1 - coal) + hc[1] * coal; B = bb * (1 - coal) + hc[2] * coal;
          A = 255;
        }
      } else if (d < EMBER) {
        // 赤く光る燃えさし
        const k = d / EMBER;
        const hv = (1 - Math.abs(k - 0.35) * 0.9) * (0.85 + 0.15 * Math.sin(t * 120 + flick * 1.7));
        heatColor(0.55 + 0.45 * hv, hc);
        R = hc[0]; G = hc[1]; B = hc[2]; A = 255;
      } else if (d < EMBER + SCORCH) {
        // 焦げ（燃えていない側）。燃えさしに近いほど濃く、橙の照り返しが乗る
        const k = (d - EMBER) / SCORCH; // 0 燃える線 → 1 外
        const burn = Math.pow(1 - k, 1.6);
        const glow = Math.pow(1 - k, 6) * 0.8;
        heatColor(0.5, hc);
        if (revealing) {
          // 紙の上の焦げ
          const pr = base[j], pg = base[j + 1], pb = base[j + 2];
          R = pr * (1 - burn) + BROWN[0] * t * burn; G = pg * (1 - burn) + BROWN[1] * t * burn; B = pb * (1 - burn) + BROWN[2] * t * burn;
          R = R * (1 - glow) + hc[0] * glow; G = G * (1 - glow) + hc[1] * glow; B = B * (1 - glow) + hc[2] * glow;
          A = 255;
        } else {
          // 場面の上に半透明の焦げ
          const a = Math.min(1, burn * 0.9 + glow * 0.5);
          const gw = a > 0 ? glow / a : 0;
          R = BROWN[0] * t * (1 - gw) + hc[0] * gw; G = BROWN[1] * t * (1 - gw) + hc[1] * gw; B = BROWN[2] * t * (1 - gw) + hc[2] * gw;
          A = 255 * a;
        }
      } else if (revealing) {
        // まだ燃えていない紙
        R = base[j]; G = base[j + 1]; B = base[j + 2]; A = 255;
        if (pure) { const m = clamp((d - EMBER - SCORCH) / (SCORCH * 3)); R += (pure[0] - R) * m; G += (pure[1] - G) * m; B += (pure[2] - B) * m; }
      }
      data[j] = R; data[j + 1] = G; data[j + 2] = B; data[j + 3] = A;
    }
    ctx.putImageData(st.img, 0, 0);

    // 火の粉と灰（最後のコマでは消えているように、終わり際にうすくする）
    const endFade = revealing ? smooth(p / 0.14) : smooth((1 - p) / 0.14);
    if (endFade <= 0 || !st.parts.length) return;
    ctx.save();
    for (const pt of st.parts) {
      const age = (b - pt.f0) / pt.life;
      if (age <= 0 || age >= 1) continue;
      const a = Math.sin(Math.PI * Math.min(1, age * 1.4)) * (1 - age) * 1.6 * endFade;
      if (a <= 0.01) continue;
      const x = pt.x + (pt.drift * age * 540 + Math.sin(pt.wob + age * pt.wobF) * 8) * u;
      const y = pt.y - pt.rise * 540 * u * (age + age * age * 0.6);
      if (pt.ember) {
        heatColor(0.95 - age * 0.6, st.heat);
        const [er, eg, eb] = st.heat;
        const rad = (1.1 + pt.size * 1.1) * u * (1 - age * 0.45);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 1;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad * 3);
        g.addColorStop(0, `rgba(255,${Math.min(255, eg + 60) | 0},${Math.min(255, eb + 60) | 0},${clamp(a)})`);
        g.addColorStop(0.25, `rgba(${er | 0},${eg | 0},${eb | 0},${clamp(a * 0.7)})`);
        g.addColorStop(1, `rgba(${er | 0},${eg | 0},${eb | 0},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - rad * 3, y - rad * 3, rad * 6, rad * 6);
      } else {
        // 灰のかけら：ひらひら回りながら上へ
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = clamp(a * 0.85);
        const s = (2.2 + pt.size * 2.6) * u;
        const rot = pt.rot + pt.spin * age;
        const squash = 0.35 + 0.65 * Math.abs(Math.cos(pt.wob + age * pt.wobF * 1.5));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(1, squash);
        ctx.fillStyle = age < 0.25 ? '#4a2a18' : '#3a3633';
        ctx.beginPath();
        pt.shape.forEach((m, k) => {
          const ang = (k / pt.shape.length) * TAU;
          const px = Math.cos(ang) * s * m, py = Math.sin(ang) * s * m;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        if (age < 0.3) {
          ctx.strokeStyle = `rgba(255,120,30,${(0.3 - age) * 2.5})`;
          ctx.lineWidth = 0.8 * u;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }
};
