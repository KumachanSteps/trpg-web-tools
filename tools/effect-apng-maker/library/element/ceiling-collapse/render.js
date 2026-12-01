import { collapseEffect } from '../../quake-screen.js';

/*
 * 天井が崩れる（1回再生・3秒）：激しい揺れと落石のあと、大きな黒い瓦礫が下から積み重なり、最後は画面全体をふさぐ。
 * TK 2026-12-01：ループしないので、ループする「地震と落石」とは別のアセットにする。中身は quake-screen.js。
 */
export default collapseEffect;
