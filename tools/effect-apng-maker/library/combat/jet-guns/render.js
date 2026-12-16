// 戦闘機の機銃（TK 2026-12-15）：左右の翼の機銃から曳光弾が画面の中央へ吸い込まれ、着弾の火花
import { prepareGuns, drawGuns } from '../../jet-weapons.js';
export default {
  setup(P, S) { return prepareGuns({ w: S.w, h: S.h, burst: P.burst === 'long' ? 1.8 : 1.0 }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, st.tEnd / (S.duration * 0.99)); drawGuns(ctx, t * S.duration * k, st); }
};
