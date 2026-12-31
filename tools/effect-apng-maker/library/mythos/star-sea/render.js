// 星の海（TK 2026-12-31）。描画は starry-void.js
import { prepSea, drawSea, LOOP } from '../../starry-void.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepSea(S.w, S.h), k: LOOP * Math.max(1, Math.round(S.duration / (LOOP))) }; },
  draw(ctx, t, P, st, S) { drawSea(ctx, st.s, t * st.k); }
};
