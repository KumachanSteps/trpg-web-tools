// 呪いの刻印（TK 2026-12-30）：紋様が線を引くように焼きつき、赤くくすぶって消える
// design：'pentagram'＝五芒星（mythos-attacks.js）／'elder'＝旧き印・炎、'elder-blood'＝旧き印・血の赤（elder-sign.js。燃え上がる瞬間に瞳が見開く）
import { prepareCurse, drawCurse, CURSE_END } from '../../mythos-attacks.js';
import { prepareElder, drawElder, ELDER_END } from '../../elder-sign.js';
export default {
  setup(P, S) {
    const o = { w: S.w, h: S.h, seed: S.seed || 1 };
    if (!String(P.design).startsWith('elder')) return { st: prepareCurse(o), draw: drawCurse, end: CURSE_END };
    return { st: prepareElder({ ...o, tone: P.design === 'elder-blood' ? 'blood' : 'ember' }), draw: drawElder, end: ELDER_END };
  },
  draw(ctx, t, P, s, S) { s.draw(ctx, t * S.duration * Math.max(1, s.end / (S.duration * 0.99)), s.st); }
};
