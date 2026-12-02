import { shatterEffect } from '../../glass-shatter-screen.js';

/*
 * ガラスが砕ける（黒）（演出・1回再生）。TK 2026-12-02 の整理：向き（覆う／現れる）は使わず、
 * はじまり ①ひびの状態から（2秒）／②割れてから（3秒）と、砕け方 透明→黒／白の画面 ／ 黒／白の画面→透明。
 * 中身は glass-shatter-screen.js。
 */
export default shatterEffect('black');
