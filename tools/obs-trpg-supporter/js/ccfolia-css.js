/* OBS TRPGサポーター — ココフォリアを目的ごとに切り出すカスタムCSS（自前）
 * board: 盤面（背景・前景・駒）だけ。チャット・BGM・ステータス・ボタン類・お知らせを消す
 * boardMessage: 盤面の下に出るメッセージ（メイン・情報タブの発言）だけ。オンのときは board からは消す
 * message: チャット欄（1つのタブ）だけ。背景は透明、文字は白＋縁取り。タブはURLやCSSでは選べず、
 *   読み込み直すとメインに戻るので、マウスを乗せたときだけタブを出して、OBSの「対話」で選べるようにする
 * status: キャラクターのステータス1人分だけ（左上に3倍で出す）。slot は 1 から
 * page: ブラウザソースの大きさ。'rect' はシーンの枠と同じ大きさ（チャットの文字を等倍で読めるように）。crop: その左上から使う範囲（OBSのクロップで切る）。なければ全体
 * 2026-12-23 ココフォリア 1.38.6 で確かめた。:has() を使うので OBS 31 以降（中のブラウザが Chrome 105 以上）が必要。
 * ココフォリアのクラス名（sc-xxxx）は更新のたびに変わるので使わない。MUIのクラス・role・構造だけで選ぶ。
 * ココフォリアの画面が変わったら、ここを直して version を上げる。 */
(function (global) {
  'use strict';

  const BOARD = '#root > div > div:has([data-field-object])';
  const STATUS = `${BOARD} > div:has(> div > span.MuiBadge-root)`;
  const BOARD_MSG = `${BOARD} > .MuiPaper-root[role="status"]`;
  const CHAT = '.MuiDrawer-paper:has(ul[role="log"])';

  const COMMON = [
    'body { background-color: rgba(0, 0, 0, 0) !important; margin: 0 auto; overflow: hidden; }',
    '#root, #root > div { background: transparent !important; }',
    '.MuiDialog-root { display: none !important; }',
    '#root > div > header.MuiAppBar-root { display: none !important; }'
  ];

  function boardCss(slot, opts) {
    const rules = COMMON.concat([
      '#root > div > .MuiDrawer-root { display: none !important; }',
      `${BOARD} { width: 100% !important; }`,
      `${BOARD} > div:has(.MuiSlider-root) { display: none !important; }`,
      `${STATUS} { display: none !important; }`,
      `${BOARD} button { display: none !important; }`
    ]);
    if (opts && opts.boardMessage) rules.push(`${BOARD_MSG} { display: none !important; }`);
    return rules.join('\n');
  }

  const BOARD_MSG_CSS = COMMON.concat([
    '#root > div > .MuiDrawer-root { display: none !important; }',
    '#root > div > div:not(:has([data-field-object])) { display: none !important; }',
    `${BOARD} { width: 100% !important; }`,
    `${BOARD} > :not(.MuiPaper-root[role="status"]) { display: none !important; }`,
    `${BOARD_MSG} { position: fixed !important; left: 0 !important; top: 0 !important; right: 0 !important; bottom: 0 !important; width: auto !important; max-width: none !important; margin: 0 !important; transform: none !important; }`,
    `${BOARD_MSG} > .MuiPaper-root { width: 100% !important; height: 100% !important; max-width: none !important; }`,
    `${BOARD_MSG} button { display: none !important; }`
  ]).join('\n');

  const MESSAGE_CSS = COMMON.concat([
    '#root > div > div:not(.MuiDrawer-root) { display: none !important; }',
    '#root > div > .MuiDrawer-root:not(:has(ul[role="log"])) { display: none !important; }',
    `${CHAT} { left: 0 !important; right: 0 !important; width: 100% !important; background: transparent !important; box-shadow: none !important; border: 0 !important; }`,
    `${CHAT} > :not(ul[role="log"]):not(:has(form)) { display: none !important; }`,
    // タブの列だけを下に重ねて、マウスを乗せたときだけ出す（OBSの「対話」でタブを選ぶ）
    `${CHAT} > :has(form) { position: absolute !important; left: 0 !important; right: 0 !important; bottom: 0 !important; opacity: 0; background: rgba(20, 20, 20, 0.92) !important; }`,
    `${CHAT}:hover > :has(form) { opacity: 1; }`,
    `${CHAT} > :has(form) > :not(form), ${CHAT} form > :not(header) { display: none !important; }`,
    'ul[role="log"] { background: transparent !important; }',
    'ul[role="log"] button { display: none !important; }',
    'ul[role="log"] h6, ul[role="log"] p { text-shadow: 0 0 3px #000, 0 0 3px #000, 0 1px 2px #000; }',
    'ul[role="log"] p { color: #fff !important; font-size: 18px !important; line-height: 1.5 !important; }',
    'ul[role="log"] h6 { font-size: 16px !important; }',
    'ul[role="log"] .MuiDivider-root { border-color: rgba(255, 255, 255, 0.25) !important; }'
  ]).join('\n');

  // フェード型：発言（1件ずつの行）が出てから sec 秒で消える。読み込み直したときに見えている行も同じように消える
  function fadeCss(chat) {
    if (!chat || chat.style !== 'fade') return '';
    const sec = Math.min(Math.max(3, Math.round(Number(chat.fadeSec)) || 20), 600);
    return '\n' + [
      `ul[role="log"] > div > div { animation: otsChatFade 0.8s ease-in ${sec}s forwards; }`,
      '@keyframes otsChatFade { to { opacity: 0; } }'
    ].join('\n');
  }

  function statusCss(slot) {
    const n = Math.min(Math.max(1, Math.floor(Number(slot)) || 1), 99);
    return COMMON.concat([
      '#root > div > .MuiDrawer-root { display: none !important; }',
      '#root > div > div:not(:has([data-field-object])) { display: none !important; }',
      `${BOARD} > div:not(:has(> div > span.MuiBadge-root)) { display: none !important; }`,
      `${STATUS} { position: fixed !important; left: 0 !important; top: 0 !important; zoom: 3; }`,
      `${STATUS} > div:not(:nth-child(${n})) { display: none !important; }`
    ]).join('\n');
  }

  global.OTS_CCFOLIA_CSS = {
    version: '1.2',
    checkedWith: 'CCFOLIA 1.38.6 (2026-12-23)',
    verified: true,
    kinds: {
      board: { page: { w: 1920, h: 1080 }, css: boardCss },
      boardMessage: { page: 'rect', css: () => BOARD_MSG_CSS },
      message: { page: 'rect', css: (slot, opts) => MESSAGE_CSS + fadeCss(opts && opts.chat) },
      status: { page: { w: 1920, h: 1080 }, crop: { w: 800, h: 160 }, css: statusCss }
    },
    cssFor(kind, slot, opts) {
      const k = this.kinds[kind];
      return k ? k.css(slot, opts) : '';
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
