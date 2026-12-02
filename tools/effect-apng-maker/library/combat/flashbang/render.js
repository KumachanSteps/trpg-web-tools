import { flashEffect } from '../../flash-screen.js';

/*
 * 閃光（閃光弾・1回再生・2秒）：0.1秒で中央から白がはじけて画面を埋める → 白いまま → 2回ぶり返して戻る／白いまま。
 * 中身は flash-screen.js。爆発（element.explosion）の「閃光」オプションも同じ描き方。
 */
export default flashEffect;
