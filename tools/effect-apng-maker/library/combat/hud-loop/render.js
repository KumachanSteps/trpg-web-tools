// 通常時の HUD 画面（TK 2026-12-14）：ロックオン素材と同じ HUD B の枠を、ロックオンなしでつなぎ目なくループ。HUD 標準／簡易
import { drawHudLoop } from '../../lockon.js';
// 動く部品の速さは長さ（S.duration）でちょうど一周するように切り上げてそろえるので、どの長さでもつなぎ目なくループする
export default {
  setup(P, S) { return { hud: P.hud === 'lite' ? 'Blite' : 'B' }; },
  draw(ctx, t, P, st, S) { drawHudLoop(ctx, t * S.duration, { hud: st.hud, loop: S.duration }); }
};
