import { prepareShield, drawShield } from '../../../barrier.js';

/*
 * 結界を張る（円形のバリア）：白く光って波が広がり、そのあとを追って円形のバリアが張られて残る（TK キュー #11、2026-12-02）。
 * 1回再生：張られたまま終わる。ループ：張ったまま、波が長さごとにくり返し出る。中身は barrier.js。
 */
export default {
  setup(P, S) { return prepareShield({ w: S.w, h: S.h, seed: S.seed || 1, count: Number(P.count || 2) }); },
  draw(ctx, t, P, st, S) {
    const D = S.duration, sec = t * D;
    drawShield(ctx, sec, st, S.play === 'loop' ? { loop: D } : {});
  }
};
