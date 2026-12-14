import { prepareLockon, drawLockon } from '../../lockon.js';

/*
 * 戦闘機のロックオン（TK 2026-12-14）：HUD の画面で、緑の照準が 1.6 秒ほどターゲットを探して動き、
 * 1.75 秒に画面中央でシーカー照準（目盛りの円）が組み上がって赤でロックオンする。
 * HUD：標準（丸みのある大枠・弧の目盛り・レーダー・円グラフ・バー）／簡易（枠と弧の目盛りは同じ、動く所を減らしてゆっくり）。
 * 中身は lockon.js（照準 lockon-reticle.js、HUD の枠 lockon-hud.js）。
 */
export default {
  setup(P, S) { return prepareLockon({ w: S.w, h: S.h, style: 'C', hud: P.hud === 'lite' ? 'Blite' : 'B' }); },
  draw(ctx, t, P, st, S) {
    const k = Math.max(1, st.tEnd / (S.duration * 0.99));
    drawLockon(ctx, t * S.duration * k, st);
  }
};
