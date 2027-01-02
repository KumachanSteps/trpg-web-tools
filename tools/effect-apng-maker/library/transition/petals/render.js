// 花びらの場面転換。描画は petal-cover.js
import { prepPetalCover, drawPetalCover } from '../../petal-cover.js';

export default {
  setup(P, S) { return prepPetalCover(S.w, S.h, S.seed, { shape: P.shape, color: P.color, size: P.size, spin: P.spin, style: P.style, band: P.band }); },
  cover(ctx, p, P, st, S) { drawPetalCover(ctx, st, p, P.from, S.revealing); }
};
