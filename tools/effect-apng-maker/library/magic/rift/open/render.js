import { prepareFissure, drawFissureAnim } from '../../../portal.js';

/*
 * 空間の裂け目（割れて開く）：バキン！と亀裂が走り、バキキン！と割れ開き、拍動のように光が漏れる（TK キュー #12、2026-12-03）。
 * 1回再生のみ。開き具合 標準／横に広く、色 冷たい青（既定）／シアンと紫／紫。中身は portal.js。
 */
export default {
  setup(P, S) { return prepareFissure({ w: S.w, h: S.h, seed: S.seed || 1, look: P.color || 'coldblue', wide: P.width === 'wide' ? 1.7 : 1 }); },
  draw(ctx, t, P, st, S) { drawFissureAnim(ctx, t * S.duration, st, { D: S.duration }); }
};
