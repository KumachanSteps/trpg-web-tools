/* OBS TRPGサポーター — Discord StreamKit の音声ウィジェットから1人分だけを出すカスタムCSS（自前）
 * face: 顔アイコン（丸・四角・長方形）。黙っているときは暗く、話しているときはPCの色で光る
 * portrait: 立ち絵。黙っているときの画像と話しているときの画像を切り替える
 * StreamKit のクラス名は、新しい形（Voice_voiceState__xxxx など）と古い形（.voice-state など）の両方で選ぶ。
 * 1人分の選び方は、アイコン画像のURL（cdn.discordapp.com/avatars/{ユーザーID}/…）に含まれるIDを使う。
 * Discordのアイコンを設定していない人はURLにIDが入らないので選べない（アイコンを設定してもらう）。
 * :has() を使うので OBS 31 以降が必要。実際のStreamKitではまだ確かめていない（verified: false）。 */
(function (global) {
  'use strict';

  const STATE = 'li[class*="Voice_voiceState"], li.voice-state';
  const AVATAR = 'img[class*="Voice_avatar"], img.avatar';
  const SPEAKING = 'img[class*="Voice_avatarSpeaking"], img.avatar.speaking, img.speaking';
  const NAME = '[class*="Voice_name"], [class*="Voice_user"], .user, .name';
  const PAD = 14;

  const safeId = id => (/^\d{15,21}$/.test(String(id || '')) ? String(id) : '0');
  const safeColor = c => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : '#ffffff');
  const safeImage = v => (typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '');
  const each = (selector, suffix) => selector.split(', ').map(s => s + suffix).join(', ');

  function base(userId) {
    const id = safeId(userId);
    const mine = each(STATE, `:has(img[src*="/${id}/"])`);
    return [
      'body { background-color: rgba(0, 0, 0, 0) !important; margin: 0 !important; overflow: hidden !important; }',
      '[class*="Voice_voiceContainer"], .voice-container, [class*="Voice_voiceStates"], .voice-states { margin: 0 !important; padding: 0 !important; background: transparent !important; }',
      `${STATE} { display: none !important; }`,
      `${mine} { display: block !important; position: fixed !important; inset: 0 !important; height: auto !important; margin: 0 !important; padding: 0 !important; background: transparent !important; }`,
      `${NAME} { display: none !important; }`
    ];
  }

  // shape: circle / square / rect。color: 光る色（PCの色）
  function faceCss(opts) {
    const color = safeColor(opts.color);
    const image = safeImage(opts.image);
    const radius = opts.shape === 'circle' ? '50%' : '12%';
    const box = opts.shape === 'rect'
      ? `width: calc(100vw - ${PAD * 2}px) !important; height: calc(100vh - ${PAD * 2}px) !important;`
      : `width: calc(100vmin - ${PAD * 2}px) !important; height: calc(100vmin - ${PAD * 2}px) !important;`;
    return base(opts.userId).concat([
      `${AVATAR} { position: fixed !important; left: 50% !important; bottom: ${PAD}px !important; top: auto !important; transform: translateX(-50%); ${box} max-width: none !important; object-fit: cover !important; border: 0 !important; border-radius: ${radius} !important; filter: brightness(0.55) saturate(0.8); transition: filter 0.15s ease; ${image ? `content: url("${image}");` : ''} }`,
      `${SPEAKING} { filter: none !important; animation: otsFaceGlow 0.7s ease-in-out infinite alternate; }`,
      `@keyframes otsFaceGlow { from { box-shadow: 0 0 0 3px ${color}, 0 0 8px 2px ${color}; } to { box-shadow: 0 0 0 5px ${color}, 0 0 ${PAD + 6}px 6px ${color}; } }`
    ]).join('\n');
  }

  // talk: 話しているときの画像、idle: 黙っているときの画像（どちらも空ならDiscordのアイコン）
  function portraitCss(opts) {
    const talk = safeImage(opts.talk);
    const idle = safeImage(opts.idle) || talk;
    return base(opts.userId).concat([
      `${AVATAR} { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; object-fit: contain !important; object-position: center bottom !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; ${idle ? `content: url("${idle}");` : 'filter: brightness(0.7);'} }`,
      `${SPEAKING} { ${talk ? `content: url("${talk}");` : 'filter: none !important;'} animation: none !important; }`
    ]).join('\n');
  }

  global.OTS_DISCORD_CSS = { version: '1.0', verified: false, faceCss, portraitCss };
})(typeof window !== 'undefined' ? window : globalThis);
