// かまいたち（TK 2026-12-18）：ナイフの斬撃と同じ動きで、白い風の刃が正面から3回走る（knife-slash.js の tone 'wind'）
import { prepareKnife, drawKnife } from '../../knife-slash.js';
export default {
  setup(P, S) { return prepareKnife({ w: S.w, h: S.h, seed: S.seed || 1, count: 3, tone: 'wind' }); },
  draw(ctx, t, P, st, S) {
    const k = Math.max(1, (st.tEnd + 0.02) / (S.duration * 0.97));
    drawKnife(ctx, t * S.duration * k + 0.02, st);
  }
};
