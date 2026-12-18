// 感電（TK 2026-12-16）：命中点（中央）で青白く光り、枝分かれした電流が画面のあちこちへ走って、はじけ直しながら約1秒で消える
import { drawShock, SHOCK_END } from '../../electric.js';
export default {
  setup(P, S) { return {}; },
  draw(ctx, t, P, st, S) { const k = Math.max(1, SHOCK_END / (S.duration * 0.99)); drawShock(ctx, t * S.duration * k, S.w, S.h); }
};
