import { prepareGlassBreak, drawGlassBreak } from '../../glass-crack-screen.js';

/*
 * ガラスが割れる（白）（演出・1回再生）
 * 画面の周り → 中ほど → 中央の順に、バンッと3段階でひびが入る。段階ごとに画面が揺れ、細かなガラス片がこぼれ落ちる。
 * ひびの形は glass-crack-screen.js（TK の見本 APNG に寄せた v4）。「模様を変える」で別のひびになる（はじめは TK が選んだパターン2）。
 */
export default {
  setup(P, S) {
    return prepareGlassBreak({ w: S.w, h: S.h, seed: 1 + (S.seed || 1), tone: 'white', shake: P.shake ?? 1, shards: P.shards ?? 1 });
  },
  draw(ctx, t, P, st, S) {
    drawGlassBreak(ctx, t * S.duration, st);
  }
};
