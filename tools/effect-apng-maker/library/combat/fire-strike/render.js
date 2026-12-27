// 炎の一撃（TK 2026-12-18）：中央で火球が爆ぜ、火の玉を四方へ吐き出して周りにも火がつく写実的な炎（fire-burst.js）
import { prepareFireBurst, drawFireBurstReal, FIREB_END } from '../../fire-burst.js';
export default {
  setup(P, S) { return prepareFireBurst({ w: S.w, h: S.h, seed: S.seed || 1, style: 'scatter' }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, FIREB_END / (S.duration * 0.99)); drawFireBurstReal(ctx, t * S.duration * k, st, 2); }
};
