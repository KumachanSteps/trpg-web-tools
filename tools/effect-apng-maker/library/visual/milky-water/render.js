// 水面に映る天の川（TK 2026-12-31）。描画は star-river.js
import { prepWater, drawWater, RT } from '../../star-river.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepWater(S.w, S.h, { seed: S.seed }), k: RT * Math.max(1, Math.round(S.duration / RT)) }; },
  draw(ctx, t, P, st) { drawWater(ctx, st.s, t * st.k); }
};
