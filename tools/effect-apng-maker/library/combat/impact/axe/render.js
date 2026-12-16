import { frameAsset } from '../../../frames.js';
import { prepareBloodFan, drawBloodFan } from '../../../blood-fan.js';

/*
 * 斧の振り下ろし（TK 攻撃エフェクト拡張 3 重い刃、2026-12-14）
 * 振り下ろしの衝撃（バット）のコマを赤く塗り直し、刃の切り口の線を足したシート（960×540・27コマ・30fps）から描く。
 * 作り方：/mnt/project-files/effect-apng-maker/new-assets/13-impact/heavy/axe.py（もとはニコニ・コモンズ nc142769）
 * 血しぶき＝あり のときは、赤い衝撃が消えて一拍おいた 0.75 秒に、命中点から上へ扇状に血が飛び散る（blood-fan.js）。
 */
const N = 27, FPS = 30, CLIP = N / FPS, BLOOD_AT = 0.75, BLOOD_LEN = 2.0;
const IX = 430 / 960, IY = 420 / 540;   // 命中点（画面に対する割合）
const sheet = frameAsset({ src: new URL('./frames.webp?v=1', import.meta.url).href, n: N, cols: 4, fw: 960, fh: 540 });

export default {
  async setup(P, S) {
    const st = { frames: await sheet.setup({}, S), blood: P.blood === 'splatter' };
    if (st.blood) st.fan = await prepareBloodFan();
    st.tEnd = st.blood ? BLOOD_AT + BLOOD_LEN : CLIP;
    return st;
  },
  draw(ctx, t, P, st, S) {
    // 長さが短いときは時間を速めて、最後のフレームまでに消えきるようにする
    const k = Math.max(1, st.tEnd / (S.duration * 0.99)), sec = t * S.duration * k;
    if (sec < CLIP) sheet.draw(ctx, sec / CLIP, {}, st.frames, S);
    if (st.blood && sec > BLOOD_AT) drawBloodFan(ctx, sec - BLOOD_AT, st.fan, { W: S.w, H: S.h, ox: S.w * IX, oy: S.h * IY });
  }
};
