// 虚空に呑まれる（TK 2026-12-31）。描画は starry-void.js
import { prepSeep, drawCover, SEA } from '../../starry-void.js';
// 覆いきった瞬間を時刻 0 にそろえる。その絵は「星の海」の最初のコマと同じになる
export default {
  setup(P, S) { return prepSeep(S.w, S.h, SEA); },
  cover(ctx, p, P, st, S) { const d = S.duration / (S.direction === 'inout' ? 2 : 1); drawCover(ctx, st, p, (S.revealing ? 1 - p : p - 1) * d); }
};
