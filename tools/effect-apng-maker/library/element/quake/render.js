import { quakeEffect } from '../../quake-screen.js';

/*
 * 地震と落石（ループ・3秒）：揺れ＋天井からこぼれる砂・砂ぼこり・落ちてくる石。
 * 強さ 小さな揺れ／大きな揺れ。ループでつなぎ目なく続く（天井が崩れるは element.ceiling-collapse）。画像を入れると、その画像ごと揺れる（TK 2026-12-01）。
 * 中身は quake-screen.js。
 */
export default quakeEffect;
