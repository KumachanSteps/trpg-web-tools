// 黒い星（TK 2026-12-31）。描画は starry-void.js
import { prepHole, drawHole, LOOP } from '../../starry-void.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepHole(S.w, S.h), k: LOOP / 2 * Math.max(1, Math.round(S.duration / (LOOP / 2))) }; },
  draw(ctx, t, P, st, S) { drawHole(ctx, st.s, t * st.k); }
};
