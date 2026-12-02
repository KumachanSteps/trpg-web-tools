import { prepareOldFilm, drawOldFilm } from '../../old-film.js';

/*
 * 古いフィルム（ループ）：色あせ・粒子・縦の傷・ほこり・ちらつき。背景に重ねるだけ（TK キュー #10、2026-12-02）。
 * 見た目 セピア／無声映画／傷とほこりだけ／傷んだフィルム。フィルムは1秒12コマで動く。中身は old-film.js。
 */
export default {
  setup(P, S) { return prepareOldFilm({ w: S.w, h: S.h, seed: S.seed || 1, style: P.style || 'sepia', duration: S.duration }); },
  draw(ctx, t, P, st, S) { drawOldFilm(ctx, t * S.duration, st); }
};
