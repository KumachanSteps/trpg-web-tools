// 戦闘機のミサイル（TK 2026-12-15）：画面の下からミサイルが煙を引いて中央へ飛び、爆発（explosion-screen.js）
import { prepareMissile, drawMissile } from '../../jet-weapons.js';
export default {
  setup(P, S) { return prepareMissile({ w: S.w, h: S.h, side: P.side === 'left' ? -1 : 1 }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, st.tEnd / (S.duration * 0.99)); drawMissile(ctx, t * S.duration * k, st); }
};
