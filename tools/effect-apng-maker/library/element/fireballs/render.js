import { fireballsEffect } from '../../explosion-screen.js';

/*
 * 小さな火球の爆発（煙なし）：数・大きさ・広がり。数が多いと時間をずらして続けて起きる（間隔は長さに合わせる）。
 * 中身は explosion-screen.js（火球はノイズで1ピクセルずつ計算）。
 */
export default fireballsEffect;
