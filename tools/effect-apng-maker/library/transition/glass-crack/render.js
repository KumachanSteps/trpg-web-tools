import shatter from '../glass-shatter/render.js';

/*
 * ガラスにひびが入る（演出・1回再生）
 * 「ガラスが割れる」と同じひびの作りで、割れ落ちずにひびが走って止まる。最後のコマはひびの入った画面のまま。
 */
const CRACK_END = 0.31; // 「ガラスが割れる」の時間で、ひびが走り終わるところ

export default {
  setup(P, S) {
    return shatter.setup({ ...P, crackOnly: true, image: null }, S);
  },
  draw(ctx, t, P, st, S) {
    // はじめは速く、だんだんゆっくり走る
    const q = CRACK_END * (1 - (1 - t) ** 2);
    shatter.cover(ctx, Math.max(q, 0.0001), { ...P, crackOnly: true, image: null, color: '#000000', fall: 'fall' }, st, { ...S, revealing: false });
  }
};
