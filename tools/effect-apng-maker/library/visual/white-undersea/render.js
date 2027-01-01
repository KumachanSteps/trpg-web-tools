// 海中の光（TK 2026-12-31）。描画は white-scenes.js
import { undersea } from '../../white-scenes.js';
// 長さを変えても、4.5 秒ほどの一巡が整数回くり返すようにして、つなぎ目をなくす
export default {
  setup(P, S) { return { n: Math.max(1, Math.round(S.duration / 4.5)), o: { seed: S.seed, fish: P.fish === 'on' ? 1 : 0 } }; },
  draw(ctx, t, P, st, S) { ctx.save(); undersea(ctx, S.w, S.h, (t * st.n) % 1, st.o); ctx.restore(); }
};
