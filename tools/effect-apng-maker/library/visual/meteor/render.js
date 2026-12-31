// 流星（TK 2026-12-31）。描画は stars.js
import { prepMet, drawMet } from '../../stars.js';
// 2.5 秒の動き。長さを変えると、その分だけ速く・遅く流れる
export default {
  setup(P, S) { return prepMet(S.w, S.h, P.hue, P.dir, P.length); },
  draw(ctx, t, P, st) { drawMet(ctx, st, t * 2.5); }
};
