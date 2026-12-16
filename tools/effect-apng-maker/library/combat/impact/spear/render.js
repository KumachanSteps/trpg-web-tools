import { prepareSpear, drawSpear } from '../../../spear-thrust.js';
import { loadEx } from '../../../ex-bridge.js';

/*
 * 槍の突き（TK 攻撃エフェクト拡張 2 刺突、2026-12-08）：画面の中央へ正面から突き込み、赤い衝撃が広がる。
 * 血しぶき＝あり のときは、衝撃が消えて一拍おいた 0.7 秒に 血しぶき（中央）が一気に最大まで広がる
 * （文字画像APNGメーカーEX の splutter を quick で使う）。中身は spear-thrust.js。
 */
const BLOOD_AT = 0.7, BLOOD_LEN = 2.0;
export default {
  async setup(P, S) {
    const st = prepareSpear({ w: S.w, h: S.h, seed: S.seed || 1 });
    st.blood = P.blood === 'splatter';
    if (st.blood) {
      const ex = await loadEx();
      // 血の画像は読み込みに少し時間がかかるので、描けるようになるまで待つ（最大2秒）
      const probe = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(64, 64) : Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
      const g = probe.getContext('2d');
      for (let i = 0; i < 40; i++) {
        g.clearRect(0, 0, 64, 64);
        ex.Vampire.splutter(g, 32, 32, 0.1, 1.0, { quick: true });
        if (g.getImageData(32, 32, 1, 1).data[3] > 0) break;
        await new Promise(r => setTimeout(r, 50));
      }
      st.V = ex.Vampire;
      st.tEnd = BLOOD_AT + BLOOD_LEN;
    }
    return st;
  },
  draw(ctx, t, P, st, S) {
    const k = Math.max(1, (st.tEnd + 0.02) / (S.duration * 0.97)), sec = t * S.duration * k + 0.02;
    drawSpear(ctx, sec, st);
    if (st.blood && sec > BLOOD_AT) st.V.splutter(ctx, S.w / 2, S.h / 2, S.h / 540, Math.min(1.999, sec - BLOOD_AT), { quick: true });
  }
};
