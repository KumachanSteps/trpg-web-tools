// 煌めく星々（TK 2026-12-31）。描画は stars.js
import { prepField, drawField, LOOP } from '../../stars.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepField(S.w, S.h, Math.round(P.count), P.area === 'sky', S.seed || 1), k: LOOP * Math.max(1, Math.round(S.duration / (LOOP))) }; },
  draw(ctx, t, P, st, S) { drawField(ctx, st.s, t * st.k); }
};
