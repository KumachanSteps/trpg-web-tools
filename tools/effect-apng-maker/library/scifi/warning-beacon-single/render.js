// 警告灯（中央に 1 灯）（TK 2026-12-30、新規アセット #16）。描画は warning.js
import { beaconOne } from '../../warning.js';
// 動きは 2 秒で一巡。どの長さでも整数回くり返すように速さをそろえて、つなぎ目をなくす
export default {
  setup(P, S) { return { k: 2 * Math.max(1, Math.round(S.duration / 2)) }; },
  draw(ctx, t, P, st, S) { beaconOne(ctx, S.w, S.h, t * st.k); }
};
