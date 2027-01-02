// 羽の場面転換（TK 2027-01-02）。上からハラハラと落ちて覆い、ふわっと舞い上がって消える。描画は petal-cover.js
import { prepPetalCover, drawPetalCover } from '../../petal-cover.js';

export default {
  setup(P, S) { return prepPetalCover(S.w, S.h, S.seed, { shape: 'feather', style: 'fall', color: P.color, size: P.size }); },
  cover(ctx, p, P, st, S) { drawPetalCover(ctx, st, p, 'top', S.revealing); }
};
