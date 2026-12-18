// 突風の一撃（空気砲。TK 2026-12-18）：中心で空気がはじけ、輪と空気の筋が外へ広がり、ほこりが吹き飛ぶ（gust.js）
import { prepareGust, drawGust, GUST_END } from '../../gust.js';
export default {
  setup(P, S) { return prepareGust({ w: S.w, h: S.h, seed: S.seed || 1 }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, GUST_END / (S.duration * 0.99)); drawGust(ctx, t * S.duration * k, st); }
};
