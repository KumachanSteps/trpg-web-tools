// 呪いの刻印（TK 2026-12-30）：紋様が線を引くように焼きつき、赤くくすぶって消える
// design：'eye'＝燃える瞳（elder-sign.js の炎の色。燃え上がる瞬間に瞳が見開く）／'pentagram'＝五芒星（mythos-attacks.js）
import { prepareCurse, drawCurse, CURSE_END } from '../../mythos-attacks.js';
import { prepareElder, drawElder, ELDER_END } from '../../elder-sign.js';
export default {
  setup(P, S) {
    const o = { w: S.w, h: S.h, seed: S.seed || 1 };
    return P.design === 'pentagram' ? { st: prepareCurse(o), draw: drawCurse, end: CURSE_END } : { st: prepareElder({ ...o, tone: 'ember' }), draw: drawElder, end: ELDER_END };
  },
  draw(ctx, t, P, s, S) { s.draw(ctx, t * S.duration * Math.max(1, s.end / (S.duration * 0.99)), s.st); }
};
