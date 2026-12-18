// スタンガン（TK 2026-12-16）：中央の2つの電極のあいだで、青白い放電がバチバチとはじけ続ける（ループ）
import { drawStunGun } from '../../electric.js';
export default {
  setup(P, S) { return {}; },
  // 形は 1/20 秒ごとに作り直す。長さ（秒）ぶんで番号が一周するので、どの長さでもつなぎ目なくループする
  draw(ctx, t, P, st, S) { drawStunGun(ctx, t * S.duration, S.w, S.h, { loop: S.duration }); }
};
