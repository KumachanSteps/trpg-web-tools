import { prepareFissure, drawFissureAnim } from '../../../portal.js';

/*
 * 空間の裂け目（開いたまま）：開いた裂け目から、拍動のように光が漏れ続ける（TK キュー #12、2026-12-03）。
 * ループ再生のみ。拍動の間隔（約1.7秒）は長さを割り切れるように丸める。中身は portal.js。
 */
export default {
  setup(P, S) { return prepareFissure({ w: S.w, h: S.h, seed: S.seed || 1, look: P.color || 'coldblue', wide: P.width === 'wide' ? 1.7 : 1 }); },
  draw(ctx, t, P, st, S) { drawFissureAnim(ctx, t * S.duration, st, { D: S.duration, loop: true }); }
};
