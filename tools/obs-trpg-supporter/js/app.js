/* OBS TRPGサポーター — 画面本体
 * 接続（obs-client.js）、ルームとPC、オーバーレイ、ブラウザソースの一覧、差分の確認 → 適用 → 元に戻す、設定ファイル。
 * OBSを変えるのは「適用する」「元に戻す」「ソースを再読み込み」だけ。差分の確認までは読み取りのみ。 */
(function () {
  'use strict';

  const M = window.OTS;
  const I18N = window.OTS_I18N;
  const { ObsClient, isLocalAddress } = window.OTS_OBS;
  const CSSLIB = window.OTS_CCFOLIA_CSS;

  const VERSION = 'v0.32';
  const STORAGE_KEY = 'obsTrpgSupporter.v1';
  const PREFS_KEY = 'obsTrpgSupporter.prefs';
  const LANG_KEY = 'obsTrpgSupporterLang';
  const THEME_KEY = 'obsTrpgSupporterTheme';
  const LANGS = ['ja', 'en', 'ko'];
  const PUBLIC_URL = 'https://kumachansteps.github.io/trpg-web-tools/tools/obs-trpg-supporter/';
  const BROWSER_KIND = 'browser_source';
  const CSS_LINKS = [
    ['yudukiak/ccfoliaCSS', 'https://github.com/yudukiak/ccfoliaCSS'],
    ['aoko2477/ccfolia-css', 'https://github.com/aoko2477/ccfolia-css'],
    ['Q-FIG/ccfolia_css', 'https://github.com/Q-FIG/ccfolia_css'],
    ['Message Box Maker', 'https://shiki365.github.io/message-box-maker/']
  ];

  const $ = id => document.getElementById(id);
  const els = {
    body: document.body,
    helpBtn: $('helpBtn'),
    helpDrawer: $('helpDrawer'),
    helpList: $('helpList'),
    helpNotes: $('helpNotes'),
    themeBtn: $('themeBtn'),
    xShareLink: $('xShareLink'),
    connState: $('connState'),
    wsAddress: $('wsAddress'),
    wsPassword: $('wsPassword'),
    connectBtn: $('connectBtn'),
    disconnectBtn: $('disconnectBtn'),
    maskSwitch: $('maskSwitch'),
    roomInput: $('roomInput'),
    roomReveal: $('roomReveal'),
    roomState: $('roomState'),
    pcList: $('pcList'),
    addPcBtn: $('addPcBtn'),
    tabRoom: $('tabRoom'),
    tabDiscord: $('tabDiscord'),
    panelRoom: $('panelRoom'),
    panelDiscord: $('panelDiscord'),
    voiceInput: $('voiceInput'),
    voiceState: $('voiceState'),
    faceShape: $('faceShape'),
    discordPcs: $('discordPcs'),
    imagePick: $('imagePick'),

    layoutSeg: $('layoutSeg'),
    layoutNote: $('layoutNote'),
    themeSelect: $('themeSelect'),
    accentInput: $('accentInput'),
    accentReset: $('accentReset'),
    ovTitle: $('ovTitle'),
    ovSub: $('ovSub'),
    ovScene: $('ovScene'),
    ovMsg: $('ovMsg'),
    ovResume: $('ovResume'),
    ovPlates: $('ovPlates'),
    ovPreview: $('ovPreview'),
    regionTable: $('regionTable'),
    ovUrl: $('ovUrl'),
    ovCopy: $('ovCopy'),
    ovOpen: $('ovOpen'),
    fetchState: $('fetchState'),
    fetchBtn: $('fetchBtn'),
    addSourceBtn: $('addSourceBtn'),
    resetSourcesBtn: $('resetSourcesBtn'),
    obsInputs: $('obsInputs'),
    sourceList: $('sourceList'),
    previewBtn: $('previewBtn'),
    applyBtn: $('applyBtn'),
    undoBtn: $('undoBtn'),
    backupBtn: $('backupBtn'),
    refreshBtn: $('refreshBtn'),
    planNote: $('planNote'),
    planTable: $('planTable'),
    exportFullBtn: $('exportFullBtn'),
    exportTplBtn: $('exportTplBtn'),
    exportCliBtn: $('exportCliBtn'),
    importBtn: $('importBtn'),
    importFile: $('importFile'),
    clearBtn: $('clearBtn'),
    checkList: $('checkList'),
    checkReset: $('checkReset'),
    toastHost: $('toastHost'),
    sceneKinds: $('sceneKinds'),
    stageTools: $('stageTools'),
    chatTabsBox: $('chatTabsBox'),
    chatMode: $('chatMode'),
    chatSecretField: $('chatSecretField'),
    chatSecret: $('chatSecret'),
    scenePreset: $('scenePreset'),
    sceneStage: $('sceneStage'),
    sceneReset: $('sceneReset'),
    sceneAudio: $('sceneAudio'),
    cssNote: $('cssNote'),
    sceneName: $('sceneName'),
    scenePlanBtn: $('scenePlanBtn'),
    sceneBuildBtn: $('sceneBuildBtn'),
    sceneNote: $('sceneNote'),
    scenePlanTable: $('scenePlanTable'),
    manualTable: $('manualTable')
  };

  const OVERLAY_BASE = new URL('overlay.html', location.href).href.split(/[?#]/)[0];

  const app = {
    sel: null,
    lang: 'ja',
    project: M.defaultProject(),
    prefs: { mask: true, checks: [] },
    rev: 0,
    revealRoom: false,
    conn: { state: 'idle', ver: '' },
    obsInputs: null, // Map<inputName, inputKind>。読み込むまでは null
    plan: null,
    scenePlan: null,
    backup: null,
    busy: false
  };
  const client = new ObsClient();
  const ui = { saveTimer: 0, previewTimer: 0, cards: [] };

  /* ================= 言語 ================= */

  const dict = () => I18N[app.lang] || I18N.ja;

  function t(path, vars) {
    const get = source => path.split('.').reduce((cur, key) => (cur && typeof cur === 'object' ? cur[key] : undefined), source);
    let value = get(dict());
    if (value === undefined) value = get(I18N.ja);
    if (value === undefined) return path;
    if (vars && typeof value === 'string') value = value.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return value;
  }

  function errorText(error) {
    const code = error && error.code;
    if (code === 'request_failed') return t('err.request_failed', { msg: error.message });
    if (code && t(`err.${code}`) !== `err.${code}`) return t(`err.${code}`, error.params || {});
    return String((error && error.message) || error);
  }

  function detectLang() {
    let saved = null;
    try { saved = localStorage.getItem(LANG_KEY) || localStorage.getItem('trpgPortalLanguage'); } catch (error) { saved = null; }
    if (LANGS.includes(saved)) return saved;
    const nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'ja').toLowerCase();
    if (nav.startsWith('ja')) return 'ja';
    if (nav.startsWith('ko')) return 'ko';
    return 'en';
  }

  function applyLanguage() {
    const d = dict();
    document.documentElement.lang = app.lang;
    document.title = d.meta.title;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', d.meta.description);
    document.querySelectorAll('[data-i18n]').forEach(node => { node.textContent = t(node.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(node => { node.innerHTML = t(node.dataset.i18nHtml); });
    document.querySelectorAll('[data-i18n-ph]').forEach(node => { node.placeholder = t(node.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-label]').forEach(node => {
      const label = t(node.dataset.i18nLabel);
      node.setAttribute('aria-label', label);
      node.title = label;
    });
    document.querySelectorAll('[data-lang-choice]').forEach(btn => {
      const on = btn.dataset.langChoice === app.lang;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    els.helpList.textContent = '';
    d.helpItems.forEach(text => els.helpList.appendChild(h('p', null, text)));
    els.helpNotes.textContent = '';
    d.helpNotes.forEach(text => els.helpNotes.appendChild(h('p', null, text)));
    els.xShareLink.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(d.shareText)}&url=${encodeURIComponent(PUBLIC_URL)}`;
    syncThemeButton();
    if (ui.header) ui.header.setLead(d.leadLines);
    renderAll();
    fitWorkspace();
  }

  /* ================= 画面の高さに合わせる（背景モーションメーカーと同じ）================= */

  // 横幅が広いときは、3列のパネルを画面の高さに合わせ、列ごとにスクロールする
  const desktopWorkspace = window.matchMedia('(min-width: 1181px)');
  function fitWorkspace() {
    const workspace = document.querySelector('.workspace');
    const shell = workspace.parentElement;
    const header = shell.querySelector('.workbench-header');
    const style = getComputedStyle(shell);
    const room = Math.floor(window.innerHeight - header.offsetHeight - parseFloat(style.paddingTop) - 2 * parseFloat(style.rowGap));
    const fits = desktopWorkspace.matches && room >= 520 && !shell.querySelector('.drawer:not([hidden])');
    workspace.toggleAttribute('data-viewport-fit', fits);
    if (fits) workspace.style.setProperty('--maker-workspace-height', `${room}px`);
    else workspace.style.removeProperty('--maker-workspace-height');
    fitStage();
  }

  // プレビュー（16:9）を、列の高さに収まる大きさにする。下の切り替えが画面からはみ出さないように
  function fitStage() {
    const stage = els.sceneStage;
    stage.style.removeProperty('--stage-w');
    const workspace = document.querySelector('.workspace');
    if (!workspace.hasAttribute('data-viewport-fit')) return;
    const column = stage.closest('.column');
    const card = stage.closest('.card');
    const free = Math.min(card.clientHeight - card.scrollHeight, column.clientHeight - card.offsetHeight);
    if (free >= 0) return;
    const full = stage.offsetWidth;
    const width = Math.max(320, Math.min(full, Math.floor((stage.offsetHeight + free - 2) * 16 / 9)));
    stage.style.setProperty('--stage-w', `${width}px`);
  }

  /* ================= 小物 ================= */

  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([key, value]) => {
        if (value == null || value === false) return;
        if (key === 'class') node.className = value;
        else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
        else if (key === 'value') node.value = value;
        else if (key === 'checked') node.checked = Boolean(value);
        else node.setAttribute(key, value === true ? '' : value);
      });
    }
    children.flat().forEach(child => {
      if (child == null || child === false) return;
      node.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
    });
    return node;
  }

  function toast(message, kind = 'info', duration = 3600) {
    const node = h('div', { class: `toast toast-${kind}`, role: kind === 'error' ? 'alert' : 'status' }, message);
    els.toastHost.appendChild(node);
    requestAnimationFrame(() => node.classList.add('is-visible'));
    setTimeout(() => {
      node.classList.remove('is-visible');
      setTimeout(() => node.remove(), 300);
    }, duration);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = h('textarea', { class: 'visually-hidden' });
        area.value = text;
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (!ok) throw new Error('copy');
      }
      toast(t('copied'), 'success', 1800);
    } catch (error) {
      toast(t('err.copy'), 'error');
    }
  }

  function download(name, data) {
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function stamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  }

  // 1回目で「もう一度押すと…」に変わり、4秒以内にもう一度押すと実行する
  function confirmTwice(button, confirmKey, labelKey, run) {
    if (button.dataset.armed === '1') {
      button.dataset.armed = '';
      button.textContent = t(labelKey);
      button.classList.remove('is-armed');
      run();
      return;
    }
    button.dataset.armed = '1';
    button.textContent = t(confirmKey);
    button.classList.add('is-armed');
    setTimeout(() => {
      if (button.dataset.armed !== '1') return;
      button.dataset.armed = '';
      button.textContent = t(labelKey);
      button.classList.remove('is-armed');
    }, 4000);
  }

  function track(eventName, params = {}) {
    if (typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', eventName, { tool_id: 'obs_trpg_supporter', tool_version: VERSION, language: app.lang, ...params });
    } catch (error) {
      // 計測に失敗してもツールの動作には影響させない
    }
  }

  const display = url => (app.prefs.mask ? M.maskUrl(url, app.project) : url);

  /* ================= テーマ（画面の明暗） ================= */

  function syncThemeButton() {
    const dark = els.body.classList.contains('is-dark');
    const label = dark ? t('themeDark') : t('themeLight');
    els.themeBtn.setAttribute('aria-label', label);
    els.themeBtn.title = label;
    els.themeBtn.setAttribute('aria-checked', String(dark));
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (error) { saved = null; }
    const dark = saved ? saved === 'dark' : Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    els.body.classList.toggle('is-dark', dark);
  }

  function toggleTheme() {
    const dark = !els.body.classList.contains('is-dark');
    els.body.classList.toggle('is-dark', dark);
    try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (error) { /* noop */ }
    syncThemeButton();
  }

  /* ================= 保存 ================= */

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved) app.project = M.normalizeProject(saved);
    } catch (error) {
      app.project = M.defaultProject();
    }
    try {
      const prefs = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (prefs) app.prefs = { mask: prefs.mask !== false, checks: Array.isArray(prefs.checks) ? prefs.checks.map(Boolean) : [], panel: prefs.panel === 'discord' ? 'discord' : 'room' };
    } catch (error) { /* noop */ }
  }

  function save() {
    clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(app.project));
      } catch (error) {
        toast(t('err.storage'), 'warning');
      }
    }, 300);
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(app.prefs)); } catch (error) { /* noop */ }
  }

  // 設定が変わったとき。structural: 一覧を作り直す
  function changed(structural) {
    app.rev++;
    save();
    if (structural) renderAll();
    else refreshDerived();
  }

  /* ================= 描画 ================= */

  function renderAll() {
    renderConnection();
    renderSession();
    renderPcs();
    renderScene();
    renderOverlayControls();
    renderSources();
    renderChecklist();
    refreshDerived();
  }

  // 入力のたびに変わる所（URL表示・オーバーレイ・差分の古さ）
  function refreshDerived() {
    renderRoomState();
    ui.cards.forEach(updateCard);
    renderOverlayOutput();
    renderPlan();
    renderStage();
    renderScenePlan();
    renderManual();
  }

  function renderConnection() {
    const s = app.conn.state;
    els.connState.dataset.state = s;
    els.connState.textContent = s === 'connected' ? t('connect.connected', { ver: app.conn.ver || '?' }) : t(`connect.${s}`);
    els.connectBtn.hidden = s === 'connected';
    els.connectBtn.disabled = s === 'connecting';
    els.disconnectBtn.hidden = s !== 'connected';
    if (document.activeElement !== els.wsAddress) els.wsAddress.value = app.project.websocket.address;
    const on = s === 'connected' && !app.busy;
    els.fetchBtn.disabled = !on;
    els.previewBtn.disabled = !on;
    els.refreshBtn.disabled = !on;
    els.undoBtn.disabled = !on || !app.backup;
    els.backupBtn.disabled = !app.backup;
    els.applyBtn.disabled = !on || !planReady();
    els.scenePlanBtn.disabled = !on;
    els.sceneBuildBtn.disabled = !on || !scenePlanReady();
  }

  function renderSession() {
    els.maskSwitch.checked = app.prefs.mask;
    setPanel(app.prefs.panel, true);
    if (document.activeElement !== els.roomInput) els.roomInput.value = app.project.ccfolia.roomId;
    els.roomInput.type = app.revealRoom ? 'text' : 'password';
    els.roomReveal.textContent = app.revealRoom ? t('session.hide') : t('session.reveal');
  }

  function renderRoomState() {
    const id = app.project.ccfolia.roomId;
    els.roomState.classList.toggle('is-error', els.roomInput.dataset.bad === '1');
    if (els.roomInput.dataset.bad === '1') els.roomState.textContent = t('session.roomBad');
    else if (!id) els.roomState.textContent = t('session.roomEmpty');
    else els.roomState.textContent = t('session.roomOk', { id: app.prefs.mask ? `${id.slice(0, 2)}${'•'.repeat(6)}` : id });
  }

  function renderPcs() {
    els.pcList.textContent = '';
    app.project.participants.forEach((p, index) => {
      const charInput = h('input', {
        class: 'text-input', type: app.prefs.mask ? 'password' : 'text', value: p.characterId, spellcheck: 'false', autocomplete: 'off',
        placeholder: t('session.pcCharacter'), 'aria-label': `${p.slot} ${t('session.pcCharacter')}`
      });
      charInput.addEventListener('change', () => {
        const id = M.parseCharacterId(charInput.value);
        charInput.classList.toggle('is-bad', id === null);
        if (id === null) { toast(t('session.pcBad'), 'warning'); return; }
        p.characterId = id;
        charInput.value = id;
        changed(false);
      });
      const nameInput = h('input', { class: 'text-input', type: 'text', value: p.name, maxlength: '60', placeholder: t('session.pcName'), 'aria-label': `${p.slot} ${t('session.pcName')}` });
      nameInput.addEventListener('input', () => { p.name = nameInput.value.slice(0, 60); changed(false); });
      const colorInput = h('input', { class: 'color-input', type: 'color', value: p.color, 'aria-label': `${p.slot} ${t('session.pcColor')}`, title: t('session.pcColor') });
      colorInput.addEventListener('input', () => { p.color = colorInput.value; changed(false); });
      const remove = h('button', {
        class: 'icon-button small-icon', type: 'button', 'aria-label': t('session.removePc'), title: t('session.removePc'),
        onclick: () => {
          app.project.participants.splice(index, 1);
          app.project.participants.forEach((q, i) => { q.slot = `PC${i + 1}`; });
          app.project.sources.forEach(s => { if (s.slot > index) s.slot--; else if (s.slot === index && s.role === 'status') s.slot = Math.max(0, index - 1); });
          changed(true);
        }
      }, '×');
      els.pcList.appendChild(h('div', { class: 'pc-row' }, h('span', { class: 'pc-slot', style: `--pc:${p.color}` }, p.slot), nameInput, charInput, colorInput, remove));
    });
    els.addPcBtn.disabled = app.project.participants.length >= M.MAX_PCS;
    renderDiscord();
  }

  /* ---------- 2. のDiscordタブ（v0.29）---------- */

  function setPanel(name, keep) {
    const discord = name === 'discord';
    els.tabRoom.classList.toggle('is-active', !discord);
    els.tabDiscord.classList.toggle('is-active', discord);
    els.tabRoom.setAttribute('aria-selected', String(!discord));
    els.tabDiscord.setAttribute('aria-selected', String(discord));
    els.panelRoom.hidden = discord;
    els.panelDiscord.hidden = !discord;
    if (keep) return;
    app.prefs.panel = discord ? 'discord' : 'room';
    savePrefs();
    fitWorkspace();
  }

  const maskId = id => (app.prefs.mask ? `${String(id).slice(0, 2)}${'•'.repeat(6)}` : id);

  function renderDiscord() {
    const d = app.project.discord;
    renderVoice();
    els.faceShape.textContent = '';
    M.FACE_SHAPES.forEach(id => els.faceShape.appendChild(h('button', {
      class: `segment${d.shape === id ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(d.shape === id),
      onclick: () => { d.shape = id; changed(true); }
    }, t(`discord.shapes.${id}`))));
    els.discordPcs.textContent = '';
    app.project.participants.forEach(p => els.discordPcs.appendChild(discordRow(p, d.shape)));
  }

  // StreamKitのURLの欄と、その下の状態だけ（入力中にPCの行を作り直さないように分ける）
  function renderVoice() {
    const d = app.project.discord;
    const has = Boolean(d.guildId && d.channelId);
    els.voiceInput.type = app.prefs.mask ? 'password' : 'text';
    if (document.activeElement !== els.voiceInput && els.voiceInput.dataset.bad !== '1') {
      els.voiceInput.value = has ? `https://streamkit.discord.com/overlay/voice/${d.guildId}/${d.channelId}` : '';
    }
    els.voiceState.classList.toggle('is-error', els.voiceInput.dataset.bad === '1');
    els.voiceState.textContent = els.voiceInput.dataset.bad === '1' ? t('discord.voiceBad')
      : has ? t('discord.voiceOk', { guild: maskId(d.guildId), channel: maskId(d.channelId) }) : t('discord.voiceEmpty');
  }

  // 画像を1枚選んで、縮めた data: URL を apply に渡す。GIFは小さければそのまま（動きを残す）
  function pickImage(max, apply) {
    ui.pick = { max, apply };
    els.imagePick.value = '';
    els.imagePick.click();
  }

  async function shrinkImage(file, max) {
    const read = () => new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(file);
    });
    if (file.type === 'image/gif' && file.size * 1.37 < M.MAX_IMAGE_CHARS) return read();
    const bitmap = await createImageBitmap(file);
    let scale = Math.min(1, max.w / bitmap.width, max.h / bitmap.height);
    for (let i = 0; i < 6; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/webp', 0.86);
      if (url.length <= M.MAX_IMAGE_CHARS && url.startsWith('data:image/webp')) return url;
      if (url.length <= M.MAX_IMAGE_CHARS) return canvas.toDataURL('image/png');
      scale *= 0.75;
    }
    throw new Error(t('discord.imageTooBig'));
  }

  function imageThumb(opts) {
    const img = opts.image ? h('img', { src: opts.image, alt: '' }) : h('span', { class: 'dc-empty' }, opts.empty);
    const pick = h('button', {
      class: `dc-thumb ${opts.cls}`, type: 'button', style: `--pc:${opts.color}`, title: t('discord.pick'),
      'aria-label': `${opts.label} ${t('discord.pick')}`, onclick: () => pickImage(opts.max, opts.apply)
    }, img);
    const clear = opts.image ? h('button', {
      class: 'dc-clear', type: 'button', title: t('discord.clear'), 'aria-label': `${opts.label} ${t('discord.clear')}`,
      onclick: () => { opts.apply(''); }
    }, '×') : null;
    return h('div', { class: 'dc-media' }, h('span', { class: 'dc-media-label' }, opts.label), h('div', { class: 'dc-thumb-wrap' }, pick, clear));
  }

  function discordRow(p, shape) {
    const d = p.discord;
    const idInput = h('input', {
      class: 'text-input', type: app.prefs.mask ? 'password' : 'text', value: d.userId, spellcheck: 'false', autocomplete: 'off', inputmode: 'numeric',
      placeholder: t('discord.userId'), 'aria-label': `${p.slot} ${t('discord.userId')}`
    });
    idInput.addEventListener('change', () => {
      const id = M.parseUserId(idInput.value);
      idInput.classList.toggle('is-bad', id === null);
      if (id === null) { toast(t('discord.userBad'), 'warning'); return; }
      d.userId = id;
      idInput.value = id;
      changed(false);
    });
    const set = fn => value => { fn(value); changed(true); };
    const face = imageThumb({
      cls: `shape-${shape}`, color: p.color, image: d.face, label: t('discord.face'), empty: t('discord.avatar'),
      max: { w: 320, h: 320 }, apply: set(v => { d.face = v; })
    });
    const pr = d.portrait;
    const modes = h('div', { class: 'segment-group compact-seg', role: 'group', 'aria-label': `${p.slot} ${t('discord.portrait')}` },
      M.PORTRAIT_MODES.map(id => h('button', {
        class: `segment${pr.mode === id ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(pr.mode === id),
        onclick: () => { pr.mode = id; changed(true); }
      }, t(`discord.portraitModes.${id}`))));
    let body = null;
    if (pr.mode === 'images') {
      const max = { w: 900, h: 1200 };
      body = h('div', { class: 'dc-portraits' },
        imageThumb({ cls: 'shape-portrait', color: p.color, image: pr.talk, label: t('discord.talk'), empty: t('discord.avatar'), max, apply: set(v => { pr.talk = v; }) }),
        imageThumb({ cls: 'shape-portrait', color: p.color, image: pr.idle, label: t('discord.idle'), empty: t('discord.sameAsTalk'), max, apply: set(v => { pr.idle = v; }) }));
    } else if (pr.mode === 'url') {
      const urlInput = h('input', { class: 'text-input', type: 'url', value: pr.url, spellcheck: 'false', autocomplete: 'off', placeholder: t('discord.urlPh'), 'aria-label': `${p.slot} ${t('discord.url')}` });
      urlInput.addEventListener('change', () => {
        const url = M.parsePortraitUrl(urlInput.value);
        urlInput.classList.toggle('is-bad', url === null);
        if (url === null) { toast(t('err.url_portrait'), 'warning'); return; }
        pr.url = url;
        changed(false);
      });
      body = urlInput;
    }
    return h('div', { class: 'dc-pc', style: `--pc:${p.color}` },
      h('div', { class: 'dc-head' }, h('span', { class: 'pc-slot', style: `--pc:${p.color}` }, p.slot), h('b', { class: 'dc-name' }, p.name || ''), idInput),
      h('div', { class: 'dc-body' }, face,
        h('div', { class: 'dc-portrait' }, h('span', { class: 'dc-media-label' }, t('discord.portrait')), modes, body)));
  }

  function renderOverlayControls() {
    const o = app.project.overlay;
    els.layoutSeg.textContent = '';
    M.LAYOUT_IDS.forEach(id => {
      els.layoutSeg.appendChild(h('button', {
        class: `segment${o.layout === id ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(o.layout === id),
        onclick: () => { o.layout = id; changed(true); }
      }, t(`overlay.layouts.${id}`)));
    });
    els.layoutNote.textContent = t(`overlay.layoutNotes.${o.layout}`);
    els.themeSelect.textContent = '';
    M.THEME_IDS.forEach(id => els.themeSelect.appendChild(h('option', { value: id }, t(`overlay.themes.${id}`))));
    els.themeSelect.value = o.theme;
    els.accentInput.value = o.accent || M.THEMES[o.theme].accent;
    els.accentReset.disabled = !o.accent;
    [['ovTitle', 'title'], ['ovSub', 'subtitle'], ['ovScene', 'scene'], ['ovMsg', 'message'], ['ovResume', 'resume']].forEach(([id, key]) => {
      if (document.activeElement !== els[id]) els[id].value = o[key];
    });
    els.ovPlates.checked = o.plates;
    document.querySelectorAll('[data-break-only]').forEach(node => { node.hidden = o.layout !== 'break'; });
    els.regionTable.textContent = '';
    els.regionTable.appendChild(h('thead', null, h('tr', null, t('overlay.regionCols').map(c => h('th', null, c)))));
    const tbody = h('tbody');
    const regions = o.layout === 'scene'
      ? M.sceneItems(app.project).filter(item => item.kind !== 'overlay').map(item => Object.assign({ kind: item.kind, slot: item.slot }, M.sceneRect(app.project, item.key)))
      : M.LAYOUTS[o.layout];
    regions.forEach(r => {
      const name = r.kind === 'status' ? `${t('overlay.kinds.status')} PC${r.slot + 1}` : t(`overlay.kinds.${r.kind}`);
      tbody.appendChild(h('tr', null, h('td', null, name), h('td', null, r.x), h('td', null, r.y), h('td', null, r.w), h('td', null, r.h)));
    });
    els.regionTable.appendChild(tbody);
  }

  function renderOverlayOutput() {
    const url = M.overlayUrl(app.project, OVERLAY_BASE);
    els.ovUrl.textContent = url;
    els.ovOpen.href = url;
    clearTimeout(ui.previewTimer);
    ui.previewTimer = setTimeout(() => {
      const preview = M.overlayUrl(app.project, OVERLAY_BASE, { guide: true, lang: app.lang });
      if (els.ovPreview.dataset.src !== preview) {
        els.ovPreview.dataset.src = preview;
        try { els.ovPreview.contentWindow.location.replace(preview); } catch (error) { els.ovPreview.src = preview; }
      }
    }, 250);
  }

  /* ---------- ソースのカード ---------- */

  function renderSources() {
    els.sourceList.textContent = '';
    ui.cards = [];
    if (!app.project.sources.length) {
      els.sourceList.appendChild(h('p', { class: 'card-note is-quiet' }, t('sources.empty')));
      return;
    }
    app.project.sources.forEach((source, index) => {
      const card = buildCard(source, index);
      ui.cards.push(card);
      els.sourceList.appendChild(card.node);
    });
  }

  function buildCard(source, index) {
    const sources = app.project.sources;
    const nameInput = h('input', { class: 'text-input name-input', type: 'text', value: source.inputName, list: 'obsInputs', spellcheck: 'false', autocomplete: 'off', 'aria-label': t('sources.name'), placeholder: t('sources.name') });
    nameInput.addEventListener('input', () => { source.inputName = nameInput.value; changed(false); });
    const badge = h('span', { class: 'badge' });
    const move = dir => {
      const to = index + dir;
      if (to < 0 || to >= sources.length) return;
      [sources[index], sources[to]] = [sources[to], sources[index]];
      changed(true);
    };
    const tools = h('span', { class: 'card-tools' },
      h('button', { class: 'icon-button small-icon', type: 'button', 'aria-label': t('sources.up'), title: t('sources.up'), disabled: index === 0, onclick: () => move(-1) }, '↑'),
      h('button', { class: 'icon-button small-icon', type: 'button', 'aria-label': t('sources.down'), title: t('sources.down'), disabled: index === sources.length - 1, onclick: () => move(1) }, '↓'),
      h('button', { class: 'icon-button small-icon is-danger', type: 'button', 'aria-label': t('sources.remove'), title: t('sources.remove'), onclick: () => { sources.splice(index, 1); changed(true); } }, '×'));

    const roleSelect = h('select', { class: 'select-input', 'aria-label': t('sources.role') }, M.ROLE_IDS.map(id => h('option', { value: id }, t(`sources.roles.${id}`))));
    roleSelect.value = source.role;
    roleSelect.addEventListener('change', () => {
      source.role = roleSelect.value;
      if (source.role === 'custom' && !source.url) source.url = 'https://ccfolia.com/rooms/{roomId}';
      if (source.role === 'overlay' && !source.width && !source.height) { source.width = 1920; source.height = 1080; }
      changed(true);
    });
    const row = h('div', { class: 'field-grid' }, h('label', { class: 'field' }, h('span', { class: 'field-label' }, t('sources.role')), roleSelect));
    if (M.ROLES[source.role].needsSlot) {
      const slotSelect = h('select', { class: 'select-input', 'aria-label': t('sources.pc') },
        app.project.participants.map((p, i) => h('option', { value: String(i) }, p.name ? `${p.slot} ${p.name}` : p.slot)));
      if (source.slot >= app.project.participants.length) slotSelect.appendChild(h('option', { value: String(source.slot) }, `PC${source.slot + 1}`));
      slotSelect.value = String(source.slot);
      slotSelect.addEventListener('change', () => { source.slot = Number(slotSelect.value); changed(false); });
      row.appendChild(h('label', { class: 'field' }, h('span', { class: 'field-label' }, t('sources.pc')), slotSelect));
    }

    const body = h('div', { class: 'source-body' }, row);
    if (M.ROLES[source.role].userUrl) {
      const urlInput = h('input', { class: 'text-input', type: 'text', value: source.url, spellcheck: 'false', autocomplete: 'off', placeholder: t(source.role === 'discord' ? 'sources.discordPh' : 'sources.customPh') });
      urlInput.addEventListener('input', () => { source.url = urlInput.value.trim(); changed(false); });
      body.appendChild(h('label', { class: 'field' }, h('span', { class: 'field-label' }, t('sources.userUrl')), urlInput));
    }

    const urlCode = h('code', { class: 'url-code' });
    const urlError = h('p', { class: 'field-state is-error' });
    const copyUrl = h('button', { class: 'ghost-button small-button', type: 'button', onclick: () => { try { copyText(M.renderUrl(app.project, source, OVERLAY_BASE)); } catch (error) { toast(errorText(error), 'warning'); } } }, t('sources.copyUrl'));
    body.appendChild(h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('sources.urlLabel')), h('span', { class: 'url-row' }, urlCode, copyUrl), urlError));

    const sizeInput = (key, label) => {
      const input = h('input', { class: 'number-input', type: 'number', min: '1', max: '8192', step: '1', value: source[key], placeholder: label, 'aria-label': label });
      input.addEventListener('input', () => { source[key] = M.toSize(input.value) || ''; changed(false); });
      return input;
    };
    body.appendChild(h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('sources.size')),
      h('span', { class: 'size-row' }, sizeInput('width', t('sources.width')), h('span', { class: 'size-x' }, '×'), sizeInput('height', t('sources.height')))));

    const cssSeg = h('div', { class: 'segment-group', role: 'group', 'aria-label': t('sources.css') },
      ['keep', 'set'].map(mode => h('button', {
        class: `segment${source.cssMode === mode ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(source.cssMode === mode),
        onclick: () => {
          if (source.cssMode === mode) return;
          source.cssMode = mode;
          if (mode === 'set' && !source.css) source.css = M.OBS_DEFAULT_CSS;
          changed(true);
        }
      }, t(mode === 'keep' ? 'sources.cssKeep' : 'sources.cssSet'))));
    const cssField = h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('sources.css')), cssSeg);
    if (source.cssMode === 'set') {
      const area = h('textarea', { class: 'css-input', rows: '5', spellcheck: 'false', placeholder: t('sources.cssPh'), 'aria-label': t('sources.css') });
      area.value = source.css;
      area.addEventListener('input', () => { source.css = area.value; changed(false); });
      const links = h('span');
      CSS_LINKS.forEach(([label, href], i) => {
        if (i) links.appendChild(document.createTextNode(' / '));
        links.appendChild(h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label));
      });
      const [before, after] = t('sources.cssLinks').split('{links}');
      cssField.append(area,
        h('span', { class: 'button-row' },
          h('button', { class: 'ghost-button small-button', type: 'button', onclick: () => { source.css = `${M.OBS_DEFAULT_CSS}\n${source.css.startsWith(M.OBS_DEFAULT_CSS) ? source.css.slice(M.OBS_DEFAULT_CSS.length).replace(/^\n/, '') : source.css}`; area.value = source.css; changed(false); } }, t('sources.cssDefault')),
          h('button', { class: 'ghost-button small-button', type: 'button', onclick: () => copyText(source.css) }, t('sources.copyCss'))),
        h('p', { class: 'card-note is-quiet' }, before, links, after || ''));
    }
    body.appendChild(cssField);

    const node = h('article', { class: 'source-card' },
      h('div', { class: 'source-head' }, h('span', { class: 'source-index' }, String(index + 1)), nameInput, badge, tools),
      body);
    return { node, source, urlCode, urlError, badge, nameInput };
  }

  function updateCard(card) {
    const { source } = card;
    try {
      const url = M.renderUrl(app.project, source, OVERLAY_BASE);
      card.urlCode.textContent = display(url);
      card.urlError.textContent = '';
      card.urlError.hidden = true;
    } catch (error) {
      card.urlCode.textContent = '—';
      card.urlError.textContent = errorText(error);
      card.urlError.hidden = false;
    }
    const problem = M.sourceProblems(app.project).find(p => app.project.sources[p.index] === source);
    card.nameInput.classList.toggle('is-bad', Boolean(problem));
    card.nameInput.title = problem ? t(`err.${problem.code}`, problem.params) : '';
    const name = source.inputName.trim();
    let state = '';
    if (app.obsInputs && name) {
      const kind = app.obsInputs.get(name);
      state = !kind ? 'missing' : kind === BROWSER_KIND ? 'found' : 'notBrowser';
    }
    card.badge.dataset.state = state;
    card.badge.textContent = state ? t(`sources.${state}`) : '';
    card.badge.hidden = !state;
  }

  function renderChecklist() {
    els.checkList.textContent = '';
    t('checklist.items').forEach((text, i) => {
      const box = h('input', { type: 'checkbox', checked: Boolean(app.prefs.checks[i]) });
      box.addEventListener('change', () => { app.prefs.checks[i] = box.checked; savePrefs(); });
      els.checkList.appendChild(h('li', null, h('label', null, box, h('span', null, text))));
    });
  }

  /* ================= 3. 映すものと配置 ================= */

  const KIND_COLORS = { board: '#4f8fd9', boardMessage: '#d0627a', message: '#3aa57a', face: '#d98ac0', portrait: '#8a7ad8', overlay: '#c28a2e' };

  // タブの数が変わったら、チャット欄の位置だけひな形に戻す（ほかの配置はそのまま）
  function dropChatRects() {
    const rects = app.project.scene.rects;
    Object.keys(rects).forEach(key => { if (key.startsWith('message:')) delete rects[key]; });
    const scene = app.project.scene;
    ['hidden', 'locked', 'order'].forEach(name => { scene[name] = scene[name].filter(key => !key.startsWith('message:')); });
    if (app.sel && app.sel.startsWith('message:')) app.sel = null;
  }

  // プレビューで選んだ枠の操作（消す・戻す・ロック・重なり順）
  function toggleKey(name, key, on) {
    const list = app.project.scene[name].filter(k => k !== key);
    if (on) list.push(key);
    app.project.scene[name] = list;
  }
  function hideItem(key) {
    toggleKey('hidden', key, true);
    if (app.sel === key) app.sel = null;
    changed(true);
  }
  function showItem(key) {
    toggleKey('hidden', key, false);
    app.sel = key;
    changed(true);
  }
  function selectItem(key) {
    if (app.sel === key) return;
    app.sel = key;
    els.sceneStage.querySelectorAll('.stage-box').forEach(box => box.classList.toggle('is-selected', box.dataset.key === key));
    renderStageTools();
  }

  function renderStageTools() {
    const box = els.stageTools;
    box.textContent = '';
    const items = M.allSceneItems(app.project);
    const sel = items.find(item => item.key === app.sel && !item.hidden && item.kind !== 'overlay');
    if (!sel) app.sel = null;
    const row = h('div', { class: 'stage-tools-row' });
    if (sel) {
      const movable = items.filter(item => item.kind !== 'overlay' && !item.hidden);
      const pos = movable.findIndex(item => item.key === sel.key);
      row.appendChild(h('span', { class: 'stage-sel-name', style: `--box:${boxColor(sel)}` }, itemLabel(sel)));
      row.appendChild(h('button', {
        class: `tool-btn tool-lock${sel.locked ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(sel.locked),
        onclick: () => { toggleKey('locked', sel.key, !sel.locked); changed(true); }
      }, icon(sel.locked ? 'unlock' : 'lock'), sel.locked ? t('scene.tools.unlock') : t('scene.tools.lock')));
      // チャット欄は、この枠だけ「固定」「フェード」を切り替える
      if (sel.kind === 'message') {
        const chat = app.project.scene.chat;
        const fade = M.isFadeTab(app.project, sel.tab);
        row.appendChild(h('div', { class: 'segment-group compact-seg tool-style', role: 'group', 'aria-label': t('scene.chat.styleShort') },
          M.CHAT_STYLES.map(id => h('button', {
            class: `segment${(id === 'fade') === fade ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String((id === 'fade') === fade),
            onclick: () => {
              chat.fade = chat.fade.filter(v => v !== sel.tab.input);
              if (id === 'fade') chat.fade.push(sel.tab.input);
              changed(true);
            }
          }, t(`scene.chat.styles.${id}`)))));
        if (fade) {
          const sec = h('input', { class: 'text-input num-input', type: 'number', min: '3', max: '600', step: '1', value: String(chat.fadeSec), 'aria-label': t('scene.chat.fadeSec'), title: t('scene.chat.fadeSec') });
          sec.addEventListener('change', () => {
            const n = Math.round(Number(sec.value));
            if (Number.isFinite(n) && n >= 3 && n <= 600) chat.fadeSec = n;
            sec.value = String(chat.fadeSec);
            changed(false);
          });
          row.appendChild(h('label', { class: 'fade-field' }, sec, h('span', null, t('scene.chat.fadeUnitShort'))));
        }
      }
      row.appendChild(h('button', {
        class: 'tool-btn tool-order', type: 'button', disabled: pos >= movable.length - 1 ? '' : null,
        onclick: () => { if (M.moveInOrder(app.project, sel.key, 1)) changed(true); }
      }, icon('front'), t('scene.tools.front')));
      row.appendChild(h('button', {
        class: 'tool-btn tool-order', type: 'button', disabled: pos <= 0 ? '' : null,
        onclick: () => { if (M.moveInOrder(app.project, sel.key, -1)) changed(true); }
      }, icon('back'), t('scene.tools.back')));
      row.appendChild(h('button', { class: 'tool-btn tool-remove', type: 'button', onclick: () => hideItem(sel.key) }, icon('trash'), t('scene.tools.remove')));
    } else {
      row.appendChild(h('span', { class: 'stage-tools-hint' }, t('scene.tools.hint')));
    }
    box.appendChild(row);
    const hidden = items.filter(item => item.hidden);
    if (hidden.length) {
      box.appendChild(h('div', { class: 'stage-tools-row is-hidden-list' },
        h('span', { class: 'row-label' }, t('scene.tools.removed')),
        hidden.map(item => h('button', {
          class: 'hidden-chip', type: 'button', style: `--box:${boxColor(item)}`, title: t('scene.tools.restore'),
          onclick: () => showItem(item.key)
        }, itemLabel(item), h('span', { 'aria-hidden': 'true' }, ' ↺')))));
    }
  }

  // ボタン用の小さな線のアイコン（SVG）
  const ICON_PATHS = {
    lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M5.5 11h13a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5v-7A1.5 1.5 0 0 1 5.5 11Z', 'M12 15v2.5'],
    unlock: ['M7 11V8a5 5 0 0 1 9.6-2', 'M5.5 11h13a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5v-7A1.5 1.5 0 0 1 5.5 11Z', 'M12 15v2.5'],
    front: ['M9 4h11v11H9Z', 'M4 9v11h11', 'M14.5 7.5v4M12.5 9.5l2-2 2 2'],
    back: ['M4 4h11v11H4Z', 'M9 20h11V9', 'M9.5 7.5v4M7.5 9.5l2 2 2-2'],
    trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l1 13h9l1-13', 'M10 11v5.5M14 11v5.5']
  };
  function icon(name, cls) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', cls || 'tool-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    ICON_PATHS[name].forEach(d => {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    });
    return svg;
  }

  function boxColor(item) {
    const p = app.project.participants[item.slot];
    return M.SCENE_KINDS[item.kind].perPc && p ? p.color : KIND_COLORS[item.kind];
  }

  function tabLabel(tab) {
    return tab.label ? `${t('scene.chat.tabs.secret')}：${tab.label}` : t(`scene.chat.tabs.${tab.id}`);
  }

  function itemLabel(item) {
    if (item.kind === 'message') return t('scene.chat.panelLabel', { tab: tabLabel(item.tab) });
    if (!M.SCENE_KINDS[item.kind].perPc) return t(`scene.kinds.${item.kind}`);
    const p = app.project.participants[item.slot];
    const pc = p && p.name ? `${p.slot} ${p.name}` : `PC${item.slot + 1}`;
    return item.kind === 'status' ? t('scene.statusLabel', { pc }) : `${t(`scene.kinds.${item.kind}`)} ${pc}`;
  }

  function renderScene() {
    const scene = app.project.scene;
    els.sceneKinds.textContent = '';
    M.SCENE_KIND_IDS.forEach(kind => {
      const input = h('input', { type: 'checkbox', class: 'switch-input', checked: scene.on[kind] ? '' : null, 'data-kind': kind });
      input.checked = Boolean(scene.on[kind]);
      input.addEventListener('change', () => { scene.on[kind] = input.checked; changed(true); });
      els.sceneKinds.appendChild(h('label', { class: 'scene-kind', style: `--kind:${KIND_COLORS[kind] || '#8a7ad8'}` },
        h('span', { class: 'switch' }, input, h('span', { class: 'switch-track', 'aria-hidden': 'true' })),
        h('b', { class: 'scene-kind-text' }, t(`scene.kinds.${kind}`))));
    });
    const kindNotes = $('sceneKindNotes');
    kindNotes.textContent = '';
    M.SCENE_KIND_IDS.forEach(kind => kindNotes.appendChild(h('li', null, h('b', null, t(`scene.kinds.${kind}`)), ' ', t(`scene.kindNotes.${kind}`))));
    // 行を出し入れするとプレビューの大きさが変わるので、隠すときも場所は残す
    els.chatTabsBox.classList.toggle('is-off', !scene.on.message);
    els.chatMode.textContent = '';
    M.CHAT_MODES.forEach(id => {
      els.chatMode.appendChild(h('button', {
        class: `segment${scene.chat.mode === id ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(scene.chat.mode === id),
        onclick: () => { scene.chat.mode = id; dropChatRects(); changed(true); }
      }, t(`scene.chat.modes.${id}`)));
    });
    els.chatSecretField.classList.toggle('is-off', scene.chat.mode !== 'secret');

    if (document.activeElement !== els.chatSecret) els.chatSecret.value = scene.chat.secret.join(', ');
    els.scenePreset.textContent = '';
    M.SCENE_PRESETS.forEach(id => {
      els.scenePreset.appendChild(h('button', {
        class: `segment${scene.preset === id ? ' is-active' : ''}`, type: 'button', 'aria-pressed': String(scene.preset === id),
        onclick: () => { scene.preset = id; scene.rects = {}; M.applyPresetPcs(app.project, id); changed(true); }
      }, t(`scene.presets.${id}`)));
    });
    els.sceneReset.disabled = !Object.keys(scene.rects).length;
    els.sceneAudio.textContent = '';
    M.sceneItems(app.project).filter(item => M.SCENE_KINDS[item.kind].ccfolia).forEach(item => els.sceneAudio.appendChild(h('option', { value: item.key }, itemLabel(item))));
    els.sceneAudio.appendChild(h('option', { value: 'none' }, t('build.muted')));
    els.sceneAudio.value = M.sceneAudioKey(app.project);
    els.cssNote.textContent = CSSLIB.verified ? t('scene.cssOk', { ver: CSSLIB.checkedWith }) : t('scene.cssPending');
    els.cssNote.dataset.kind = CSSLIB.verified ? 'ok' : 'warn';
    if (document.activeElement !== els.sceneName) els.sceneName.value = scene.name;
    renderStage();
    fitStage();
  }

  function renderStage() {
    const stage = els.sceneStage;
    const focused = stage.contains(document.activeElement) ? document.activeElement.dataset.key : '';
    stage.textContent = '';
    M.sceneItems(app.project).forEach(item => {
      const r = M.sceneRect(app.project, item.key);
      const shape = item.kind === 'face' ? ` shape-${app.project.discord.shape}` : '';
      const cls = `stage-box kind-${item.kind}${shape}${item.locked ? ' is-locked' : ''}${item.key === app.sel ? ' is-selected' : ''}`;
      const box = h('div', {
        class: cls, tabindex: '0', role: 'group', 'aria-label': `${itemLabel(item)} ${r.x},${r.y} ${r.w}×${r.h}`,
        'data-key': item.key, style: `--box:${boxColor(item)}`
      }, h('span', { class: 'stage-label' }, item.locked ? icon('lock', 'stage-lock') : null, itemLabel(item)), h('span', { class: 'stage-size', 'data-suffix': item.kind === 'message' && M.isFadeTab(app.project, item.tab) ? ` · ${t('scene.chat.styles.fade')}` : '' }, `${r.w}×${r.h}`),
      item.kind === 'overlay' || item.locked ? null : h('span', { class: 'stage-handle', 'aria-hidden': 'true' }));
      placeBox(box, r);
      if (item.kind !== 'overlay') bindDrag(box, item.key, item.locked);
      stage.appendChild(box);
      if (item.key === focused) box.focus();
    });
    renderStageTools();
  }

  function placeBox(box, r) {
    box.style.left = `${(r.x / M.CANVAS.w) * 100}%`;
    box.style.top = `${(r.y / M.CANVAS.h) * 100}%`;
    box.style.width = `${(r.w / M.CANVAS.w) * 100}%`;
    box.style.height = `${(r.h / M.CANVAS.h) * 100}%`;
    const size = box.querySelector('.stage-size');
    if (size) size.textContent = `${r.w}×${r.h}${size.dataset.suffix || ''}`;
  }

  // ドラッグで移動、右下の角で大きさを変える。20px 単位。矢印キーでも動かせる（Shift で大きさ）
  function bindDrag(box, key, locked) {
    box.addEventListener('focus', () => selectItem(key));
    const snapTo = v => Math.round(v / M.SNAP) * M.SNAP;
    const commit = r => {
      app.project.scene.rects = Object.assign({}, M.presetRects(app.project, app.project.scene.preset), app.project.scene.rects, { [key]: r });
      els.sceneReset.disabled = false;
      changed(false);
      renderOverlayControls();
    };
    box.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      selectItem(key);
      box.focus({ preventScroll: true });
      if (locked) return;
      const resize = event.target.classList.contains('stage-handle');
      const rect = els.sceneStage.getBoundingClientRect();
      const scale = M.CANVAS.w / rect.width;
      const start = M.sceneRect(app.project, key);
      const sx = event.clientX;
      const sy = event.clientY;
      let next = start;
      box.setPointerCapture(event.pointerId);
      box.classList.add('is-dragging');
      const move = ev => {
        const dx = (ev.clientX - sx) * scale;
        const dy = (ev.clientY - sy) * scale;
        next = M.clampRect(resize
          ? { x: start.x, y: start.y, w: snapTo(start.w + dx), h: snapTo(start.h + dy) }
          : { x: snapTo(start.x + dx), y: snapTo(start.y + dy), w: start.w, h: start.h });
        placeBox(box, next);
      };
      const up = () => {
        box.removeEventListener('pointermove', move);
        box.removeEventListener('pointerup', up);
        box.removeEventListener('pointercancel', up);
        box.classList.remove('is-dragging');
        if (next !== start) commit(next);
      };
      box.addEventListener('pointermove', move);
      box.addEventListener('pointerup', up);
      box.addEventListener('pointercancel', up);
    });
    box.addEventListener('keydown', event => {
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); hideItem(key); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!d || locked) return;
      event.preventDefault();
      const r = M.sceneRect(app.project, key);
      const step = M.SNAP;
      const next = M.clampRect(event.shiftKey
        ? { x: r.x, y: r.y, w: r.w + d[0] * step, h: r.h + d[1] * step }
        : { x: r.x + d[0] * step, y: r.y + d[1] * step, w: r.w, h: r.h });
      placeBox(box, next);
      commit(next);
    });
  }

  function renderManual() {
    els.manualTable.textContent = '';
    els.manualTable.appendChild(h('thead', null, h('tr', null, t('build.manualCols').map(c => h('th', null, c)))));
    const tbody = h('tbody');
    M.sceneItems(app.project).forEach(item => {
      let spec;
      try {
        spec = M.sceneSourceSpec(app.project, item, CSSLIB, OVERLAY_BASE);
      } catch (error) {
        tbody.appendChild(h('tr', null, h('td', { class: 'plan-name' }, M.sceneInputName(app.project, item)), h('td', { colspan: '4', class: 'is-error' }, errorText(error))));
        return;
      }
      const r = spec.rect;
      const crop = spec.crop ? ` / crop ${spec.crop.w}×${spec.crop.h}` : '';
      const copy = h('button', { class: 'ghost-button small-button', type: 'button', onclick: () => copyText(spec.css) }, t('build.copyCss'));
      tbody.appendChild(h('tr', null,
        h('td', { class: 'plan-name' }, spec.inputName),
        h('td', null, h('code', { class: 'url-cell' }, display(spec.url))),
        h('td', null, `${spec.width}×${spec.height}`),
        h('td', null, `${r.x}, ${r.y} / ${r.w}×${r.h}${crop}`),
        h('td', null, copy)));
    });
    els.manualTable.appendChild(tbody);
  }

  /* ================= 4. OBSにシーンを作る ================= */

  const scenePlanReady = () => Boolean(app.scenePlan && app.scenePlan.rev === app.rev && app.scenePlan.ok);

  async function buildScenePlan() {
    const rev = app.rev;
    const project = app.project;
    const sceneName = project.scene.name.trim();
    await fetchInputs(true);
    const video = await client.call('GetVideoSettings');
    const base = { w: Number(video.baseWidth) || M.CANVAS.w, h: Number(video.baseHeight) || M.CANVAS.h };
    const { scenes } = await client.call('GetSceneList');
    const sceneExists = (scenes || []).some(sc => sc.sceneName === sceneName);
    const rows = M.sceneItems(project).map(item => {
      const row = { key: item.key, name: M.sceneInputName(project, item), label: itemLabel(item), status: 'error', message: '', spec: null };
      try {
        row.spec = M.sceneSourceSpec(project, item, CSSLIB, OVERLAY_BASE);
      } catch (error) {
        row.message = errorText(error);
        return row;
      }
      const kind = app.obsInputs.get(row.name);
      if (kind && kind !== BROWSER_KIND) { row.message = t('build.notBrowser', { kind }); return row; }
      row.status = kind ? 'update' : 'create';
      return row;
    });
    // プレビューで削除したもので、すでにこのシーンにあるものは、OBSでも非表示にする
    let sceneSources = new Set();
    if (sceneExists) {
      const list = await client.call('GetSceneItemList', { sceneName });
      sceneSources = new Set((list.sceneItems || []).map(it => it.sourceName));
    }
    M.allSceneItems(project).filter(item => item.hidden).forEach(item => {
      const name = M.sceneInputName(project, item);
      if (sceneSources.has(name)) rows.push({ key: item.key, name, label: itemLabel(item), status: 'hide', message: '', spec: null });
    });
    const ok = Boolean(sceneName) && rows.some(r => r.status !== 'hide') && rows.every(r => r.status !== 'error');
    return { rev, sceneName, sceneExists, base, rows, ok };
  }

  function sceneCheck() {
    return withBusy(async () => {
      app.scenePlan = await buildScenePlan();
      renderScenePlan();
    });
  }

  // 作ったソースを「上級者向け」のソース一覧にも入れる（あとでURLだけ更新できるように）
  function upsertSource(row) {
    const spec = row.spec;
    const kind = M.SCENE_KINDS[spec.kind];
    const entry = {
      inputName: spec.inputName, role: kind.role, slot: spec.slot, url: '',
      cssMode: 'set', css: spec.css, width: spec.width, height: spec.height
    };
    // ステータスもルームのURLを開いてCSSで切り出すので、URLはルームのひな形にする
    if (spec.kind === 'status') { entry.role = 'custom'; entry.url = 'https://ccfolia.com/rooms/{roomId}'; }
    // 顔・立ち絵：StreamKitのものはURLごと入れる。Reactiveなど貼ったURLのものは一覧に入れない
    if (kind.discord) {
      if (!/^https:\/\/streamkit\.discord\.com\//.test(spec.url)) return;
      entry.url = spec.url;
    }
    const list = app.project.sources;
    const index = list.findIndex(s => s.inputName.trim() === spec.inputName);
    if (index >= 0) list[index] = Object.assign({}, list[index], entry);
    else list.push(entry);
  }

  // 作ったソースどうしの重なりを、プレビューの順（下→上）にそろえる。ほかのソース（カメラなど）の位置は変えない
  async function stackSceneItems(sceneName, ids) {
    const { sceneItems } = await client.call('GetSceneItemList', { sceneName });
    const current = (sceneItems || []).slice().sort((a, b) => a.sceneItemIndex - b.sceneItemIndex).map(it => it.sceneItemId);
    const ours = new Set(ids);
    const queue = ids.slice();
    const target = current.map(id => (ours.has(id) ? queue.shift() : id));
    for (let i = 0; i < target.length; i++) {
      if (current[i] === target[i]) continue;
      const from = current.indexOf(target[i]);
      await client.call('SetSceneItemIndex', { sceneName, sceneItemId: target[i], sceneItemIndex: i });
      current.splice(from, 1);
      current.splice(i, 0, target[i]);
    }
  }

  function sceneBuild() {
    if (!scenePlanReady()) return;
    return withBusy(async () => {
      const plan = app.scenePlan;
      let step = plan.sceneName;
      try {
        if (!plan.sceneExists) await client.call('CreateScene', { sceneName: plan.sceneName });
        const placed = [];
        for (const row of plan.rows) {
          step = row.name;
          if (row.status === 'hide') {
            const { sceneItemId } = await client.call('GetSceneItemId', { sceneName: plan.sceneName, sourceName: row.name });
            await client.call('SetSceneItemEnabled', { sceneName: plan.sceneName, sceneItemId, sceneItemEnabled: false });
            continue;
          }
          const spec = row.spec;
          const settings = { url: spec.url, width: spec.width, height: spec.height, css: spec.css, reroute_audio: true };
          let sceneItemId;
          if (row.status === 'create') {
            ({ sceneItemId } = await client.call('CreateInput', { sceneName: plan.sceneName, inputName: spec.inputName, inputKind: BROWSER_KIND, inputSettings: settings, sceneItemEnabled: true }));
          } else {
            await client.call('SetInputSettings', { inputName: spec.inputName, inputSettings: settings, overlay: true });
            try {
              ({ sceneItemId } = await client.call('GetSceneItemId', { sceneName: plan.sceneName, sourceName: spec.inputName }));
            } catch (error) {
              ({ sceneItemId } = await client.call('CreateSceneItem', { sceneName: plan.sceneName, sourceName: spec.inputName, sceneItemEnabled: true }));
            }
          }
          if (row.status !== 'create') await client.call('SetSceneItemEnabled', { sceneName: plan.sceneName, sceneItemId, sceneItemEnabled: true });
          await client.call('SetSceneItemTransform', { sceneName: plan.sceneName, sceneItemId, sceneItemTransform: M.sceneTransform(spec, plan.base) });
          placed.push(sceneItemId);
          if (M.SCENE_KINDS[spec.kind].ccfolia) await client.call('SetInputMute', { inputName: spec.inputName, inputMuted: !spec.audio });
          upsertSource(row);
        }
        step = plan.sceneName;
        await stackSceneItems(plan.sceneName, placed);
      } catch (error) {
        app.scenePlan = null;
        save();
        renderSources();
        renderScenePlan();
        toast(t('build.failed', { name: step, msg: errorText(error) }), 'error', 10000);
        return;
      }
      track('obs_build_scene', { items: plan.rows.length });
      app.rev++;
      save();
      renderSources();
      toast(t('build.built', { name: plan.sceneName }), 'success', 6000);
      app.scenePlan = await buildScenePlan();
      app.scenePlan.done = plan.sceneName;
      renderScenePlan();
    });
  }

  function renderScenePlan() {
    const plan = app.scenePlan;
    const connected = app.conn.state === 'connected';
    els.scenePlanTable.hidden = !plan;
    let note = '';
    let kind = '';
    if (!M.sceneItems(app.project).length) { note = t('build.noItems'); kind = 'warn'; }
    else if (!connected) note = t('build.needConnect');
    else if (plan && plan.rev !== app.rev) { note = t('build.stale'); kind = 'warn'; }
    else if (plan && !plan.ok) { note = t('build.hasErrors'); kind = 'error'; }
    else if (plan && plan.done) { note = t('build.built', { name: plan.done }); kind = 'ok'; }
    else if (plan) { note = t('build.ready'); kind = 'ok'; }
    els.sceneNote.textContent = note;
    els.sceneNote.dataset.kind = kind;
    els.sceneBuildBtn.disabled = !connected || app.busy || !scenePlanReady();
    if (!plan) return;
    els.scenePlanTable.textContent = '';
    els.scenePlanTable.appendChild(h('caption', null, plan.sceneExists ? t('build.sceneExists', { name: plan.sceneName }) : t('build.sceneNew', { name: plan.sceneName })));
    els.scenePlanTable.appendChild(h('thead', null, h('tr', null, t('build.cols').map(c => h('th', null, c)))));
    const tbody = h('tbody');
    plan.rows.forEach(row => {
      const r = row.spec ? row.spec.rect : null;
      const action = row.status === 'error'
        ? h('span', { class: 'is-error' }, row.message)
        : h('span', { class: 'badge', 'data-state': row.status === 'create' ? 'change' : row.status === 'hide' ? 'warn' : 'same' }, t(`build.${row.status}`));
      const audio = !row.spec || !M.SCENE_KINDS[row.spec.kind].ccfolia ? '—' : row.spec.audio ? t('build.audible') : t('build.muted');
      tbody.appendChild(h('tr', { 'data-status': row.status },
        h('td', { class: 'plan-name' }, row.name, h('br'), h('small', null, row.label)),
        h('td', null, action),
        h('td', null, r ? `${r.x}, ${r.y} / ${r.w}×${r.h}` : '—'),
        h('td', null, audio)));
    });
    els.scenePlanTable.appendChild(tbody);
  }

  /* ================= OBSとの接続 ================= */

  async function connect() {
    const address = els.wsAddress.value.trim();
    app.project.websocket.address = address;
    save();
    if (!isLocalAddress(address)) { toast(t('err.not_local'), 'error', 6000); return; }
    app.conn = { state: 'connecting', ver: '' };
    renderConnection();
    try {
      const info = await client.connect(address, els.wsPassword.value);
      app.conn = { state: 'connected', ver: info.obsWebSocketVersion || '' };
      client.onclose = () => {
        app.conn = { state: 'lost', ver: '' };
        app.obsInputs = null;
        app.plan = null;
        app.scenePlan = null;
        renderConnection();
        refreshDerived();
        toast(t('err.closed'), 'warning');
      };
      track('obs_connect');
      renderConnection();
      await fetchInputs(true);
    } catch (error) {
      app.conn = { state: 'idle', ver: '' };
      renderConnection();
      toast(errorText(error), 'error', 7000);
    }
  }

  function disconnect() {
    client.disconnect();
    app.conn = { state: 'idle', ver: '' };
    app.obsInputs = null;
    app.plan = null;
    app.scenePlan = null;
    els.fetchState.textContent = '';
    renderConnection();
    refreshDerived();
  }

  async function fetchInputs(quiet) {
    const { inputs } = await client.call('GetInputList');
    app.obsInputs = new Map((inputs || []).map(input => [input.inputName, input.inputKind]));
    els.obsInputs.textContent = '';
    const browserNames = (inputs || []).filter(input => input.inputKind === BROWSER_KIND).map(input => input.inputName);
    browserNames.forEach(name => els.obsInputs.appendChild(h('option', { value: name })));
    els.fetchState.textContent = t('sources.fetched', { n: browserNames.length });
    ui.cards.forEach(updateCard);
    if (!quiet) toast(t('sources.fetched', { n: browserNames.length }), 'success', 2000);
  }

  async function withBusy(run) {
    if (app.busy) return;
    app.busy = true;
    renderConnection();
    try {
      await run();
    } catch (error) {
      toast(errorText(error), 'error', 7000);
    } finally {
      app.busy = false;
      renderConnection();
    }
  }

  /* ================= 差分の確認 → 適用 → 元に戻す ================= */

  const planReady = () => Boolean(app.plan && app.plan.rev === app.rev && app.plan.ok && app.plan.rows.some(r => r.status === 'change'));

  // OBSの今の値（設定にない項目はブラウザソースの初期値）
  const current = (settings, defaults, key) => (settings[key] !== undefined ? settings[key] : defaults[key] !== undefined ? defaults[key] : '');

  async function buildPlan() {
    // 確認中に入力が変わったら、その結果は古い扱いにする（作り始めの版で記録する）
    const rev = app.rev;
    await fetchInputs(true);
    let defaults = {};
    try {
      defaults = (await client.call('GetInputDefaultSettings', { inputKind: BROWSER_KIND })).defaultInputSettings || {};
    } catch (error) {
      defaults = {};
    }
    const problems = M.sourceProblems(app.project);
    const rows = [];
    for (let index = 0; index < app.project.sources.length; index++) {
      const source = app.project.sources[index];
      const name = source.inputName.trim();
      const row = { name, status: 'error', message: '', next: null, previous: null, keys: [] };
      rows.push(row);
      const problem = problems.find(p => p.index === index);
      if (problem) { row.message = t(`err.${problem.code}`, problem.params); continue; }
      try {
        row.next = M.nextSettings(app.project, source, OVERLAY_BASE);
      } catch (error) {
        row.message = errorText(error);
        continue;
      }
      const kind = app.obsInputs.get(name);
      if (!kind) { row.message = t('err.missing'); continue; }
      if (kind !== BROWSER_KIND) { row.message = t('err.not_browser', { kind }); continue; }
      const { inputSettings } = await client.call('GetInputSettings', { inputName: name });
      row.previous = {};
      Object.keys(row.next).forEach(key => { row.previous[key] = current(inputSettings || {}, defaults, key); });
      row.keys = Object.keys(row.next).filter(key => String(row.previous[key]) !== String(row.next[key]));
      row.status = row.keys.length ? 'change' : 'same';
    }
    return { rev, rows, ok: rows.length > 0 && rows.every(r => r.status !== 'error') };
  }

  function preview() {
    return withBusy(async () => {
      app.plan = await buildPlan();
      renderPlan();
    });
  }

  function apply() {
    if (!planReady()) return;
    return withBusy(async () => {
      const plan = app.plan;
      const applied = [];
      try {
        for (const row of plan.rows.filter(r => r.status === 'change')) {
          const settings = {};
          row.keys.forEach(key => { settings[key] = row.next[key]; });
          await client.call('SetInputSettings', { inputName: row.name, inputSettings: settings, overlay: true });
          const restore = {};
          row.keys.forEach(key => { restore[key] = row.previous[key]; });
          applied.push({ inputName: row.name, settings: restore });
        }
      } catch (error) {
        const failed = [];
        for (const item of applied.slice().reverse()) {
          try {
            await client.call('SetInputSettings', { inputName: item.inputName, inputSettings: item.settings, overlay: true });
          } catch (rollbackError) {
            failed.push(item.inputName);
          }
        }
        app.plan = null;
        renderPlan();
        toast(failed.length ? t('apply.undoFailed', { msg: failed.join(', ') }) : t('apply.failed', { msg: errorText(error) }), 'error', 9000);
        return;
      }
      app.backup = { at: new Date().toISOString(), sources: applied };
      track('obs_apply', { sources: applied.length });
      toast(t('apply.applied', { n: applied.length }), 'success');
      app.plan = await buildPlan();
      renderPlan();
    });
  }

  function undo() {
    if (!app.backup) return;
    return withBusy(async () => {
      const failed = [];
      for (const item of app.backup.sources.slice().reverse()) {
        try {
          await client.call('SetInputSettings', { inputName: item.inputName, inputSettings: item.settings, overlay: true });
        } catch (error) {
          failed.push(`${item.inputName} (${errorText(error)})`);
        }
      }
      if (failed.length) {
        toast(t('apply.undoFailed', { msg: failed.join(', ') }), 'error', 9000);
      } else {
        app.backup = null;
        toast(t('apply.undone'), 'success');
      }
      app.plan = await buildPlan();
      renderPlan();
    });
  }

  function refreshSources() {
    return withBusy(async () => {
      await fetchInputs(true);
      let n = 0;
      for (const source of app.project.sources) {
        const name = source.inputName.trim();
        if (app.obsInputs.get(name) !== BROWSER_KIND) continue;
        await client.call('PressInputPropertiesButton', { inputName: name, propertyName: 'refreshnocache' });
        n++;
      }
      toast(t('apply.refreshed', { n }), 'success');
    });
  }

  function renderPlan() {
    const plan = app.plan;
    const connected = app.conn.state === 'connected';
    els.planTable.hidden = !plan;
    let note = '';
    let kind = '';
    if (!connected) note = t('apply.needConnect');
    else if (plan && plan.rev !== app.rev) { note = t('apply.stale'); kind = 'warn'; }
    else if (plan && !plan.ok) { note = t('apply.hasErrors'); kind = 'error'; }
    else if (plan) {
      const n = plan.rows.filter(r => r.status === 'change').length;
      note = n ? t('apply.ready', { n }) : t('apply.noChanges');
      kind = n ? 'ok' : '';
    }
    els.planNote.textContent = note;
    els.planNote.dataset.kind = kind;
    els.applyBtn.disabled = !connected || app.busy || !planReady();
    if (!plan) return;
    els.planTable.textContent = '';
    els.planTable.appendChild(h('thead', null, h('tr', null, t('apply.cols').map(c => h('th', null, c)))));
    const tbody = h('tbody');
    plan.rows.forEach(row => {
      const details = h('td', { class: 'plan-details' });
      if (row.status === 'error') details.appendChild(h('span', { class: 'is-error' }, row.message));
      else {
        if (row.keys.includes('url')) {
          details.append(
            h('div', { class: 'diff-line' }, h('b', null, `${t('apply.before')}: `), h('code', null, display(String(row.previous.url || '—')))),
            h('div', { class: 'diff-line' }, h('b', null, `${t('apply.after')}: `), h('code', null, display(row.next.url))));
        } else {
          details.appendChild(h('div', { class: 'diff-line' }, h('code', null, display(row.next.url))));
        }
        if ('css' in row.next) details.appendChild(h('div', { class: 'diff-line' }, row.keys.includes('css') ? t('apply.cssChanged') : t('apply.cssSame')));
        if (row.keys.includes('width') || row.keys.includes('height')) {
          details.appendChild(h('div', { class: 'diff-line' }, t('apply.sizeChanged', { w: row.next.width || row.previous.width, h: row.next.height || row.previous.height })));
        }
      }
      const label = row.status === 'change' ? t('apply.change') : row.status === 'same' ? t('apply.same') : t('apply.error');
      tbody.appendChild(h('tr', { 'data-status': row.status }, h('td', { class: 'plan-name' }, row.name || '—'), h('td', null, h('span', { class: 'badge', 'data-state': row.status }, label)), details));
    });
    els.planTable.appendChild(tbody);
  }

  /* ================= 設定ファイル ================= */

  function importFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        app.project = M.importConfig(JSON.parse(String(reader.result)));
        app.plan = null;
        changed(true);
        toast(t('files.imported'), 'success');
      } catch (error) {
        toast(t('err.import_invalid'), 'error');
      }
    };
    reader.readAsText(file);
  }

  /* ================= イベント ================= */

  function bind() {
    document.querySelectorAll('[data-lang-choice]').forEach(btn => btn.addEventListener('click', () => {
      app.lang = LANGS.includes(btn.dataset.langChoice) ? btn.dataset.langChoice : 'ja';
      try { localStorage.setItem(LANG_KEY, app.lang); } catch (error) { /* noop */ }
      applyLanguage();
    }));
    els.themeBtn.addEventListener('click', toggleTheme);
    // プレビューの何もない所を押したら、選ぶのをやめる
    els.sceneStage.addEventListener('pointerdown', event => {
      if (event.target === els.sceneStage && app.sel) { app.sel = null; renderStage(); }
    });
    // 各セクションの「i」：説明を吹き出しで開閉する。外をクリックか Esc で閉じる
    const closeInfo = except => document.querySelectorAll('.info-btn[aria-expanded="true"]').forEach(btn => {
      if (btn === except) return;
      btn.setAttribute('aria-expanded', 'false');
      const pop = document.getElementById(btn.getAttribute('aria-controls'));
      if (pop) pop.hidden = true;
    });
    document.querySelectorAll('.info-btn').forEach(btn => {
      btn.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const pop = document.getElementById(btn.getAttribute('aria-controls'));
        const open = btn.getAttribute('aria-expanded') !== 'true';
        closeInfo(btn);
        const fold = btn.closest('details');
        if (open && fold) fold.open = true;
        btn.setAttribute('aria-expanded', String(open));
        if (pop) pop.hidden = !open;
      });
    });
    document.addEventListener('click', event => { if (!event.target.closest('.info-pop')) closeInfo(null); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeInfo(null); });
    els.helpBtn.addEventListener('click', () => {
      const open = els.helpDrawer.hidden;
      els.helpDrawer.hidden = !open;
      els.helpBtn.setAttribute('aria-expanded', String(open));
      fitWorkspace();
    });
    document.querySelectorAll('[data-close-drawer]').forEach(btn => btn.addEventListener('click', () => {
      btn.closest('.drawer').hidden = true;
      els.helpBtn.setAttribute('aria-expanded', 'false');
      fitWorkspace();
    }));

    els.connectBtn.addEventListener('click', connect);
    els.disconnectBtn.addEventListener('click', disconnect);
    els.wsPassword.addEventListener('keydown', event => { if (event.key === 'Enter') connect(); });
    els.wsAddress.addEventListener('change', () => { app.project.websocket.address = els.wsAddress.value.trim(); save(); });

    els.maskSwitch.addEventListener('change', () => { app.prefs.mask = els.maskSwitch.checked; savePrefs(); renderPcs(); refreshDerived(); renderPlan(); });
    els.roomInput.addEventListener('input', () => {
      const id = M.parseRoomId(els.roomInput.value);
      els.roomInput.dataset.bad = id === null ? '1' : '';
      els.roomInput.classList.toggle('is-bad', id === null);
      if (id !== null) app.project.ccfolia.roomId = id;
      changed(false);
    });
    els.roomInput.addEventListener('change', () => { if (els.roomInput.dataset.bad !== '1') els.roomInput.value = app.project.ccfolia.roomId; });
    els.roomReveal.addEventListener('click', () => { app.revealRoom = !app.revealRoom; renderSession(); });
    els.tabRoom.addEventListener('click', () => setPanel('room'));
    els.tabDiscord.addEventListener('click', () => setPanel('discord'));
    els.voiceInput.addEventListener('input', () => {
      const ids = M.parseVoiceUrl(els.voiceInput.value);
      els.voiceInput.dataset.bad = ids === null ? '1' : '';
      els.voiceInput.classList.toggle('is-bad', ids === null);
      if (ids) Object.assign(app.project.discord, ids);
      changed(false);
      renderVoice();
    });
    els.voiceInput.addEventListener('change', () => { if (els.voiceInput.dataset.bad !== '1') renderVoice(); });
    els.imagePick.addEventListener('change', async () => {
      const file = els.imagePick.files && els.imagePick.files[0];
      const pick = ui.pick;
      ui.pick = null;
      if (!file || !pick) return;
      try { pick.apply(await shrinkImage(file, pick.max)); } catch (error) { toast(errorText(error), 'warning'); }
    });
    els.addPcBtn.addEventListener('click', () => {
      if (app.project.participants.length >= M.MAX_PCS) return;
      app.project.participants.push(M.defaultParticipant(app.project.participants.length));
      changed(true);
    });

    const o = () => app.project.overlay;
    els.themeSelect.addEventListener('change', () => { o().theme = els.themeSelect.value; changed(true); });
    els.accentInput.addEventListener('input', () => { o().accent = els.accentInput.value; els.accentReset.disabled = false; changed(false); });
    els.accentReset.addEventListener('click', () => { o().accent = ''; changed(true); });
    [['ovTitle', 'title'], ['ovSub', 'subtitle'], ['ovScene', 'scene'], ['ovMsg', 'message'], ['ovResume', 'resume']].forEach(([id, key]) => {
      els[id].addEventListener('input', () => { o()[key] = els[id].value; changed(false); });
    });
    els.ovPlates.addEventListener('change', () => { o().plates = els.ovPlates.checked; changed(false); });
    els.ovCopy.addEventListener('click', () => copyText(M.overlayUrl(app.project, OVERLAY_BASE)));

    els.fetchBtn.addEventListener('click', () => withBusy(() => fetchInputs(false)));
    els.addSourceBtn.addEventListener('click', () => {
      app.project.sources.push({ inputName: M.SOURCE_PREFIX, role: 'board', slot: 0, url: '', cssMode: 'keep', css: '', width: '', height: '' });
      changed(true);
    });
    els.resetSourcesBtn.addEventListener('click', () => confirmTwice(els.resetSourcesBtn, 'sources.resetConfirm', 'sources.reset', () => {
      app.project.sources = M.defaultSources();
      changed(true);
    }));

    els.sceneReset.addEventListener('click', () => { app.project.scene.rects = {}; changed(true); });
    els.chatSecret.addEventListener('change', () => {
      app.project.scene.chat.secret = els.chatSecret.value.split(/[,、，]/).map(v => v.trim().slice(0, 40)).filter(Boolean).slice(0, M.MAX_SECRET_TABS);
      dropChatRects();
      changed(true);
    });
    els.sceneAudio.addEventListener('change', () => { app.project.scene.audio = els.sceneAudio.value; changed(false); });
    els.sceneName.addEventListener('input', () => { app.project.scene.name = els.sceneName.value.slice(0, 120); changed(false); });
    els.scenePlanBtn.addEventListener('click', sceneCheck);
    els.sceneBuildBtn.addEventListener('click', sceneBuild);

    els.previewBtn.addEventListener('click', preview);
    els.applyBtn.addEventListener('click', apply);
    els.undoBtn.addEventListener('click', undo);
    els.refreshBtn.addEventListener('click', refreshSources);
    els.backupBtn.addEventListener('click', () => {
      if (app.backup) download(`obs-trpg-backup-${stamp()}.json`, { app: 'obs-trpg-supporter', kind: 'obs-backup', ...app.backup });
    });

    els.exportFullBtn.addEventListener('click', () => download(`obs-trpg-supporter-${stamp()}.json`, M.exportProject(app.project, true)));
    els.exportTplBtn.addEventListener('click', () => download(`obs-trpg-template-${stamp()}.json`, M.exportProject(app.project, false)));
    els.exportCliBtn.addEventListener('click', () => download('config.json', M.exportCliConfig(app.project)));
    els.importBtn.addEventListener('click', () => els.importFile.click());
    els.importFile.addEventListener('change', () => {
      const file = els.importFile.files && els.importFile.files[0];
      if (file) importFile(file);
      els.importFile.value = '';
    });
    els.clearBtn.addEventListener('click', () => confirmTwice(els.clearBtn, 'files.clearConfirm', 'files.clear', () => {
      try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(PREFS_KEY); } catch (error) { /* noop */ }
      app.project = M.defaultProject();
      app.prefs = { mask: true, checks: [] };
      app.plan = null;
      changed(true);
      toast(t('files.cleared'), 'success');
    }));
    els.checkReset.addEventListener('click', () => { app.prefs.checks = []; savePrefs(); renderChecklist(); });

    window.addEventListener('beforeunload', () => client.disconnect());
  }

  /* ================= 起動 ================= */

  ui.header = window.WorkbenchHeader ? window.WorkbenchHeader.init(document.querySelector('.maker-header'), document.getElementById('helpHeaderActions'), els.xShareLink) : null;
  window.addEventListener('resize', fitWorkspace);
  desktopWorkspace.addEventListener('change', fitWorkspace);
  initTheme();
  load();
  app.lang = detectLang();
  bind();
  applyLanguage();
})();
