// 星空（TK 2026-12-31）。描画は star-river.js
import { prepSky, drawSky, SKYT } from '../../star-river.js';
// どの長さでも動きが整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { s: prepSky(S.w, S.h, { seed: S.seed, haze: P.haze === 'off' ? 0 : 1, met: P.meteor === 'on' ? 1 : 0 }), k: SKYT * Math.max(1, Math.round(S.duration / SKYT)) }; },
  draw(ctx, t, P, st) { drawSky(ctx, st.s, t * st.k); }
};
