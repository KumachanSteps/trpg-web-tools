import { prepareBarrier, drawPulse } from '../../../barrier.js';

/*
 * 結界（中央の白い波紋）：中央の核から白い輪が約0.3秒ごとに広がる（TK キュー #11 の I・J、2026-12-02）。
 * 輪の間隔は長さに合わせて丸め、ループの継ぎ目が出ないようにする。中身は barrier.js。
 */
export default {
  setup(P, S) { return prepareBarrier({ w: S.w, h: S.h, seed: S.seed || 1, pattern: 'pulse', style: P.style || 'wave' }); },
  draw(ctx, t, P, st, S) {
    const D = S.duration, loop = S.play === 'loop', sec = loop ? t * D : Math.min(t * D, D - 1e-3), period = D / Math.max(1, Math.round(D / 0.3));
    const power = loop ? 1 : Math.max(0, Math.min(1, (D - sec) / 0.4));
    drawPulse(ctx, sec, st, { loop: D, period, power });
  }
};
