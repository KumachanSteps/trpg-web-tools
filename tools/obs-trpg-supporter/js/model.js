/* OBS TRPGサポーター — データの形・レイアウト・URLの組み立て・検証
 * 画面（app.js）とオーバーレイ（overlay.js）の両方から読む。DOMには触らない。 */
(function (global) {
  'use strict';

  const SCHEMA_VERSION = '0.1';
  const CANVAS = { w: 1920, h: 1080 };
  const SOURCE_PREFIX = 'TRPG | ';
  const DEFAULT_ADDRESS = 'ws://127.0.0.1:4455';
  const PUBLIC_OVERLAY_URL = 'https://kumachansteps.github.io/trpg-web-tools/tools/obs-trpg-supporter/overlay.html';
  // OBSのブラウザソースの初期CSS（背景を透明にする）
  const OBS_DEFAULT_CSS = 'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }';
  const MAX_PCS = 6;
  const PC_COLORS = ['#9c8ce8', '#e8848c', '#6fc3a0', '#e8b45c', '#6aa8e8', '#c98ad8'];

  /* ---------- ソースの役割 ---------- */

  // url: CCFOLIAのURLのひな形。{roomId} {characterId} を置き換える
  const ROLES = {
    board: { url: 'https://ccfolia.com/rooms/{roomId}', name: 'CCFOLIA Board' },
    background: { url: 'https://ccfolia.com/rooms/{roomId}', name: 'CCFOLIA Background' },
    message: { url: 'https://ccfolia.com/rooms/{roomId}', name: 'Message Box' },
    status: { url: 'https://ccfolia.com/rooms/{roomId}/characters/{characterId}', name: 'Status', needsSlot: true },
    overlay: { url: null, name: 'Overlay', overlay: true },
    discord: { url: null, name: 'Discord Voice', userUrl: true },
    custom: { url: null, name: 'CCFOLIA', userUrl: true }
  };
  const ROLE_IDS = Object.keys(ROLES);

  /* ---------- レイアウト（1920x1080 の座標） ---------- */

  // kind: board / status（slot番号）/ message / portrait / enemy / log / title / scene / card / voice
  const LAYOUTS = {
    standard: [
      { kind: 'title', x: 40, y: 24, w: 900, h: 52 },
      { kind: 'scene', x: 1440, y: 24, w: 440, h: 52 },
      { kind: 'board', x: 40, y: 96, w: 1376, h: 774 },
      { kind: 'status', slot: 0, x: 1440, y: 96, w: 440, h: 180 },
      { kind: 'status', slot: 1, x: 1440, y: 294, w: 440, h: 180 },
      { kind: 'status', slot: 2, x: 1440, y: 492, w: 440, h: 180 },
      { kind: 'status', slot: 3, x: 1440, y: 690, w: 440, h: 180 },
      { kind: 'message', x: 40, y: 890, w: 1840, h: 166 }
    ],
    novel: [
      { kind: 'title', x: 40, y: 24, w: 900, h: 52 },
      { kind: 'scene', x: 1440, y: 24, w: 440, h: 52 },
      { kind: 'status', slot: 0, x: 40, y: 96, w: 240, h: 140 },
      { kind: 'status', slot: 1, x: 40, y: 256, w: 240, h: 140 },
      { kind: 'status', slot: 2, x: 40, y: 416, w: 240, h: 140 },
      { kind: 'status', slot: 3, x: 40, y: 576, w: 240, h: 140 },
      { kind: 'portrait', x: 300, y: 96, w: 1320, h: 620 },
      { kind: 'board', x: 1640, y: 96, w: 240, h: 135 },
      { kind: 'message', x: 160, y: 740, w: 1600, h: 300 }
    ],
    combat: [
      { kind: 'title', x: 40, y: 24, w: 900, h: 52 },
      { kind: 'scene', x: 1312, y: 24, w: 568, h: 52 },
      { kind: 'board', x: 40, y: 96, w: 1248, h: 702 },
      { kind: 'enemy', x: 1312, y: 96, w: 568, h: 250 },
      { kind: 'status', slot: 0, x: 1312, y: 366, w: 568, h: 93 },
      { kind: 'status', slot: 1, x: 1312, y: 479, w: 568, h: 93 },
      { kind: 'status', slot: 2, x: 1312, y: 592, w: 568, h: 93 },
      { kind: 'status', slot: 3, x: 1312, y: 705, w: 568, h: 93 },
      { kind: 'log', x: 40, y: 818, w: 1840, h: 238 }
    ],
    break: [
      { kind: 'card', x: 360, y: 200, w: 1200, h: 600 },
      { kind: 'voice', x: 360, y: 830, w: 1200, h: 190 }
    ]
  };
  // scene: 「3. 映すものと配置」の枠に合わせる（座標はURLの rg で渡す）
  const LAYOUT_IDS = ['scene'].concat(Object.keys(LAYOUTS));

  /* ---------- 見た目（オーバーレイの色） ---------- */

  const THEMES = {
    noir: { panel: 'rgba(16, 18, 24, 0.86)', ink: '#f3f1ec', muted: '#b7b2a6', accent: '#d4a24c', frame: 'rgba(212, 162, 76, 0.85)', font: 'sans', glow: false },
    archive: { panel: 'rgba(52, 38, 24, 0.9)', ink: '#f4e8cf', muted: '#d1bc95', accent: '#c4934f', frame: 'rgba(196, 147, 79, 0.9)', font: 'serif', glow: false },
    minimal: { panel: 'rgba(255, 255, 255, 0.9)', ink: '#1f2328', muted: '#59606b', accent: '#59606b', frame: 'rgba(255, 255, 255, 0.85)', font: 'sans', glow: false },
    neon: { panel: 'rgba(12, 8, 28, 0.86)', ink: '#f5f3ff', muted: '#b9b2e0', accent: '#22d3ee', frame: 'rgba(34, 211, 238, 0.9)', font: 'sans', glow: true }
  };
  const THEME_IDS = Object.keys(THEMES);

  /* ---------- 小物 ---------- */

  const clone = value => JSON.parse(JSON.stringify(value));
  const isHex = value => /^#[0-9a-f]{6}$/i.test(String(value || ''));
  const str = (value, max = 200) => String(value == null ? '' : value).slice(0, max);
  const toSize = value => {
    const n = Math.round(Number(value));
    return Number.isFinite(n) && n >= 1 && n <= 8192 ? n : null;
  };

  function codeError(code, params) {
    const error = new Error(code);
    error.code = code;
    error.params = params || {};
    return error;
  }

  // CCFOLIAのルームURL・キャラクターURL・IDのどれを貼っても、IDだけを取り出す
  function parseRoomId(input) {
    const text = String(input || '').trim();
    if (!text) return '';
    const match = text.match(/ccfolia\.com\/rooms\/([A-Za-z0-9_-]+)/);
    if (match) return match[1];
    return /^[A-Za-z0-9_-]+$/.test(text) ? text : null;
  }

  function parseCharacterId(input) {
    const text = String(input || '').trim();
    if (!text) return '';
    const match = text.match(/\/characters\/([A-Za-z0-9_-]+)/);
    if (match) return match[1];
    return /^[A-Za-z0-9_-]+$/.test(text) ? text : null;
  }

  /* ---------- 初期データ ---------- */

  function defaultParticipant(index) {
    return { slot: `PC${index + 1}`, name: '', characterId: '', color: PC_COLORS[index % PC_COLORS.length], discord: defaultPcDiscord() };
  }

  /* ---------- Discord（v0.29）----------
   * 顔アイコン（face）と立ち絵（portrait）は、Discord StreamKit の音声ウィジェットを1人分だけ残すCSSで作る。
   * face.image / portrait.talk / portrait.idle は、選んだ画像を縮めた data: URL（空ならDiscordのアイコン）。
   * portrait.mode: none（置かない）/ images（話す・黙るの2枚をStreamKitで切り替え）/ url（Reactiveなど、URLをそのまま使う） */
  const FACE_SHAPES = ['circle', 'square', 'rect'];
  const PORTRAIT_MODES = ['none', 'images', 'url'];
  const MAX_IMAGE_CHARS = 600000;

  function defaultPcDiscord() {
    return { userId: '', face: '', portrait: { mode: 'none', talk: '', idle: '', url: '' } };
  }

  function defaultDiscord() {
    return { guildId: '', channelId: '', shape: 'circle' };
  }

  const isSnowflake = v => /^\d{15,21}$/.test(String(v || ''));
  const cleanImage = v => (typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= MAX_IMAGE_CHARS ? v : '');

  // StreamKitの音声ウィジェットのURL（または「サーバーID/チャンネルID」）から2つのIDを取り出す
  function parseVoiceUrl(input) {
    const text = String(input || '').trim();
    if (!text) return { guildId: '', channelId: '' };
    const m = text.match(/overlay\/voice\/(\d{15,21})\/(\d{15,21})/) || text.match(/^(\d{15,21})\s*[/ ,]\s*(\d{15,21})$/);
    return m ? { guildId: m[1], channelId: m[2] } : null;
  }

  function parseUserId(input) {
    const text = String(input || '').trim();
    if (!text) return '';
    const m = text.match(/(?:users|avatars)\/(\d{15,21})/);
    if (m) return m[1];
    return isSnowflake(text) ? text : null;
  }

  // 立ち絵のURL（Reactiveなど）。https だけ
  function parsePortraitUrl(input) {
    const text = String(input || '').trim();
    if (!text) return '';
    try {
      const u = new URL(text);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
      return u.toString().slice(0, 2048);
    } catch (error) { return null; }
  }

  function normalizePcDiscord(raw) {
    const out = defaultPcDiscord();
    if (!raw || typeof raw !== 'object') return out;
    out.userId = parseUserId(raw.userId) || '';
    out.face = cleanImage(raw.face);
    const pr = raw.portrait && typeof raw.portrait === 'object' ? raw.portrait : {};
    out.portrait.mode = PORTRAIT_MODES.includes(pr.mode) ? pr.mode : 'none';
    out.portrait.talk = cleanImage(pr.talk);
    out.portrait.idle = cleanImage(pr.idle);
    out.portrait.url = parsePortraitUrl(pr.url) || '';
    return out;
  }

  function voiceWidgetUrl(project) {
    const d = project.discord;
    if (!isSnowflake(d.guildId) || !isSnowflake(d.channelId)) throw codeError('need_voice');
    const q = 'icon=true&online=true&logo=white&text_color=%23ffffff&text_size=14&text_outline_color=%23000000&text_outline_size=0&text_shadow_color=%23000000&text_shadow_size=0&bg_color=%231e2124&bg_opacity=0&bg_shadow_color=%23000000&bg_shadow_size=0&invite_code=&limit_speaking=false&small_avatars=false&hide_names=true&fade_chat=0';
    return `https://streamkit.discord.com/overlay/voice/${d.guildId}/${d.channelId}?${q}`;
  }

  function defaultSources() {
    return [
      { inputName: `${SOURCE_PREFIX}CCFOLIA Board`, role: 'board', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' },
      { inputName: `${SOURCE_PREFIX}Status PC1`, role: 'status', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' },
      { inputName: `${SOURCE_PREFIX}Chat Main`, role: 'message', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' },
      { inputName: `${SOURCE_PREFIX}Overlay`, role: 'overlay', slot: 0, url: '', cssMode: 'keep', css: '', width: 1920, height: 1080 }
    ];
  }

  function defaultProject() {
    return {
      app: 'obs-trpg-supporter',
      schemaVersion: SCHEMA_VERSION,
      websocket: { address: DEFAULT_ADDRESS },
      ccfolia: { roomId: '' },
      participants: [defaultParticipant(0), defaultParticipant(1), defaultParticipant(2)],
      overlay: { layout: 'scene', theme: 'noir', accent: '', title: '', subtitle: '', scene: '', message: '', resume: '', plates: true },
      sources: defaultSources(),
      scene: defaultScene(),
      discord: defaultDiscord()
    };
  }

  function sanitizeSource(raw) {
    const role = ROLE_IDS.includes(raw && raw.role) ? raw.role : 'custom';
    return {
      inputName: str(raw && raw.inputName, 256),
      role,
      slot: Math.max(0, Math.min(MAX_PCS - 1, Math.round(Number(raw && raw.slot) || 0))),
      url: str(raw && raw.url, 2048),
      cssMode: raw && raw.cssMode === 'set' ? 'set' : 'keep',
      css: str(raw && raw.css, 200000),
      width: toSize(raw && raw.width) || '',
      height: toSize(raw && raw.height) || ''
    };
  }

  // 保存データ・読み込んだファイルを、いまの形にそろえる
  function normalizeProject(raw) {
    const base = defaultProject();
    if (!raw || typeof raw !== 'object') return base;
    const out = base;
    if (raw.websocket && typeof raw.websocket.address === 'string') out.websocket.address = str(raw.websocket.address, 200);
    if (raw.ccfolia) out.ccfolia.roomId = parseRoomId(raw.ccfolia.roomId) || '';
    if (Array.isArray(raw.participants)) {
      out.participants = raw.participants.slice(0, MAX_PCS).map((p, i) => ({
        slot: `PC${i + 1}`,
        name: str(p && (p.name != null ? p.name : p.displayName), 60),
        characterId: parseCharacterId(p && (p.characterId != null ? p.characterId : p.ccfoliaCharacterId)) || '',
        color: isHex(p && (p.color || p.themeColor)) ? (p.color || p.themeColor) : PC_COLORS[i % PC_COLORS.length],
        discord: normalizePcDiscord(p && p.discord)
      }));
    }
    if (raw.overlay && typeof raw.overlay === 'object') {
      const o = raw.overlay;
      out.overlay = {
        layout: LAYOUT_IDS.includes(o.layout) ? o.layout : 'scene',
        theme: THEME_IDS.includes(o.theme) ? o.theme : 'noir',
        accent: isHex(o.accent) ? o.accent : '',
        title: str(o.title, 80),
        subtitle: str(o.subtitle, 120),
        scene: str(o.scene, 60),
        message: str(o.message, 120),
        resume: /^\d{1,2}:\d{2}$/.test(String(o.resume || '')) ? o.resume : '',
        plates: o.plates !== false
      };
    }
    if (Array.isArray(raw.sources)) out.sources = raw.sources.slice(0, 40).map(sanitizeSource);
    out.scene = normalizeScene(raw.scene);
    if (out.scene.preset === 'auto') out.scene.preset = resolvePreset(out, 'auto');
    if (raw.discord && typeof raw.discord === 'object') {
      out.discord.guildId = isSnowflake(raw.discord.guildId) ? String(raw.discord.guildId) : '';
      out.discord.channelId = isSnowflake(raw.discord.channelId) ? String(raw.discord.channelId) : '';
      out.discord.shape = FACE_SHAPES.includes(raw.discord.shape) ? raw.discord.shape : 'circle';
    }
    return out;
  }

  // Nodeスクリプト用の config.json（update-sources.mjs の形）も読めるようにする
  function fromCliConfig(raw) {
    const project = defaultProject();
    project.websocket.address = str(raw.websocket && raw.websocket.address, 200) || DEFAULT_ADDRESS;
    project.ccfolia.roomId = parseRoomId(raw.ccfolia && raw.ccfolia.roomId) || '';
    project.participants = [];
    const sources = [];
    let overlay = '';
    (raw.sources || []).slice(0, 40).forEach(item => {
      const template = String(item.urlTemplate || '');
      const src = sanitizeSource({ inputName: item.inputName, role: 'custom', url: template, width: item.width, height: item.height });
      if (template === ROLES.board.url) src.role = /message/i.test(src.inputName) ? 'message' : /background/i.test(src.inputName) ? 'background' : 'board';
      else if (template === ROLES.status.url) {
        src.role = 'status';
        let index = project.participants.findIndex(p => p.characterId === parseCharacterId(item.characterId));
        if (index < 0 && project.participants.length < MAX_PCS) {
          index = project.participants.length;
          const p = defaultParticipant(index);
          p.characterId = parseCharacterId(item.characterId) || '';
          project.participants.push(p);
        }
        src.slot = Math.max(0, index);
      } else if (/\/obs-trpg-supporter\/overlay\.html/.test(template)) {
        src.role = 'overlay';
        overlay = template;
      }
      else if (/^https:\/\/streamkit\.discord\.com\//.test(template)) src.role = 'discord';
      if (src.role !== 'custom' && src.role !== 'discord') src.url = '';
      if (typeof item.css === 'string') { src.cssMode = 'set'; src.css = str(item.css, 200000); }
      sources.push(src);
    });
    // オーバーレイのURLから、レイアウト・文字・PCの名前と色を戻す
    if (overlay) {
      const o = parseOverlayParams(overlay.includes('?') ? overlay.slice(overlay.indexOf('?')) : '');
      ['layout', 'theme', 'accent', 'title', 'subtitle', 'scene', 'message', 'resume', 'plates'].forEach(key => { project.overlay[key] = o[key]; });
      o.pcs.forEach((pc, i) => {
        if (!project.participants[i]) project.participants[i] = defaultParticipant(i);
        if (pc.name !== `PC${i + 1}`) project.participants[i].name = pc.name;
        project.participants[i].color = pc.color;
      });
    }
    if (!project.participants.length) project.participants = [defaultParticipant(0)];
    project.sources = sources;
    return project;
  }

  function importConfig(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sources)) throw codeError('import_invalid');
    const cli = raw.app !== 'obs-trpg-supporter' && raw.sources.some(item => item && 'urlTemplate' in item);
    return cli ? fromCliConfig(raw) : normalizeProject(raw);
  }

  /* ---------- シーンを作る（v0.2）---------- */

  // 映すもの。role は ROLES のキー、css は ccfolia-css.js のキー
  const SCENE_KINDS = {
    board: { role: 'board', input: 'CCFOLIA Board', ccfolia: true },
    boardMessage: { role: 'board', input: 'Board Message', ccfolia: true },
    message: { role: 'message', input: 'Chat', ccfolia: true, perTab: true },
    status: { role: 'status', input: 'Status', ccfolia: true, perPc: true },
    face: { role: 'discord', input: 'Face', ccfolia: false, perPc: true, discord: true },
    portrait: { role: 'discord', input: 'Portrait', ccfolia: false, perPc: true, discord: true },
    overlay: { role: 'overlay', input: 'Overlay', ccfolia: false }
  };
  const SCENE_KIND_IDS = Object.keys(SCENE_KINDS);
  // 以前の auto（おまかせ）は、読みこむときにPLの人数で選びなおす（2人以下→typeB、3人→typeC、4人以上→typeA）。
  // typeB = 2人・左上に盤面、typeD = 2人・中央に盤面（下に盤面メッセージとステータス、ステータスの横にPLの顔）、
  // typeC = 3人・左上に盤面（下にチャット・盤面メッセージ・雑談、右にステータスと立ち絵）、typeA = 4人以上・中央に盤面、
  // typeE = 4人・左上に盤面（右に2列で、PCごとに秘匿チャットとステータス。左右の列は少し縦にずらす）
  const SCENE_PRESETS = ['typeB', 'typeD', 'typeC', 'typeE', 'typeA', 'boardFull'];
  // ひな形を選んだときに映すステータスの数（足りなければPCを足し、多ければ後ろのPCを消したものにする）
  const PRESET_PCS = { typeB: 2, typeD: 2, typeC: 3, typeE: 4, typeA: 4 };
  const OLD_PRESETS = { boardLarge: 'auto', chatBottom: 'typeA' };
  const SNAP = 20;
  // チャット欄に出すタブ。mainInfo: メイン＋情報、mainInfoTalk: ＋雑談、secret: ＋HOごとの秘匿タブ
  const CHAT_MODES = ['mainInfo', 'mainInfoTalk', 'secret'];
  const MAX_SECRET_TABS = 6;
  // チャット欄の出方。fixed: 履歴を出したまま、fade: 発言から fadeSec 秒で消える
  const CHAT_STYLES = ['fixed', 'fade'];
  const DEFAULT_FADE = ['Info', 'Secret 1', 'Secret 2', 'Secret 3', 'Secret 4', 'Secret 5', 'Secret 6'];

  function defaultScene() {
    return {
      name: `${SOURCE_PREFIX}Main`, preset: 'typeC', audio: 'board',
      on: { board: true, boardMessage: true, message: true, status: true, face: false, portrait: false, overlay: false },
      // fade: フェード型にするチャット欄（タブの input 名：Main / Info / Talk / Secret 1…）。ほかは固定型
      // 情報・秘匿タブはフェード、メイン・雑談は固定がはじめの設定
      chat: { mode: 'mainInfo', secret: [], fade: DEFAULT_FADE.slice(), fadeSec: 20, fadeV: 2 },
      rects: {},
      // プレビューで消したもの・動かないようにしたもの・重なり順（下→上）。どれも rects と同じキー
      hidden: [], locked: [], order: []
    };
  }

  // チャット欄のタブ一覧。id: main / info / talk / secret。label は秘匿タブだけ（ほかは画面の言葉で出す）
  function chatTabs(project) {
    const chat = project.scene.chat;
    const tabs = [{ id: 'main', input: 'Main' }, { id: 'info', input: 'Info' }];
    if (chat.mode !== 'mainInfo') tabs.push({ id: 'talk', input: 'Talk' });
    if (chat.mode === 'secret') {
      // 名前を入れていなければ、映すPC（ステータスを消していないPC）の数だけ。2人用のひな形なら2つ
      const hidden = project.scene.hidden || [];
      const shownPcs = project.participants.filter((p, i) => !hidden.includes(`status:${i}`));
      const names = chat.secret.length ? chat.secret : (shownPcs.length ? shownPcs : project.participants).map(p => p.slot);
      names.slice(0, MAX_SECRET_TABS).forEach((name, i) => tabs.push({ id: 'secret', input: `Secret ${i + 1}`, label: name || `${i + 1}` }));
    }
    return tabs;
  }

  function cleanRect(r) {
    if (!r || typeof r !== 'object') return null;
    const n = v => Math.round(Number(v));
    const out = { x: n(r.x), y: n(r.y), w: n(r.w), h: n(r.h) };
    if (![out.x, out.y, out.w, out.h].every(Number.isFinite) || out.w < SNAP || out.h < SNAP) return null;
    return clampRect(out);
  }

  function clampRect(r) {
    const w = Math.min(Math.max(r.w, SNAP * 2), CANVAS.w);
    const h = Math.min(Math.max(r.h, SNAP * 2), CANVAS.h);
    return { x: Math.min(Math.max(r.x, 0), CANVAS.w - w), y: Math.min(Math.max(r.y, 0), CANVAS.h - h), w, h };
  }

  const SCENE_KEY = /^(board|boardMessage|overlay|status:\d|message:\d|face:\d|portrait:\d)$/;

  function normalizeScene(raw) {
    const base = defaultScene();
    if (!raw || typeof raw !== 'object') return base;
    if (typeof raw.name === 'string' && raw.name.trim()) base.name = str(raw.name.trim(), 120);
    if (SCENE_PRESETS.includes(raw.preset) || raw.preset === 'auto') base.preset = raw.preset;
    else if (OLD_PRESETS[raw.preset]) base.preset = OLD_PRESETS[raw.preset];
    if (typeof raw.audio === 'string') base.audio = str(raw.audio, 40);
    if (raw.on && typeof raw.on === 'object') SCENE_KIND_IDS.forEach(k => { if (k in raw.on) base.on[k] = Boolean(raw.on[k]); });
    if (raw.chat && typeof raw.chat === 'object') {
      if (CHAT_MODES.includes(raw.chat.mode)) base.chat.mode = raw.chat.mode;
      // v0.31 のときの「全部固定」（はじめの設定）は、新しいはじめの設定に置きかえる
      if (Array.isArray(raw.chat.fade) && raw.chat.fadeV === 2) base.chat.fade = [...new Set(raw.chat.fade.filter(v => /^(Main|Info|Talk|Secret [1-6])$/.test(String(v))))];
      // v0.29 はチャット欄すべてを同じ出方にしていた
      else if (raw.chat.style === 'fade') base.chat.fade = ['Main', 'Info', 'Talk'].concat([1, 2, 3, 4, 5, 6].map(n => `Secret ${n}`));
      const sec = Math.round(Number(raw.chat.fadeSec));
      if (Number.isFinite(sec) && sec >= 3 && sec <= 600) base.chat.fadeSec = sec;
      if (Array.isArray(raw.chat.secret)) base.chat.secret = raw.chat.secret.slice(0, MAX_SECRET_TABS).map(v => str(String(v).trim(), 40)).filter(Boolean);
    }
    if (raw.rects && typeof raw.rects === 'object') {
      Object.keys(raw.rects).slice(0, 40).forEach(key => {
        const r = cleanRect(raw.rects[key]);
        if (r && SCENE_KEY.test(key)) base.rects[key] = r;
      });
    }
    ['hidden', 'locked', 'order'].forEach(name => {
      if (Array.isArray(raw[name])) base[name] = [...new Set(raw[name].filter(key => typeof key === 'string' && SCENE_KEY.test(key)))].slice(0, 30);
    });
    return base;
  }

  // シーンに置く物の一覧（オンのもの。プレビューで消したものも含む）。下→上の重なり順。key は rects のキー
  function allSceneItems(project) {
    const scene = project.scene;
    const on = scene.on;
    const items = [];
    if (on.board) items.push({ key: 'board', kind: 'board', slot: 0 });
    // 立ち絵は盤面のすぐ上（ステータス・顔・チャットが立ち絵の上に重なるように）。「置かない」のPCは出さない
    if (on.portrait) project.participants.forEach((p, i) => { if (p.discord.portrait.mode !== 'none') items.push({ key: `portrait:${i}`, kind: 'portrait', slot: i }); });
    if (on.status) project.participants.forEach((p, i) => items.push({ key: `status:${i}`, kind: 'status', slot: i }));
    if (on.face) project.participants.forEach((p, i) => items.push({ key: `face:${i}`, kind: 'face', slot: i }));
    if (on.message) chatTabs(project).forEach((tab, i) => items.push({ key: `message:${i}`, kind: 'message', slot: i, tab }));
    if (on.boardMessage) items.push({ key: 'boardMessage', kind: 'boardMessage', slot: 0 });
    // 重なり順を決めたものはその順に。決めていないもの（あとで増えたPCなど）はその上に、ひな形の順で
    const order = scene.order || [];
    const rank = (item, i) => (order.includes(item.key) ? order.indexOf(item.key) : 1000 + i);
    const sorted = items.map((item, i) => ({ item, r: rank(item, i) })).sort((a, b) => a.r - b.r).map(x => x.item);
    // 枠・タイトルはいつも一番上
    if (on.overlay) sorted.push({ key: 'overlay', kind: 'overlay', slot: 0 });
    const hidden = scene.hidden || [];
    const locked = scene.locked || [];
    sorted.forEach(item => { item.hidden = hidden.includes(item.key); item.locked = locked.includes(item.key); });
    return sorted;
  }

  // OBSに作るもの（プレビューで消したものを除く）
  function sceneItems(project) {
    return allSceneItems(project).filter(item => !item.hidden);
  }

  // 重なり順を1つ上（dir=1）／下（dir=-1）へ。枠・タイトルは動かさない
  function moveInOrder(project, key, dir) {
    // 消したものは飛ばして、見えている隣と入れ替える
    const items = allSceneItems(project).filter(item => item.kind !== 'overlay');
    const keys = items.map(item => item.key);
    const i = keys.indexOf(key);
    let j = i + dir;
    while (j >= 0 && j < keys.length && items[j].hidden) j += dir;
    if (i < 0 || j < 0 || j >= keys.length) return false;
    [keys[i], keys[j]] = [keys[j], keys[i]];
    project.scene.order = keys;
    return true;
  }

  const snap = v => Math.round(v / SNAP) * SNAP;

  // ステータス1人分の横:縦（ccfolia-css.js の status の crop と同じ 800x160）
  const STATUS_ASPECT = 5;



  // ひな形の配置。PCの人数に合わせてステータスを並べる
  // 以前の「おまかせ」のときに使う型。映すPC（消していないもの）が2人以下なら型B、3人なら型C、それより多ければ型A
  function resolvePreset(project, preset) {
    if (preset !== 'auto') return preset;
    const hidden = project.scene.hidden || [];
    const shown = project.participants.filter((p, i) => !hidden.includes(`status:${i}`)).length;
    return shown <= 2 ? 'typeB' : shown === 3 ? 'typeC' : 'typeA';
  }

  // 枠の中に、いくつかの枠を縦（または横）に等分して並べる。消したものは数えず、戻したときのために先頭の位置に置く
  function splitInto(rects, keys, hidden, box, gap, forceVertical) {
    const shown = keys.filter(k => !hidden.includes(k));
    const n = Math.max(shown.length, 1);
    const vertical = forceVertical || box.h >= box.w;
    const each = Math.floor(((vertical ? box.h : box.w) - gap * (n - 1)) / n);
    keys.forEach(k => {
      const i = Math.max(shown.indexOf(k), 0);
      rects[k] = vertical
        ? { x: box.x, y: box.y + i * (each + gap), w: box.w, h: each }
        : { x: box.x + i * (each + gap), y: box.y, w: each, h: box.h };
    });
  }

  // ステータスを、下端をそろえて縦に積む（幅 w、高さは 5:1）
  function stackStatus(rects, keys, hidden, x, bottom, w, gap) {
    const h = Math.round(w / STATUS_ASPECT);
    const shown = keys.filter(k => !hidden.includes(k));
    const n = shown.length;
    keys.forEach(k => {
      const i = shown.indexOf(k);
      const row = i < 0 ? n - 1 : i;
      rects[k] = { x, y: bottom - (n - row) * (h + gap) + gap, w, h };
    });
  }

  // ひな形の配置（1920×1080）。配信の画面例から：盤面は16:9のまま上に、盤面メッセージは盤面の外の下に
  function presetRects(project, presetId) {
    const preset = resolvePreset(project, presetId);
    const hidden = project.scene.hidden || [];
    const rects = {};
    const statusKeys = project.participants.map((p, i) => `status:${i}`);
    const tabKeys = chatTabs(project).map((tab, i) => `message:${i}`);
    if (preset === 'boardFull') {
      // 盤面を画面いっぱいに。下の帯に、左からチャット（メイン）・盤面メッセージ・雑談を重ねる。ステータスは右上
      rects.board = { x: 0, y: 0, w: 1920, h: 1080 };
      rects.boardMessage = { x: 560, y: 840, w: 800, h: 200 };
      bandTabs(project, rects, tabKeys, hidden, { x: 40, y: 800, w: 460, h: 240 }, { x: 1420, y: 800, w: 460, h: 240 });
      stackStatus(rects, statusKeys, hidden, 1560, 680, 320, 12);
    } else if (preset === 'typeC') {
      // 3人・左上に盤面：下の帯に、左からチャット（メイン）・盤面メッセージ・ほかのタブ（雑談など）。
      // 右の列はPCごとに1段ずつ、立ち絵の場所を空けてステータスを段の下に置く。基本情報は余白にオーバーレイで
      rects.board = { x: 40, y: 40, w: 1380, h: 776 };
      rects.boardMessage = { x: 440, y: 856, w: 620, h: 204 };
      bandTabs(project, rects, tabKeys, hidden, { x: 20, y: 836, w: 400, h: 224 }, { x: 1080, y: 836, w: 380, h: 224 });
      const shownPcs = statusKeys.filter(k => !hidden.includes(k));
      const slot = Math.floor(1040 / Math.max(shownPcs.length, 1));
      statusKeys.forEach(k => {
        const i = Math.max(shownPcs.indexOf(k), 0);
        rects[k] = { x: 1560, y: 20 + slot * (i + 1) - 84, w: 340, h: 68 };
      });
    } else if (preset === 'typeE') {
      // 4人・左上に盤面：下の帯は3人 左上と同じ並び。右は2列で、奇数番目のPCを左の列、偶数番目を右の列に。
      // PCごとに秘匿チャットの下にステータス。右の列は少し下にずらして、左右の段が縦に一部重なるようにする
      rects.board = { x: 30, y: 30, w: 1290, h: 726 };
      rects.boardMessage = { x: 410, y: 786, w: 520, h: 274 };
      bandTabs(project, rects, tabKeys, hidden, { x: 20, y: 786, w: 380, h: 274 }, { x: 940, y: 786, w: 370, h: 274 });
      const shownPcs = statusKeys.filter(k => !hidden.includes(k));
      const rows = Math.max(Math.ceil(shownPcs.length / 2), 1);
      const shift = rows > 1 ? 160 : 0;
      const slot = Math.floor((1040 - shift) / rows);
      statusKeys.forEach(k => {
        const i = Math.max(shownPcs.indexOf(k), 0);
        const col = i % 2;
        const row = Math.floor(i / 2);
        rects[k] = { x: 1340 + col * 290, y: 20 + slot * (row + 1) - 54 + col * shift, w: 270, h: 54 };
      });
    } else if (preset === 'typeD') {
      // 2人・中央に盤面：左右の端は立ち絵、下に盤面メッセージとステータス2人分。
      // ステータスの左はPLの顔の場所（Discordのオーバーレイで話すと光らせる）なので空けておく
      rects.board = { x: 370, y: 110, w: 1180, h: 664 };
      rects.boardMessage = { x: 140, y: 820, w: 800, h: 230 };
      splitInto(rects, tabKeys.filter((k, i) => chatTabs(project)[i].id !== 'secret'), hidden, { x: 20, y: 110, w: 330, h: 664 }, 10, true);
      const shownPcs = statusKeys.filter(k => !hidden.includes(k));
      statusKeys.forEach(k => {
        const i = Math.max(shownPcs.indexOf(k), 0);
        // 3人目以降は2列の下に詰める
        rects[k] = { x: 1110 + (i % 2) * 460, y: 900 + Math.floor(i / 2) * 80, w: 320, h: 64 };
      });
    } else if (preset === 'typeB') {
      // 型B（PL1〜2）：盤面を左上に、その下に盤面メッセージを大きく。右側は立ち絵の場所、ステータスは右下に大きく
      rects.board = { x: 60, y: 60, w: 1200, h: 675 };
      // 下の帯に、左からチャット（メイン）・盤面メッセージ・雑談。秘匿タブは盤面の右に縦に
      rects.boardMessage = { x: 440, y: 780, w: 600, h: 260 };
      bandTabs(project, rects, tabKeys, hidden, { x: 60, y: 780, w: 360, h: 260 }, { x: 1060, y: 780, w: 400, h: 260 });
      stackStatus(rects, statusKeys, hidden, 1480, 1040, 400, 20);
    } else {
      // 型A（PL3〜5）：盤面を中央の上に。下の帯に、左からチャット（メイン）・盤面メッセージ・ほかのタブ。
      // 左右の端は立ち絵の場所で、ステータスは左右に交互に、下端をそろえて積む
      rects.board = { x: 330, y: 40, w: 1260, h: 709 };
      rects.boardMessage = { x: 610, y: 880, w: 700, h: 180 };
      bandTabs(project, rects, tabKeys, hidden, { x: 200, y: 800, w: 390, h: 260 }, { x: 1330, y: 800, w: 390, h: 260 });
      // ステータスは前半を左、後半を右に（4人なら2人ずつ）
      const shownPcs = statusKeys.filter(k => !hidden.includes(k));
      const half = Math.ceil(shownPcs.length / 2);
      const sideL = shownPcs.slice(0, half);
      const sideR = shownPcs.slice(half);
      stackStatus(rects, sideL, [], 20, 780, 300, 16);
      stackStatus(rects, sideR, [], 1600, 780, 300, 16);
      statusKeys.filter(k => hidden.includes(k)).forEach(k => { rects[k] = { x: 20, y: 700, w: 300, h: 60 }; });
    }
    placePortraits(project, preset, rects, hidden, statusKeys);
    placeFaces(project, rects, hidden, statusKeys, tabKeys);
    placeSecrets(project, rects, hidden, statusKeys, tabKeys);
    rects.overlay = { x: 0, y: 0, w: 1920, h: 1080 };
    Object.keys(rects).forEach(k => { rects[k] = clampRect(rects[k]); });
    return rects;
  }

  // 下の帯のチャット：左にメイン、右に雑談（なければ2つ目のタブ）。
  // 雑談があるときの情報タブはメインと同じ左の枠に、メインの下に、秘匿タブは雑談と同じ右の枠に横に並べる
  // extra があれば、秘匿タブはそこに縦に並べる
  function bandTabs(project, rects, tabKeys, hidden, left, right) {
    const tabs = chatTabs(project);
    const keyOf = id => { const i = tabs.findIndex(t => t.id === id); return i < 0 ? null : tabKeys[i]; };
    const main = keyOf('main');
    const talk = keyOf('talk');
    const leftKeys = [main];
    const rightKeys = [];
    tabKeys.forEach((k, i) => {
      if (k === main) return;
      if (talk) {
        if (tabs[i].id === 'info') leftKeys.push(k);
        else rightKeys.push(k);
      } else rightKeys.push(k);
    });
    // 右の枠の先頭は雑談
    if (talk) { rightKeys.splice(rightKeys.indexOf(talk), 1); rightKeys.unshift(talk); }
    splitInto(rects, leftKeys.filter(Boolean), hidden, left, 8, true);
    // 秘匿タブは placeSecrets がPCのステータスの上に置く
    const inRight = rightKeys.filter(k => tabs[tabKeys.indexOf(k)].id !== 'secret');
    if (inRight.length) splitInto(rects, inRight, hidden, right, 8, true);
  }

  // 秘匿タブは、そのPCのステータスの真上に置く（n番目の秘匿タブ＝映すPCのn人目）。
  // 同じ列で詰めて並んだステータス（4人〜の左右など）は、その固まりの上にまとめて縦に並べる。
  // 上の端は、ステータスの上にある盤面・盤面メッセージ・ほかのチャットの下まで
  function placeSecrets(project, rects, hidden, statusKeys, tabKeys) {
    const tabs = chatTabs(project);
    const secretKeys = tabKeys.filter((k, i) => tabs[i].id === 'secret');
    if (!secretKeys.length) return;
    const shownPcs = statusKeys.filter(k => !hidden.includes(k) && rects[k]);
    const blockers = ['board', 'boardMessage'].concat(tabKeys.filter((k, i) => tabs[i].id !== 'secret'))
      .filter(k => rects[k] && !hidden.includes(k)).map(k => rects[k]);
    const pairs = secretKeys.map((k, j) => ({ key: k, status: shownPcs[Math.min(j, shownPcs.length - 1)] }));
    if (!shownPcs.length) { splitInto(rects, secretKeys, hidden, { x: 1600, y: 40, w: 300, h: 580 }, 8, true); return; }
    // 列ごと（左端のx）に、上から順にステータスを並べ、間が狭いものを1つの固まりにする
    const plans = [];
    const columns = {};
    shownPcs.forEach(k => { const x = rects[k].x; (columns[x] = columns[x] || []).push(k); });
    Object.values(columns).forEach(col => {
      col.sort((a, b) => rects[a].y - rects[b].y);
      const groups = [];
      col.forEach(k => {
        const last = groups[groups.length - 1];
        const prev = last && rects[last[last.length - 1]];
        if (prev && rects[k].y - (prev.y + prev.h) < 100) last.push(k);
        else groups.push([k]);
      });
      let floor = 0;
      groups.forEach(group => {
        const top = rects[group[0]];
        const xs = group.map(k => rects[k]);
        const x = Math.min(...xs.map(r => r.x));
        const w = Math.max(...xs.map(r => r.x + r.w)) - x;
        let ceil = floor;
        blockers.forEach(b => { if (b.x < x + w && x < b.x + b.w && b.y + b.h <= top.y) ceil = Math.max(ceil, b.y + b.h); });
        const mine = pairs.filter(p => group.includes(p.status)).map(p => p.key);
        const visible = mine.filter(k => !hidden.includes(k));
        const bottom = top.y - 8;
        const room = Math.max(SNAP * 2, bottom - ceil - 8);
        if (mine.length) plans.push({ mine, x, w, bottom, h: Math.min(room, Math.max(visible.length, 1) * 300) });
        const lastRect = rects[group[group.length - 1]];
        floor = lastRect.y + lastRect.h;
      });
    });
    // 横に並んだステータス（2人 中央など）の上は、低いほうに高さをそろえる
    plans.forEach(plan => {
      const h = Math.min(...plans.filter(o => o.bottom === plan.bottom).map(o => o.h));
      splitInto(rects, plan.mine, hidden, { x: plan.x, y: plan.bottom - h, w: plan.w, h }, 8, true);
    });
  }

  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  // 顔アイコンは、ステータスの左に下端をそろえて置く。はみ出す・盤面やチャットに重なるときは、ステータスを右に詰めて場所を作る
  function placeFaces(project, rects, hidden, statusKeys, tabKeys) {
    const on = project.scene.on;
    const shape = project.discord.shape;
    const blockers = [];
    if (on.board && !hidden.includes('board')) blockers.push(rects.board);
    if (on.boardMessage && !hidden.includes('boardMessage')) blockers.push(rects.boardMessage);
    if (on.message) tabKeys.forEach(k => { if (!hidden.includes(k) && rects[k]) blockers.push(rects[k]); });
    statusKeys.forEach((key, i) => {
      const st = rects[key];
      if (!st) return;
      const size = Math.min(128, st.h + 12);
      const w = shape === 'rect' ? Math.round(size * 0.75) : size;
      const face = { x: st.x - w - 8, y: st.y + st.h - size, w, h: size };
      if (on.face && !hidden.includes(`face:${i}`) && !hidden.includes(key) && (face.x < 0 || blockers.some(b => overlaps(face, b)))) {
        face.x = st.x;
        rects[key] = { x: st.x + w + 8, y: st.y, w: Math.max(SNAP * 2, st.w - w - 8), h: st.h };
      }
      rects[`face:${i}`] = face;
    });
  }

  // 立ち絵の場所。ひな形ごとに空けてある所へ、映すPCの分だけ並べる
  function placePortraits(project, preset, rects, hidden, statusKeys) {
    const keys = project.participants.map((p, i) => `portrait:${i}`);
    const shown = keys.filter(k => !hidden.includes(k));
    // 前半のPCを左、後半を右に（ステータスと同じ分け方）
    const sides = (left, right) => {
      const half = Math.ceil(shown.length / 2);
      splitInto(rects, shown.slice(0, half), [], left, 10, true);
      splitInto(rects, shown.slice(half), [], right, 10, true);
    };
    if (preset === 'typeC') {
      // 3人 左上：右の列の、各PCの段（ステータスの上）
      keys.forEach((k, i) => {
        const st = rects[statusKeys[i]];
        const slot = Math.floor(1040 / Math.max(statusKeys.filter(sk => !hidden.includes(sk)).length, 1));
        rects[k] = st ? { x: 1440, y: Math.max(0, st.y + st.h - slot + 16), w: 470, h: slot - 16 } : { x: 1440, y: 20, w: 470, h: 320 };
      });
    } else if (preset === 'typeE') {
      // 4人 左上：各PCの列の、ステータスの上（秘匿チャットと重なる場所）
      keys.forEach((k, i) => {
        const st = rects[statusKeys[i]];
        rects[k] = st ? { x: st.x, y: Math.max(0, st.y - 380), w: st.w, h: 372 } : { x: 1340, y: 20, w: 270, h: 372 };
      });
    } else if (preset === 'typeD') {
      sides({ x: 0, y: 40, w: 360, h: 1040 }, { x: 1560, y: 40, w: 360, h: 1040 });
    } else if (preset === 'typeA') {
      sides({ x: 0, y: 40, w: 330, h: 720 }, { x: 1590, y: 40, w: 330, h: 720 });
    } else if (preset === 'typeB') {
      splitInto(rects, shown, [], { x: 1290, y: 40, w: 610, h: 720 }, 10);
    } else {
      splitInto(rects, shown, [], { x: 1200, y: 300, w: 700, h: 780 }, 10);
    }
    keys.filter(k => !rects[k]).forEach(k => { rects[k] = { x: 1440, y: 40, w: 440, h: 700 }; });
  }

  // ひな形に合わせて、映すPCの数をそろえる。消すのはプレビューの「削除」と同じ扱いなので、あとで戻せる
  // 何も入力していないPC（名前・キャラクター・Discordがどれも空）か
  function isBlankPc(p) {
    const d = p.discord || {};
    const pr = d.portrait || {};
    return !p.name && !p.characterId && !d.userId && !d.face && !pr.talk && !pr.idle && !pr.url;
  }

  // ひな形の人数に「2. ルームとPC」をそろえる。足りなければ空欄を足し、多ければ後ろの空欄から消す。
  // 入力ずみのPCは消さず、その枠（ステータス・顔・立ち絵）を消したものにする
  function applyPresetPcs(project, preset) {
    const n = PRESET_PCS[preset];
    if (!n) return;
    while (project.participants.length < n && project.participants.length < MAX_PCS) project.participants.push(defaultParticipant(project.participants.length));
    while (project.participants.length > n && isBlankPc(project.participants[project.participants.length - 1])) removePc(project, project.participants.length - 1);
    const perPc = ['status', 'face', 'portrait'];
    const hidden = (project.scene.hidden || []).filter(key => {
      const m = key.match(/^(status|face|portrait):(\d)$/);
      return !m || !perPc.includes(m[1]);
    });
    project.participants.forEach((p, i) => { if (i >= n) perPc.forEach(kind => hidden.push(`${kind}:${i}`)); });
    project.scene.hidden = hidden;
  }

  // PCを1人消す。そのPCの枠（ステータス・顔・立ち絵）を消し、後ろのPCの枠の番号を1つ詰める。
  // 秘匿タブの数も変わるので、チャット欄の配置・削除・ロックは作り直す
  function removePc(project, index) {
    project.participants.splice(index, 1);
    project.participants.forEach((q, i) => { q.slot = `PC${i + 1}`; });
    const scene = project.scene;
    const remap = key => {
      if (key.startsWith('message:')) return null;
      const m = key.match(/^(status|face|portrait):(\d)$/);
      if (!m) return key;
      const i = Number(m[2]);
      return i === index ? null : i > index ? `${m[1]}:${i - 1}` : key;
    };
    ['hidden', 'locked', 'order'].forEach(name => { scene[name] = (scene[name] || []).map(remap).filter(Boolean); });
    const rects = {};
    Object.keys(scene.rects).forEach(key => { const k = remap(key); if (k) rects[k] = scene.rects[key]; });
    scene.rects = rects;
    project.sources.forEach(src => { if (src.slot > index) src.slot--; else if (src.slot === index && src.role === 'status') src.slot = Math.max(0, index - 1); });
  }

  function sceneRect(project, key) {
    return project.scene.rects[key] || presetRects(project, project.scene.preset)[key];
  }

  function sceneInputName(project, item) {
    const kind = SCENE_KINDS[item.kind];
    if (kind.perPc) return `${SOURCE_PREFIX}${kind.input} PC${item.slot + 1}`;
    if (kind.perTab) return `${SOURCE_PREFIX}${kind.input} ${item.tab.input}${item.tab.label ? ` (${item.tab.label})` : ''}`;
    return `${SOURCE_PREFIX}${kind.input}`;
  }

  // 音を出すソースの候補（オンのココフォリアのソースだけ）。どれもなければ 'none'
  // v0.33 から、ココフォリアのソースはどれもミュートで固定（音はOBSやDiscordで別に流す）
  function sceneAudioKey() {
    return 'none';
  }

  // シーンに置くブラウザソース1件の中身。cssLib は ccfolia-css.js（OTS_CCFOLIA_CSS）
  function sceneSourceSpec(project, item, cssLib, overlayBase) {
    const kind = SCENE_KINDS[item.kind];
    const spec = { key: item.key, kind: item.kind, slot: item.slot, inputName: sceneInputName(project, item), rect: sceneRect(project, item.key) };
    if (kind.discord) return Object.assign(spec, discordSourceSpec(project, item, spec.rect));
    if (!kind.ccfolia) {
      return Object.assign(spec, { url: checkUrl(overlayUrl(project, overlayBase), 'overlay', overlayBase), css: OBS_DEFAULT_CSS, width: CANVAS.w, height: CANVAS.h, crop: null, audio: false });
    }
    if (!project.ccfolia.roomId) throw codeError('need_room');
    const lib = cssLib.kinds[item.kind];
    const url = checkUrl(`https://ccfolia.com/rooms/${encodeURIComponent(project.ccfolia.roomId)}`, kind.role, overlayBase);
    const page = lib.page === 'rect' ? { w: Math.max(320, spec.rect.w), h: Math.max(120, spec.rect.h) } : lib.page;
    return Object.assign(spec, {
      url,
      css: cssLib.cssFor(item.kind, item.slot + 1, {
        boardMessage: Boolean(project.scene.on.boardMessage),
        chat: item.tab ? { style: isFadeTab(project, item.tab) ? 'fade' : 'fixed', fadeSec: project.scene.chat.fadeSec } : null
      }),
      width: page.w,
      height: page.h,
      crop: lib.crop || null,
      audio: sceneAudioKey(project) === item.key
    });
  }

  function isFadeTab(project, tab) {
    return project.scene.chat.fade.includes(tab.input);
  }

  // 顔アイコン・立ち絵のソース。StreamKit（DiscordのCSSは discord-css.js の OTS_DISCORD_CSS）か、貼ったURLそのまま
  function discordSourceSpec(project, item, rect) {
    const p = project.participants[item.slot];
    const d = p.discord;
    // 顔アイコンは小さいので、2倍の大きさで描いて縮める（ぼやけないように）
    const k = item.kind === 'face' ? 2 : 1;
    const size = { width: Math.min(2048, Math.max(64, rect.w * k)), height: Math.min(2048, Math.max(64, rect.h * k)), crop: null, audio: false };
    if (item.kind === 'portrait' && d.portrait.mode === 'url') {
      if (!d.portrait.url) throw codeError('need_portrait_url');
      return Object.assign(size, { url: checkUrl(d.portrait.url, 'portrait'), css: OBS_DEFAULT_CSS });
    }
    if (!d.userId) throw codeError('need_user');
    const lib = global.OTS_DISCORD_CSS;
    const url = checkUrl(voiceWidgetUrl(project), 'discord');
    const css = item.kind === 'face'
      ? lib.faceCss({ userId: d.userId, image: d.face, shape: project.discord.shape, color: p.color })
      : lib.portraitCss({ userId: d.userId, talk: d.portrait.talk, idle: d.portrait.idle || d.portrait.talk });
    return Object.assign(size, { url, css });
  }

  // OBSのシーンアイテムの位置・大きさ（基本キャンバスの大きさに合わせて縮める）
  function sceneTransform(spec, base) {
    const sx = (base && base.w ? base.w : CANVAS.w) / CANVAS.w;
    const sy = (base && base.h ? base.h : CANVAS.h) / CANVAS.h;
    const r = spec.rect;
    const tf = {
      positionX: r.x * sx,
      positionY: r.y * sy,
      alignment: 5,
      boundsType: 'OBS_BOUNDS_SCALE_INNER',
      boundsAlignment: 0,
      boundsWidth: Math.max(1, r.w * sx),
      boundsHeight: Math.max(1, r.h * sy),
      cropLeft: 0,
      cropTop: 0,
      cropRight: spec.crop ? Math.max(0, spec.width - spec.crop.w) : 0,
      cropBottom: spec.crop ? Math.max(0, spec.height - spec.crop.h) : 0
    };
    return tf;
  }

  /* ---------- オーバーレイのURL ---------- */

  function overlayParams(project, options = {}) {
    const o = project.overlay;
    const params = new URLSearchParams();
    params.set('layout', o.layout);
    params.set('theme', o.theme);
    if (o.accent) params.set('accent', o.accent);
    if (o.title) params.set('title', o.title);
    if (o.subtitle) params.set('sub', o.subtitle);
    if (o.scene) params.set('scene', o.scene);
    if (o.message) params.set('msg', o.message);
    if (o.resume) params.set('resume', o.resume);
    if (!o.plates) params.set('plates', '0');
    if (o.layout === 'scene') {
      sceneItems(project).filter(item => ['board', 'message', 'status'].includes(item.kind)).forEach(item => {
        const r = sceneRect(project, item.key);
        params.append('rg', `${item.kind}.${item.slot}:${r.x},${r.y},${r.w},${r.h}`);
      });
    }
    project.participants.forEach(p => {
      params.append('pc', `${(p.name || p.slot).replace(/~/g, '-')}~${p.color}`);
    });
    if (options.lang) params.set('lang', options.lang);
    if (options.guide) params.set('guide', '1');
    return params;
  }

  function overlayUrl(project, base, options) {
    return `${base || PUBLIC_OVERLAY_URL}?${overlayParams(project, options).toString()}`;
  }

  function parseOverlayParams(search) {
    const params = new URLSearchParams(search);
    const layout = LAYOUT_IDS.includes(params.get('layout')) ? params.get('layout') : 'standard';
    const regions = params.getAll('rg').slice(0, 20).map(value => {
      const m = String(value).match(/^(board|message|status)\.(\d):(\d+),(\d+),(\d+),(\d+)$/);
      if (!m) return null;
      const r = clampRect({ x: +m[3], y: +m[4], w: +m[5], h: +m[6] });
      return { kind: m[1], slot: +m[2], ...r };
    }).filter(Boolean);
    const theme = THEME_IDS.includes(params.get('theme')) ? params.get('theme') : 'noir';
    const pcs = params.getAll('pc').slice(0, MAX_PCS).map((value, i) => {
      const [name, color] = String(value).split('~');
      return { name: str(name, 60), color: isHex(color) ? color : PC_COLORS[i % PC_COLORS.length] };
    });
    return {
      layout,
      regions,
      theme,
      accent: isHex(params.get('accent')) ? params.get('accent') : '',
      title: str(params.get('title'), 80),
      subtitle: str(params.get('sub'), 120),
      scene: str(params.get('scene'), 60),
      message: str(params.get('msg'), 120),
      resume: /^\d{1,2}:\d{2}$/.test(params.get('resume') || '') ? params.get('resume') : '',
      plates: params.get('plates') !== '0',
      pcs,
      lang: ['ja', 'en', 'ko'].includes(params.get('lang')) ? params.get('lang') : '',
      guide: params.get('guide') === '1'
    };
  }

  /* ---------- URLの組み立てと検証 ---------- */

  // 許可するURL: CCFOLIAのルーム、Discord StreamKit、このツールのオーバーレイ
  function checkUrl(url, role, overlayBase) {
    let parsed;
    try { parsed = new URL(url); } catch (error) { throw codeError('url_invalid'); }
    if (parsed.username || parsed.password) throw codeError('url_invalid');
    if (role === 'overlay') {
      const base = new URL(overlayBase || PUBLIC_OVERLAY_URL);
      if (parsed.origin !== base.origin || parsed.pathname !== base.pathname) throw codeError('url_overlay');
      return url;
    }
    if (role === 'portrait') {
      if (parsed.protocol !== 'https:') throw codeError('url_portrait');
      return url;
    }
    if (role === 'discord') {
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'streamkit.discord.com' || !parsed.pathname.startsWith('/overlay/')) throw codeError('url_discord');
      return url;
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'ccfolia.com' || !parsed.pathname.startsWith('/rooms/')) throw codeError('url_ccfolia');
    return url;
  }

  function participantFor(project, source) {
    return project.participants[source.slot] || null;
  }

  // ソース1件の URL を作る。足りない設定があれば codeError を投げる
  function renderUrl(project, source, overlayBase) {
    const role = ROLES[source.role] || ROLES.custom;
    if (role.overlay) return checkUrl(overlayUrl(project, overlayBase), 'overlay', overlayBase);
    const template = role.userUrl ? String(source.url || '').trim() : role.url;
    if (!template) throw codeError(source.role === 'discord' ? 'need_discord_url' : 'need_url');
    let url = template;
    if (url.includes('{roomId}')) {
      if (!project.ccfolia.roomId) throw codeError('need_room');
      url = url.split('{roomId}').join(encodeURIComponent(project.ccfolia.roomId));
    }
    if (url.includes('{characterId}')) {
      const p = participantFor(project, source);
      if (!p) throw codeError('need_pc', { slot: `PC${source.slot + 1}` });
      if (!p.characterId) throw codeError('need_character', { slot: p.slot });
      url = url.split('{characterId}').join(encodeURIComponent(p.characterId));
    }
    if (/\{[^{}]*\}/.test(url)) throw codeError('url_placeholder');
    return checkUrl(url, source.role, overlayBase);
  }

  // OBSへ送る設定（変更する項目だけ）
  function nextSettings(project, source, overlayBase) {
    const next = { url: renderUrl(project, source, overlayBase) };
    if (source.cssMode === 'set') next.css = source.css;
    const w = toSize(source.width);
    const h = toSize(source.height);
    if (w) next.width = w;
    if (h) next.height = h;
    return next;
  }

  // ソース一覧の検証（名前の空・重複）
  function sourceProblems(project) {
    const problems = [];
    const seen = new Set();
    project.sources.forEach((source, index) => {
      const name = source.inputName.trim();
      if (!name) problems.push({ index, code: 'need_name' });
      else if (seen.has(name)) problems.push({ index, code: 'dup_name', params: { name } });
      seen.add(name);
    });
    return problems;
  }

  // ルームIDなどを伏せて表示する
  function maskUrl(url, project) {
    let out = String(url || '');
    const secrets = [project.ccfolia.roomId, project.discord.guildId, project.discord.channelId].concat(project.participants.map(p => p.characterId)).filter(Boolean);
    secrets.forEach(secret => {
      const encoded = encodeURIComponent(secret);
      out = out.split(encoded).join('•'.repeat(Math.min(8, Math.max(4, secret.length))));
    });
    return out;
  }

  /* ---------- 書き出し ---------- */

  // includeSecrets: false のときは、ルームID・キャラクターID・DiscordのURLを空にする（共有・テンプレート用）
  function exportProject(project, includeSecrets) {
    const out = clone(project);
    out.app = 'obs-trpg-supporter';
    out.schemaVersion = SCHEMA_VERSION;
    out.exportedAt = new Date().toISOString();
    if (!includeSecrets) {
      out.ccfolia.roomId = '';
      out.participants.forEach(p => { p.characterId = ''; if (p.discord) { p.discord.userId = ''; p.discord.portrait.url = ''; } });
      if (out.discord) { out.discord.guildId = ''; out.discord.channelId = ''; }
      out.sources.forEach(s => {
        if (s.role === 'discord') s.url = '';
        if (s.role === 'custom') {
          s.url = String(s.url || '')
            .replace(/(ccfolia\.com\/rooms\/)[A-Za-z0-9_-]+/, '$1{roomId}')
            .replace(/(\/characters\/)[A-Za-z0-9_-]+/g, '$1{characterId}');
        }
      });
    }
    return out;
  }

  // update-sources.mjs 用。ルームIDは入れる（自分のPCだけで使うファイル）
  function exportCliConfig(project) {
    return {
      websocket: { address: project.websocket.address || DEFAULT_ADDRESS, passwordEnv: 'OBS_WEBSOCKET_PASSWORD' },
      ccfolia: { roomId: project.ccfolia.roomId || 'YOUR_ROOM_ID' },
      sources: project.sources.map(source => {
        const role = ROLES[source.role] || ROLES.custom;
        const item = { inputName: source.inputName };
        if (role.overlay) item.urlTemplate = overlayUrl(project, PUBLIC_OVERLAY_URL);
        else item.urlTemplate = role.userUrl ? source.url : role.url;
        if (item.urlTemplate && item.urlTemplate.includes('{characterId}')) {
          const p = participantFor(project, source);
          item.characterId = (p && p.characterId) || 'YOUR_CHARACTER_ID';
        }
        if (source.cssMode === 'set') item.css = source.css;
        if (toSize(source.width)) item.width = toSize(source.width);
        if (toSize(source.height)) item.height = toSize(source.height);
        return item;
      })
    };
  }

  global.OTS = {
    SCHEMA_VERSION,
    CANVAS,
    SOURCE_PREFIX,
    DEFAULT_ADDRESS,
    PUBLIC_OVERLAY_URL,
    OBS_DEFAULT_CSS,
    MAX_PCS,
    PC_COLORS,
    ROLES,
    ROLE_IDS,
    LAYOUTS,
    LAYOUT_IDS,
    THEMES,
    THEME_IDS,
    clone,
    toSize,
    parseRoomId,
    parseCharacterId,
    defaultParticipant,
    defaultSources,
    defaultProject,
    normalizeProject,
    importConfig,
    overlayUrl,
    parseOverlayParams,
    renderUrl,
    nextSettings,
    sourceProblems,
    maskUrl,
    exportProject,
    exportCliConfig,
    SCENE_KINDS,
    SCENE_KIND_IDS,
    SCENE_PRESETS,
    PRESET_PCS,
    applyPresetPcs,
    removePc,
    isBlankPc,
    SNAP,
    CHAT_MODES,
    MAX_SECRET_TABS,
    chatTabs,
    defaultScene,
    clampRect,
    sceneItems,
    allSceneItems,
    moveInOrder,
    presetRects,
    resolvePreset,
    sceneRect,
    sceneInputName,
    sceneAudioKey,
    sceneSourceSpec,
    sceneTransform,
    FACE_SHAPES,
    PORTRAIT_MODES,
    CHAT_STYLES,
    isFadeTab,
    MAX_IMAGE_CHARS,
    parseVoiceUrl,
    parseUserId,
    parsePortraitUrl,
    voiceWidgetUrl
  };
})(typeof window !== 'undefined' ? window : globalThis);
