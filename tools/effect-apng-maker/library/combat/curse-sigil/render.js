// 呪いの刻印（TK 2026-12-30）：五芒星の紋様が線を引くように焼きつき、赤くくすぶって消える（mythos-attacks.js）
import { prepareCurse, drawCurse, CURSE_END } from '../../mythos-attacks.js';
export default {
  setup(P, S) { return prepareCurse({ w: S.w, h: S.h, seed: S.seed || 1 }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, CURSE_END / (S.duration * 0.99)); drawCurse(ctx, t * S.duration * k, st); }
};
