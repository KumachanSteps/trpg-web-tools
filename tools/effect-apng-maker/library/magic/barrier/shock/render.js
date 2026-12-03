import { prepareBarrier, drawPulse } from '../../../barrier.js';

/*
 * 結界（衝撃の波紋）：約1.2秒ごとに白く光って、波紋がひと息に広がる（TK キュー #11 の L・M、2026-12-02）。
 * 見た目 shock 衝撃波の輪＋余波 / burst2・burst3 やわらかい波を2本・3本まとめて。中身は barrier.js。
 */
export default {
  setup(P, S) {
    const v = P.style || 'burst3';
    return prepareBarrier({ w: S.w, h: S.h, seed: S.seed || 1, pattern: 'pulse', style: v === 'shock' ? 'shock' : 'burst', count: v === 'burst2' ? 2 : 3 });
  },
  draw(ctx, t, P, st, S) {
    const D = S.duration, period = D / Math.max(1, Math.round(D / 1.2));
    // 1回再生：最後のコマ（t = 1）で次の波紋が始まって白く光ったまま終わらないよう、終わりの直前で止める
    const sec = S.play === 'once' ? Math.min(t * D, D - 1e-3) : t * D;
    drawPulse(ctx, sec, st, { loop: D, period, flash: true });
  }
};
