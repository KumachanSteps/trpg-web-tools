// 輝く星（TK 2026-12-31）。描画は stars.js
import { prepOne, drawOne, LOOP } from '../../stars.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepOne(S.w, S.h, [1, 3, 5].map(i => parseInt(P.color.slice(i, i + 2), 16)), P.size), k: LOOP * Math.max(1, Math.round(S.duration / (LOOP))) }; },
  draw(ctx, t, P, st, S) { drawOne(ctx, st.s, t * st.k); }
};
