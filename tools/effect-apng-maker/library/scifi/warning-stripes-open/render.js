// 警告の縞（中央から開く）（TK 2026-12-30、新規アセット #16）。描画は warning.js
import { hazardOpen } from '../../warning.js';
// 描く・開く・抜けるの速さは一定で、長さを変えると枠が出ている時間だけが変わる
export default {
  setup() { return {}; },
  draw(ctx, t, P, st, S) { hazardOpen(ctx, S.w, S.h, t * S.duration, S.duration); }
};
