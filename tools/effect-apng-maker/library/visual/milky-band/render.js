// 天の川（TK 2026-12-31）。描画は star-river.js
import { prepRiver, drawRiver, RT } from '../../star-river.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepRiver(S.w, S.h, { seed: S.seed }), k: RT * Math.max(1, Math.round(S.duration / RT)) }; },
  draw(ctx, t, P, st) { drawRiver(ctx, st.s, t * st.k); }
};
