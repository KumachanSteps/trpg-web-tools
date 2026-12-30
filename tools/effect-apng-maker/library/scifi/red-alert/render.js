// 赤い警告光（TK 2026-12-30、新規アセット #16）。描画は warning.js
import { redPulse } from '../../warning.js';
// 動きは 1 秒で一巡。どの長さでも整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { k: 1 * Math.max(1, Math.round(S.duration / 1)) }; },
  draw(ctx, t, P, st, S) { redPulse(ctx, S.w, S.h, t * st.k); }
};
