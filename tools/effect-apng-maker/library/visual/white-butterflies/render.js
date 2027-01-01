// 白い蝶々（TK 2026-12-31）。描画は white-scenes.js
import { butterflies } from '../../white-scenes.js';
// 長さを変えても、5 秒ほどの一巡が整数回くり返すようにして、つなぎ目をなくす
export default {
  setup(P, S) { return { n: Math.max(1, Math.round(S.duration / 5)), o: { seed: S.seed, water: P.water === 'on' ? 1 : 0 } }; },
  draw(ctx, t, P, st, S) { ctx.save(); butterflies(ctx, S.w, S.h, (t * st.n) % 1, st.o); ctx.restore(); }
};
