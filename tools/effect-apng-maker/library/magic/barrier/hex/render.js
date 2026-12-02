import { prepareBarrier, drawBarrier } from '../../../barrier.js';

/*
 * 結界（六角形）：画面の手前の六角形の膜に、3回当たって六角形の波紋が広がる（TK キュー #11 の A・C、2026-12-02）。
 * ループでは前の周の波紋が続きとしてつながる。1回再生では張られて、最後にすっと消える。中身は barrier.js。
 */
const HITS = [{ x: 0.66, y: 0.42, f: 0.07 }, { x: 0.27, y: 0.62, f: 0.4 }, { x: 0.52, y: 0.3, f: 0.72 }];
export default {
  setup(P, S) { return prepareBarrier({ w: S.w, h: S.h, seed: S.seed || 1, shape: 'wall', color: P.color || 'cyan', pattern: 'hex' }); },
  draw(ctx, t, P, st, S) {
    const D = S.duration, sec = t * D, loop = S.play === 'loop';
    const hits = HITS.map(o => ({ x: o.x, y: o.y, t0: o.f * D }));
    const power = loop ? 1 : Math.min(1, sec / 0.3, (D - sec) / 0.3);
    drawBarrier(ctx, sec, st, hits, { loop: loop ? D : undefined, power: Math.max(0, power) });
  }
};
