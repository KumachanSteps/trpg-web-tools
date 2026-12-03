import { prepareImpact, drawImpact } from '../../../impact.js';

/*
 * 打撃の衝撃（TK キュー #13、2026-12-03）：命中の瞬間の閃光＋衝撃波の輪＋火花。
 * 種類 白い閃光／重い一撃（橙）／衝撃波／魔の一撃（黒と紫）／連打（4発）。中身は impact.js。
 * 1フレーム目から光りはじめるように、0.02秒先から描く。
 */
export default {
  setup(P, S) { return prepareImpact({ w: S.w, h: S.h, seed: S.seed || 1, style: P.style || 'white' }); },
  draw(ctx, t, P, st, S) { drawImpact(ctx, t * S.duration + 0.02, st); }
};
