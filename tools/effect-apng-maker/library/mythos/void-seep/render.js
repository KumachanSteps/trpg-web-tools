// 虚空の侵食（TK 2026-12-31）。描画は starry-void.js
import { prepSeep, drawSeep, LOOP } from '../../starry-void.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepSeep(S.w, S.h), k: LOOP * Math.max(1, Math.round(S.duration / (LOOP))) }; },
  draw(ctx, t, P, st, S) { drawSeep(ctx, st.s, t * st.k, 1, .80 - (P.amount - 1) * .6); }
};
