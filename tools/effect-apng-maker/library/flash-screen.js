/*
 * 演出APNGメーカー — 閃光（TK 2026-12-01：閃光弾のように、まず画面が真っ白になり、それから戻る）
 *   style 'plain'  … 真っ白 → しばらく白いまま → なめらかに消える
 *   style 'glare'  … 外側から先に戻り、中央の白い焼けつきが最後まで残る
 *   style 'ring'   … 消えていく途中で、耳鳴りのように白さが2回ふわっと戻る
 *   style 'stay'   … 白くなったまま戻らない（TK 2026-12-01 D）
 * 入り（attack 秒）：透明から一気に白へ。中央から白い光がはじけて画面を埋める「バンッ」（TK 2026-12-01）。
 */
import { clamp } from './kit.js';

const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }; // 白はしばらく粘ってから、なめらかに戻る

/** sec 秒目の白さ（0..1）。hold = 白いままの秒数、fade = 戻るまでの秒数 */
function whiteAt(sec, style, hold, fade) {
  if (sec < hold || style === 'stay') return 1;
  const k = 1 - ease((sec - hold) / fade);
  if (style === 'ring') {
    const t = (sec - hold) / fade, bump = (c, w) => Math.exp(-(((t - c) / w) ** 2));
    return clamp(k + 0.3 * bump(0.34, 0.07) + 0.3 * bump(0.6, 0.065)); // 2回、白さがはっきりぶり返す（0.89→1.0、0.53→0.66）
  }
  return k;
}

export function drawFlash(ctx, sec, { w, h, style = 'plain', hold = 0.3, fade = 1.4, tint = '255,255,255', cx = 0.5, cy = 0.5, attack = 0.1 }) {
  // 入り：中央からはじける白（半径と濃さが一気に広がる）
  if (attack > 0 && sec < attack) {
    const k = clamp(sec / attack), x = cx * w, y = cy * h, R = Math.hypot(w, h) * 0.6;
    const r = R * (0.08 + 1.4 * Math.pow(k, 0.7));
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${tint},1)`);
    g.addColorStop(0.35 + 0.5 * k, `rgba(${tint},${0.6 + 0.4 * k})`);
    g.addColorStop(1, `rgba(${tint},${Math.pow(k, 1.5)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    return;
  }
  sec -= attack;
  const a = whiteAt(sec, style, hold, fade);
  if (a <= 0.003) return;
  if (style === 'glare') {
    // 外側ほど早く戻る：中心の白は a、外側は a の何乗か
    const x = cx * w, y = cy * h, R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    const stops = 8;
    for (let i = 0; i <= stops; i++) {
      const f = i / stops;
      g.addColorStop(f, `rgba(${tint},${Math.pow(a, 1 + f * 2.2)})`);
    }
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = `rgba(${tint},${a})`;
  }
  ctx.fillRect(0, 0, w, h);
}

/* ツールに登録する「閃光」 */
export const flashEffect = {
  setup(P, S) { return { w: S.w, h: S.h, style: P.style || 'ring', hold: P.hold ?? 0.3, tint: P.tint || '255,255,255', attack: 0.1 }; },
  draw(ctx, t, P, st, S) {
    const sec = t * S.duration;
    const hold = Math.max(0, Math.min(Number(st.hold), S.duration - st.attack - 0.4)); // 戻る時間を必ず残し、最後のコマで透明に戻る
    drawFlash(ctx, sec, { ...st, hold, fade: S.duration - st.attack - hold - 0.05 });
  }
};
