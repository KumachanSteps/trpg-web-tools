// 流星（TK 2026-12-31）。描画は stars.js
import { prepMet, drawMet, METT } from '../../stars.js';
// 1〜10 本の流れが 1 回のループにおさまる。長さを変えると、その分だけ速く・遅く流れる
export default {
  setup(P, S) { const n = Number(P.count) || 1; return { s: prepMet(S.w, S.h, P.hue, P.dir, P.length, n), T: METT[n] }; },
  draw(ctx, t, P, st) { drawMet(ctx, st.s, t * st.T); }
};
