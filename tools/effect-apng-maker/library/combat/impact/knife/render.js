import { prepareKnife, drawKnife } from '../../../knife-slash.js';

/*
 * ナイフの斬撃（TK 攻撃エフェクト拡張 2 刺突、2026-12-08）：赤い斬撃が素早く1〜3本走り、
 * 切り口の線が最後の一太刀まで残ってから消える。中身は knife-slash.js。
 */
export default {
  setup(P, S) { return prepareKnife({ w: S.w, h: S.h, seed: S.seed || 1, count: Number(P.count || 3) }); },
  draw(ctx, t, P, st, S) {
    // 長さが短いときは時間を速めて、最後のフレームまでに消えきるようにする
    const k = Math.max(1, (st.tEnd + 0.02) / (S.duration * 0.97));
    drawKnife(ctx, t * S.duration * k + 0.02, st);
  }
};
