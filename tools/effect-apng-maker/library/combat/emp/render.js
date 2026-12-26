// EMP（電子攻撃。TK 2026-12-18）：cyber-attacks.js
import { prepareEmp, drawEmp, EMP_END } from '../../cyber-attacks.js';
export default {
  setup(P, S) { return prepareEmp({ w: S.w, h: S.h, seed: S.seed || 1 }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, EMP_END / (S.duration * 0.99)); drawEmp(ctx, t * S.duration * k, st); }
};
