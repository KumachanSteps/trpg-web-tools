// レーザー（電子攻撃。TK 2026-12-18）：cyber-attacks.js
import { prepareLaser, drawLaser, LASER_END } from '../../cyber-attacks.js';
export default {
  setup(P, S) { return prepareLaser({ w: S.w, h: S.h, seed: S.seed || 1 }); },
  draw(ctx, t, P, st, S) { const k = Math.max(1, LASER_END / (S.duration * 0.99)); drawLaser(ctx, t * S.duration * k, st); }
};
