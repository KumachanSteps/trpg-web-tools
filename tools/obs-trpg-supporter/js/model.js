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
  // シーンコレクションを書き出すときのキャンバス（OBSの「基本（キャンバス）解像度」に合わせる。すべて16:9）
  const CANVAS_SIZES = { '1920x1080': { w: 1920, h: 1080 }, '1280x720': { w: 1280, h: 720 }, '2560x1440': { w: 2560, h: 1440 }, '3840x2160': { w: 3840, h: 2160 } };
  const AUDIO_DEVICE_SETS = ['windows', 'mac', 'linux', 'none'];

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
  const LAYOUT_IDS = Object.keys(LAYOUTS);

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
    return { slot: `PC${index + 1}`, name: '', characterId: '', color: PC_COLORS[index % PC_COLORS.length] };
  }

  function defaultSources() {
    return [
      { inputName: `${SOURCE_PREFIX}CCFOLIA Board`, role: 'board', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' },
      { inputName: `${SOURCE_PREFIX}Status PC1`, role: 'status', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' },
      { inputName: `${SOURCE_PREFIX}Message Box`, role: 'message', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' },
      { inputName: `${SOURCE_PREFIX}Overlay`, role: 'overlay', slot: 0, url: '', cssMode: 'keep', css: '', width: 1920, height: 1080, layout: '' }
    ];
  }

  function defaultCollection() {
    // audio: CCFOLIAの音を出すソースの名前。'*' は最初の盤面（なければ最初のCCFOLIAのソース）、'' はどれも出さない
    return { name: 'TRPG', scenes: LAYOUT_IDS.slice(), canvas: '1920x1080', audio: '*', devices: 'windows' };
  }

  function defaultProject() {
    return {
      app: 'obs-trpg-supporter',
      schemaVersion: SCHEMA_VERSION,
      websocket: { address: DEFAULT_ADDRESS },
      ccfolia: { roomId: '' },
      participants: [defaultParticipant(0), defaultParticipant(1), defaultParticipant(2)],
      overlay: { layout: 'standard', theme: 'noir', accent: '', title: '', subtitle: '', scene: '', message: '', resume: '', plates: true },
      sources: defaultSources(),
      collection: defaultCollection()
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
      height: toSize(raw && raw.height) || '',
      // オーバーレイだけ: '' は「3. オーバーレイ」のレイアウトに合わせる
      layout: LAYOUT_IDS.includes(raw && raw.layout) ? raw.layout : ''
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
        color: isHex(p && (p.color || p.themeColor)) ? (p.color || p.themeColor) : PC_COLORS[i % PC_COLORS.length]
      }));
    }
    if (raw.overlay && typeof raw.overlay === 'object') {
      const o = raw.overlay;
      out.overlay = {
        layout: LAYOUT_IDS.includes(o.layout) ? o.layout : 'standard',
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
    if (raw.collection && typeof raw.collection === 'object') {
      const c = raw.collection;
      const scenes = Array.isArray(c.scenes) ? LAYOUT_IDS.filter(id => c.scenes.includes(id)) : LAYOUT_IDS.slice();
      out.collection = {
        name: str(c.name, 80).trim() || 'TRPG',
        scenes,
        canvas: CANVAS_SIZES[c.canvas] ? c.canvas : '1920x1080',
        audio: typeof c.audio === 'string' ? str(c.audio, 256) : '*',
        devices: AUDIO_DEVICE_SETS.includes(c.devices) ? c.devices : 'windows'
      };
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
    const theme = THEME_IDS.includes(params.get('theme')) ? params.get('theme') : 'noir';
    const pcs = params.getAll('pc').slice(0, MAX_PCS).map((value, i) => {
      const [name, color] = String(value).split('~');
      return { name: str(name, 60), color: isHex(color) ? color : PC_COLORS[i % PC_COLORS.length] };
    });
    return {
      layout,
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
    if (role === 'discord') {
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'streamkit.discord.com' || !parsed.pathname.startsWith('/overlay/')) throw codeError('url_discord');
      return url;
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'ccfolia.com' || !parsed.pathname.startsWith('/rooms/')) throw codeError('url_ccfolia');
    return url;
  }

  // オーバーレイのソースが自分のレイアウトを持っているときは、それでURLを作る
  function overlayProjectFor(project, source) {
    if (!source.layout || source.layout === project.overlay.layout) return project;
    return Object.assign({}, project, { overlay: Object.assign({}, project.overlay, { layout: source.layout }) });
  }

  function participantFor(project, source) {
    return project.participants[source.slot] || null;
  }

  // ソース1件の URL を作る。足りない設定があれば codeError を投げる
  function renderUrl(project, source, overlayBase) {
    const role = ROLES[source.role] || ROLES.custom;
    if (role.overlay) return checkUrl(overlayUrl(overlayProjectFor(project, source), overlayBase), 'overlay', overlayBase);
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
    const secrets = [project.ccfolia.roomId].concat(project.participants.map(p => p.characterId)).filter(Boolean);
    secrets.forEach(secret => {
      const encoded = encodeURIComponent(secret);
      out = out.split(encoded).join('•'.repeat(Math.min(8, Math.max(4, secret.length))));
    });
    return out;
  }


  /* ---------- OBSのシーンコレクション ---------- */
  // OBSの「シーンコレクション → インポート」で読める形（OBS Studio の .json）。
  // 形は obs-studio の frontend/importers/studio.cpp（必要なのは name / current_scene / sources）と
  // libobs の obs_load_source・scene_load_item に合わせる。"version" と "resolution" は入れない
  // （入れないと座標は絶対値（ピクセル）として読まれ、利用者のキャンバス解像度も変えない）。

  const OBS_VERSION_28 = (28 << 24) >>> 0; // MAKE_SEMANTIC_VERSION(28, 0, 0)。古い版向けの移行処理を通さないため
  const BOUNDS_SCALE_INNER = 2; // OBS_BOUNDS_SCALE_INNER: 枠に収まるように縦横比を保って拡大縮小
  const ALIGN_TOP_LEFT = 5; // OBS_ALIGN_LEFT | OBS_ALIGN_TOP
  const CCFOLIA_ROLES = ['board', 'background', 'message', 'status', 'custom'];
  const AUDIO_DEVICE_IDS = {
    windows: { desktop: 'wasapi_output_capture', mic: 'wasapi_input_capture' },
    mac: { desktop: null, mic: 'coreaudio_input_capture' }, // macOSのデスクトップ音声はOBSの設定で別に選ぶ
    linux: { desktop: 'pulse_output_capture', mic: 'pulse_input_capture' }
  };

  function makeUuid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
    hex[12] = '4';
    hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
    const h = hex.join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  // レイアウトの場所に置くソースの役割（場所に合うソースがなければ何も置かない）
  function regionTarget(region) {
    if (region.kind === 'board') return { role: 'board' };
    if (region.kind === 'status') return { role: 'status', slot: region.slot };
    if (region.kind === 'message' || region.kind === 'log') return { role: 'message' };
    if (region.kind === 'voice') return { role: 'discord' };
    return null;
  }

  // 重ね順（小さいほど下）。オーバーレイの枠はCCFOLIAの上、休憩画面の上にDiscordを出す
  const STACK = { background: 0, board: 1, status: 2, message: 3, custom: 4, overlay: 5, discord: 6 };

  function uniqueName(name, used) {
    let out = name;
    for (let n = 2; used.has(out); n++) out = `${name} ${n}`;
    used.add(out);
    return out;
  }

  // シーンごとのオーバーレイを決める。足りない分は、今あるオーバーレイのソースをもとに足す
  function overlaysForScenes(project, scenes, sceneLabel) {
    const sources = project.sources;
    const used = new Set(sources.map(s => s.inputName.trim()));
    const template = sources.find(s => s.role === 'overlay');
    const map = {};
    const added = [];
    if (!template) return { map, added };
    scenes.forEach(layout => {
      let found = sources.find(s => s.role === 'overlay' && s.layout === layout);
      if (!found) found = sources.find(s => s.role === 'overlay' && !s.layout && project.overlay.layout === layout);
      if (!found) {
        found = Object.assign(clone(template), { inputName: uniqueName(`${template.inputName.trim()} ${sceneLabel(layout)}`, used), layout });
        added.push(found);
      }
      map[layout] = found;
    });
    return { map, added };
  }

  // CCFOLIAの音を出すソース（なければ null）
  function audioSourceFor(project) {
    const audio = (project.collection || defaultCollection()).audio;
    const ccfolia = project.sources.filter(s => CCFOLIA_ROLES.includes(s.role));
    if (audio === '*') return ccfolia.find(s => s.role === 'board') || ccfolia[0] || null;
    return ccfolia.find(s => s.inputName.trim() === audio.trim() && audio.trim()) || null;
  }

  // options: { sceneLabel(layoutId) → シーン名に使う文字, deviceNames: { desktop, mic }, overlayBase }
  // 返り値: { problems } または { collection, addedSources, fileName }
  function buildSceneCollection(project, options = {}) {
    const settings = project.collection || defaultCollection();
    const sceneLabel = options.sceneLabel || (id => id);
    const canvas = CANVAS_SIZES[settings.canvas] || CANVAS;
    const k = canvas.w / CANVAS.w;
    const scenes = LAYOUT_IDS.filter(id => settings.scenes.includes(id));
    const problems = [];
    if (!scenes.length) problems.push({ code: 'need_scene' });

    const { map: overlayMap, added } = overlaysForScenes(project, scenes, sceneLabel);
    const all = project.sources.concat(added);
    sourceProblems(Object.assign({}, project, { sources: all })).forEach(p => problems.push(Object.assign({ name: all[p.index].inputName }, p)));
    const urls = all.map(source => {
      try { return renderUrl(project, source, options.overlayBase); } catch (error) {
        problems.push({ name: source.inputName, code: error.code || 'url_invalid', params: error.params });
        return null;
      }
    });
    if (problems.length) return { problems };

    // シーンごとに、どのソースをどこに置くか（同じソースを何シーンでも使う＝CCFOLIAを開くのは1回だけ）
    const placements = {};
    const baseSize = new Map();
    scenes.forEach(layout => {
      const items = [];
      const taken = new Set();
      const put = (source, rect) => {
        if (taken.has(source)) return;
        taken.add(source);
        items.push({ source, rect });
        // ブラウザソースの大きさは最初のシーンでの大きさ。ほかのシーンでは枠に合わせて拡大縮小する
        if (!baseSize.has(source)) baseSize.set(source, { w: rect.w, h: rect.h });
      };
      const full = { x: 0, y: 0, w: CANVAS.w, h: CANVAS.h };
      if (layout !== 'break') all.filter(s => s.role === 'background').slice(0, 1).forEach(s => put(s, full));
      LAYOUTS[layout].forEach(region => {
        const target = regionTarget(region);
        if (!target) return;
        const source = all.find(s => s.role === target.role && (target.slot == null || s.slot === target.slot) && !taken.has(s));
        if (source) put(source, region);
      });
      if (overlayMap[layout]) put(overlayMap[layout], full);
      items.sort((a, b) => STACK[a.source.role] - STACK[b.source.role]);
      placements[layout] = items;
    });
    // どのシーンにも置かれないソースは、最初のシーンに非表示で入れる（OBSのソース一覧から消えないように）
    const placed = new Set();
    scenes.forEach(layout => placements[layout].forEach(item => placed.add(item.source)));
    const leftovers = all.filter(s => !placed.has(s));

    const audioSource = audioSourceFor(project);
    const uuids = new Map(all.map(s => [s, makeUuid()]));
    const sourceObjects = all.map((source, index) => {
      const s = { url: urls[index] };
      if (source.cssMode === 'set') s.css = source.css;
      const size = baseSize.get(source);
      const w = toSize(source.width) || (source.role === 'overlay' ? CANVAS.w : size && size.w);
      const h = toSize(source.height) || (source.role === 'overlay' ? CANVAS.h : size && size.h);
      if (w) s.width = w;
      if (h) s.height = h;
      const ccfolia = CCFOLIA_ROLES.includes(source.role);
      // CCFOLIAの音はOBSの音声ミキサーに通し、選んだソース以外はミュート（BGMが重ならないように）
      if (ccfolia) s.reroute_audio = true;
      return {
        prev_ver: OBS_VERSION_28,
        name: source.inputName.trim(),
        uuid: uuids.get(source),
        id: 'browser_source',
        versioned_id: 'browser_source',
        settings: s,
        mixers: 63,
        sync: 0,
        flags: 0,
        volume: 1.0,
        balance: 0.5,
        enabled: true,
        muted: ccfolia && source !== audioSource,
        monitoring_type: 0,
        hotkeys: {},
        private_settings: {}
      };
    });

    const sceneNames = new Map();
    const usedNames = new Set(all.map(s => s.inputName.trim()));
    scenes.forEach(layout => sceneNames.set(layout, uniqueName(`${SOURCE_PREFIX}${sceneLabel(layout)}`, usedNames)));
    const scale = rect => ({ x: Math.round(rect.x * k), y: Math.round(rect.y * k), w: Math.round(rect.w * k), h: Math.round(rect.h * k) });
    const sceneItem = (source, rect, id, visible) => {
      const r = scale(rect);
      return {
        name: source.inputName.trim(),
        source_uuid: uuids.get(source),
        visible,
        locked: false,
        rot: 0.0,
        pos: { x: r.x, y: r.y },
        scale: { x: 1.0, y: 1.0 },
        align: ALIGN_TOP_LEFT,
        bounds_type: BOUNDS_SCALE_INNER,
        bounds_align: 0,
        bounds_crop: false,
        bounds: { x: r.w, y: r.h },
        crop_left: 0,
        crop_top: 0,
        crop_right: 0,
        crop_bottom: 0,
        id,
        group_item_backup: false,
        scale_filter: 'disable',
        blend_method: 'default',
        blend_type: 'normal',
        private_settings: {}
      };
    };
    const sceneObjects = scenes.map((layout, sceneIndex) => {
      const items = placements[layout].map((item, i) => sceneItem(item.source, item.rect, i + 1, true));
      if (sceneIndex === 0) {
        leftovers.forEach(source => items.unshift(sceneItem(source, { x: 0, y: 0, w: CANVAS.w, h: CANVAS.h }, 0, false)));
        items.forEach((item, i) => { item.id = i + 1; });
      }
      return {
        prev_ver: OBS_VERSION_28,
        name: sceneNames.get(layout),
        uuid: makeUuid(),
        id: 'scene',
        versioned_id: 'scene',
        settings: { id_counter: items.length, custom_size: false, items },
        mixers: 0,
        sync: 0,
        flags: 0,
        volume: 1.0,
        balance: 0.5,
        enabled: true,
        muted: false,
        hotkeys: {},
        private_settings: {}
      };
    });

    const first = sceneNames.get(scenes[0]);
    const collection = {
      name: settings.name || 'TRPG',
      current_scene: first,
      current_program_scene: first,
      scene_order: scenes.map(layout => ({ name: sceneNames.get(layout) })),
      sources: sourceObjects.concat(sceneObjects),
      groups: [],
      quick_transitions: [],
      transitions: [],
      saved_projectors: [],
      transition_duration: 300,
      preview_locked: false,
      scaling_enabled: false,
      modules: {}
    };
    // マイク・デスクトップ音声（新しいシーンコレクションには入らないので、ここで入れる）
    const devices = AUDIO_DEVICE_IDS[settings.devices];
    const names = options.deviceNames || { desktop: 'Desktop Audio', mic: 'Mic/Aux' };
    const device = (id, name) => ({ prev_ver: OBS_VERSION_28, name: uniqueName(name, usedNames), uuid: makeUuid(), id, versioned_id: id, settings: { device_id: 'default' }, mixers: 63, sync: 0, flags: 0, volume: 1.0, balance: 0.5, enabled: true, muted: false, monitoring_type: 0, hotkeys: {}, private_settings: {} });
    if (devices && devices.desktop) collection.DesktopAudioDevice1 = device(devices.desktop, names.desktop);
    if (devices && devices.mic) collection.AuxAudioDevice1 = device(devices.mic, names.mic);

    const fileName = `${collection.name.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'TRPG'}.json`;
    return { collection, addedSources: added, fileName };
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
      out.participants.forEach(p => { p.characterId = ''; });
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
        if (role.overlay) item.urlTemplate = overlayUrl(overlayProjectFor(project, source), PUBLIC_OVERLAY_URL);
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
    CANVAS_SIZES,
    AUDIO_DEVICE_SETS,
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
    defaultCollection,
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
    CCFOLIA_ROLES,
    audioSourceFor,
    buildSceneCollection
  };
})(typeof window !== 'undefined' ? window : globalThis);
