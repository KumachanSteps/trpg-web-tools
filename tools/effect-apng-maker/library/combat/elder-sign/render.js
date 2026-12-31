// 旧き印（TK 2026-12-30）：文字の輪と星が刻まれ、燃え上がる瞬間に瞳が見開く（elder-sign.js）。tone：'blood'＝血の赤／'ember'＝炎
import { prepareElder, drawElder, ELDER_END } from '../../elder-sign.js';
export default {
  setup(P, S) { return prepareElder({ w: S.w, h: S.h, seed: S.seed || 1, tone: P.tone === 'ember' ? 'ember' : 'blood' }); },
  draw(ctx, t, P, st, S) { drawElder(ctx, t * S.duration * Math.max(1, ELDER_END / (S.duration * 0.99)), st); }
};
