// 流星群（TK 2026-12-31）。描画は stars.js
import { prepShower, drawShower, LOOP } from '../../stars.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepShower(S.w, S.h, P.hue, Math.round(P.count), S.play !== 'once', S.seed || 1), k: LOOP * Math.max(1, Math.round(S.duration / (LOOP))) }; },
  draw(ctx, t, P, st, S) { drawShower(ctx, st.s, t * st.k); }
};
