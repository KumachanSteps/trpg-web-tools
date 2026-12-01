/*
 * 演出APNGメーカー — 閃光（TK 2026-12-01：閃光弾のように、まず画面が真っ白になり、それから戻る）
 *   style 'plain'  … 真っ白 → しばらく白いまま → なめらかに消える
 *   style 'glare'  … 外側から先に戻り、中央の白い焼けつきが最後まで残る
 *   style 'ring'   … 消えていく途中で、耳鳴りのように白さが2回ふわっと戻る
 * どれも 0 秒目から真っ白（入りの立ち上がりは 1 コマ以内）。
 */
import { clamp } from './kit.js';

const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }; // 白はしばらく粘ってから、なめらかに戻る

/** sec 秒目の白さ（0..1）。hold = 白いままの秒数、fade = 戻るまでの秒数 */
function whiteAt(sec, style, hold, fade) {
  if (sec < hold) return 1;
  const k = 1 - ease((sec - hold) / fade);
  if (style === 'ring') {
    const t = (sec - hold) / fade;
    const pulse = 0.22 * Math.max(0, Math.sin(t * Math.PI * 4)) * (1 - t); // 2回、白さがぶり返す
    return clamp(k + pulse * k * 1.6);
  }
  return k;
}

export function drawFlash(ctx, sec, { w, h, style = 'plain', hold = 0.3, fade = 1.4, tint = '255,255,255', cx = 0.5, cy = 0.5 }) {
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
  setup(P, S) { return { w: S.w, h: S.h, style: P.style || 'plain', hold: P.hold ?? 0.3, tint: P.tint || '255,255,255' }; },
  draw(ctx, t, P, st, S) {
    const sec = t * S.duration;
    drawFlash(ctx, sec, { ...st, fade: Math.max(0.3, S.duration - st.hold - 0.05) });
  }
};
