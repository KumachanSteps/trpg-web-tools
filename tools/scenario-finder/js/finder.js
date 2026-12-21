/* シナリオ検索サイト 試作 v0.1
 * データ: window.FINDER_DATA（正規化済みの配列）があればそれを使い、
 * なければ公開カタログ data/catalog/v1 を読み込んで正規化する。
 */
(function () {
  'use strict';

  // ---------- 定数 ----------
  var MOODS = [
    { id: 'horror', label: 'ホラー', color: '#6b2737', tones: ['eerie', 'brutal', 'paranoid', 'cosmic', 'decadent'] },
    { id: 'mystery', label: 'ミステリー・推理', color: '#2c5372', tones: ['mystery'] },
    { id: 'emo', label: 'エモ・感動', color: '#6a4a86', tones: ['bittersweet', 'heavy', 'quiet', 'dreamlike'] },
    { id: 'romance', label: '恋愛', color: '#a3465f', tones: ['sweet', 'obsessive'] },
    { id: 'cozy', label: 'ほのぼの・ギャグ', color: '#c27b2c', tones: ['cozy', 'comic'] },
    { id: 'adventure', label: '探索・冒険', color: '#3c7a5a', tones: ['adventure', 'youth'] },
    { id: 'action', label: '戦闘・アクション', color: '#4a4f58', tones: ['heroic', 'outlaw', 'tense'] }
  ];
  var TONE_TO_MOOD = {};
  MOODS.forEach(function (m) { m.tones.forEach(function (t) { TONE_TO_MOOD[t] = m.id; }); });
  var SYS_LABEL = { COC6: 'CoC6', COC7: 'CoC7', EMOKLORE: 'エモクロア', MADAMIS: 'マダミス', STORYPLAYING: 'ストプレ' };
  var SYS_COLOR = { CoC6: '#2f5f4a', CoC7: '#2c4f7c', 'エモクロア': '#7a4f86', 'マダミス': '#5a4a3a' };
  var LOST_ORDER = ['なし', '低', '中', '高', '確定'];
  var PAGE_SIZES = [25, 50, 100];
  var LS = 'scenarioFinder.v1';

  // ---------- 状態 ----------
  var all = [];
  var dataInfo = { label: '', sample: false };
  var store = load();
  var state = {
    nav: 'top',
    view: store.view || 'shelf',
    q: '',
    sort: 'rec',
    moods: new Set(),
    sel: {},
    priceLo: null,
    priceHi: null,
    hidePlayed: false,
    showR18: false,
    rel: { depth: null, stance: null, noRomance: false },
    page: 0,
    pageSize: 50,
    openFacets: {}
  };
  var heroTimer = null;

  function load() {
    try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try {
      localStorage.setItem(LS, JSON.stringify({ view: state.view, sideOff: !!store.sideOff, want: store.want || [], played: store.played || [] }));
    } catch (e) { /* 保存できない環境では無視 */ }
  }
  store.want = store.want || [];
  store.played = store.played || [];
  function has(list, id) { return list.indexOf(id) >= 0; }
  function toggleIn(name, id) {
    var l = store[name];
    var i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
    save();
    return i < 0;
  }

  // ---------- 便利関数 ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function yen(n) { return n === 0 ? '無料' : '¥' + Number(n).toLocaleString('ja-JP'); }
  function priceText(r) {
    if (r.priceMin == null) return '—';
    if (r.priceMax != null && r.priceMax !== r.priceMin) return yen(r.priceMin) + '〜' + yen(r.priceMax).replace('¥', '');
    return yen(r.priceMin);
  }
  function hoursText(r) {
    if (r.hMin == null) return '—';
    var f = function (h) { return (Math.round(h * 2) / 2).toString(); };
    var t = r.hMax != null && r.hMax !== r.hMin ? f(r.hMin) + '〜' + f(r.hMax) + '時間' : f(r.hMin) + '時間';
    return t + (r.hEst ? '?' : '');
  }
  function playersText(r) {
    if (r.kpless) return 'KPレス' + (r.pMin ? ' ' + rangeTxt(r.pMin, r.pMax) + '人' : '');
    if (r.pMin == null) return '—';
    if (r.pMax === 1) return 'タイマン' + (r.pEst ? '?' : '');
    return rangeTxt(r.pMin, r.pMax) + 'PL' + (r.pEst ? '?' : '');
  }
  function rangeTxt(a, b) { return b != null && b !== a ? a + '〜' + b : String(a); }
  function sysClass(s) { return s === 'CoC6' ? 't-coc6' : s === 'CoC7' ? 't-coc7' : 't-sys'; }
  function moodOf(id) { for (var i = 0; i < MOODS.length; i++) if (MOODS[i].id === id) return MOODS[i]; return null; }
  function primaryMood(r) {
    for (var i = 0; i < r.moods.length; i++) if (state.moods.has(r.moods[i])) return moodOf(r.moods[i]);
    return r.moods.length ? moodOf(r.moods[0]) : null;
  }
  function cardColor(r) {
    if (r.moods.length) return primaryMood(r).color;
    return SYS_COLOR[r.system] || '#4a4f58';
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function overlap(r, lo, hi) {
    if (r.hMin == null) return false;
    var max = r.hMax == null ? r.hMin : r.hMax;
    return r.hMin < hi && max >= lo;
  }
  function plays(r, n) {
    if (r.kpless || r.pMin == null) return false;
    var max = r.pMax == null ? r.pMin : r.pMax;
    return r.pMin <= n && max >= n;
  }

  // ---------- 正規化 ----------
  function fromCatalog(s) {
    var text = [s.title].concat(s.aliases || []).join(' ');
    var kpless = /KPレス|ＫＰレス|KPless/i.test(text);
    var hMin = s.duration && s.duration.min != null ? s.duration.min / 60 : null;
    var hMax = s.duration && s.duration.max != null ? s.duration.max / 60 : hMin;
    return {
      id: s.id,
      title: s.title,
      aliases: s.aliases || [],
      circle: s.circle && s.circle.name || '',
      writers: (s.writers || []).join('、'),
      site: s.source && s.source.site || '',
      url: s.source && s.source.url || '',
      cover: s.cover_url || '',
      system: SYS_LABEL[s.system] || s.system || '不明',
      pMin: s.players ? s.players.min : null,
      pMax: s.players ? s.players.max : null,
      pEst: !!(s.players && s.players.estimated),
      kpless: kpless,
      hMin: hMin,
      hMax: hMax,
      hEst: !!(s.duration && s.duration.estimated),
      priceMin: s.price ? s.price.min : null,
      priceMax: s.price ? s.price.max : null,
      ho: s.secret_ho === true ? 'あり' : s.secret_ho === false ? 'なし' : null,
      lost: null,
      cont: [],
      map: null,
      moods: [],
      tones: [],
      official: false,
      likes: s.likes || 0,
      recs: 0,
      first: s.first_seen_at || s.published_at || '',
      r18: false,
      collection: s.series || null,
      events: s.tags || [],
      rel: null
    };
  }
  // window.FINDER_DATA の各要素はこの形（足りない項目は空のまま扱う）
  function fromFinder(s) {
    var r = fromCatalog({ id: s.id, title: s.title, aliases: s.aliases, source: { site: s.site, url: s.url }, circle: { name: s.circle }, writers: s.writers ? [s.writers] : [] });
    Object.keys(s).forEach(function (k) { if (s[k] !== undefined) r[k] = s[k]; });
    r.system = SYS_LABEL[r.system] || r.system || '不明';
    r.tones = r.tones || [];
    if (!r.moods || !r.moods.length) {
      var ms = [];
      r.tones.forEach(function (t) { var m = TONE_TO_MOOD[t]; if (m && ms.indexOf(m) < 0) ms.push(m); });
      r.moods = ms;
    }
    r.cont = r.cont || [];
    r.events = r.events || [];
    return r;
  }

  function loadData() {
    if (Array.isArray(window.FINDER_DATA)) {
      dataInfo.label = window.FINDER_DATA_LABEL || '';
      return Promise.resolve(window.FINDER_DATA.map(fromFinder));
    }
    if (Array.isArray(window.FINDER_CATALOG)) {
      dataInfo.label = window.FINDER_DATA_LABEL || '公開カタログ';
      return Promise.resolve(window.FINDER_CATALOG.map(fromCatalog));
    }
    var base = '../../data/catalog/v1/';
    return fetch(base + 'manifest.json').then(function (r) { return r.json(); }).then(function (m) {
      dataInfo.label = '公開カタログ ' + (m.counts && m.counts.scenarios) + '件（' + String(m.generated_at || '').slice(0, 10) + '）';
      dataInfo.sample = !!m.sample;
      return Promise.all(m.shards.map(function (sh) {
        return fetch(base + sh.path).then(function (r) { return r.json(); });
      }));
    }).then(function (shards) {
      var out = [];
      shards.forEach(function (sh) { (sh.scenarios || []).forEach(function (s) { out.push(fromCatalog(s)); }); });
      return out;
    });
  }

  // ---------- 絞り込み定義 ----------
  function valuesOf(field) {
    var c = {};
    all.forEach(function (r) {
      var v = r[field];
      (Array.isArray(v) ? v : [v]).forEach(function (x) { if (x != null && x !== '') c[x] = (c[x] || 0) + 1; });
    });
    return c;
  }
  function dynOpts(field, order) {
    var c = valuesOf(field);
    var keys = Object.keys(c);
    if (order) keys.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    else keys.sort(function (a, b) { return c[b] - c[a]; });
    return keys.map(function (k) {
      return { v: k, label: k, test: function (r) { var x = r[field]; return Array.isArray(x) ? x.indexOf(k) >= 0 : x === k; } };
    });
  }
  var FACETS = [];
  function buildFacets() {
    FACETS = [
      { key: 'system', label: 'システム', open: true, opts: dynOpts('system') },
      { key: 'players', label: '人数', open: true, opts: [
        { v: 'kpless', label: 'KPレス', test: function (r) { return r.kpless; } },
        { v: '1', label: 'タイマン（PL1人）', test: function (r) { return plays(r, 1); } },
        { v: '2', label: '2PL', test: function (r) { return plays(r, 2); } },
        { v: '3', label: '3PL', test: function (r) { return plays(r, 3); } },
        { v: '4', label: '4PL以上', test: function (r) { return !r.kpless && r.pMin != null && (r.pMax == null ? r.pMin : r.pMax) >= 4; } }
      ] },
      { key: 'time', label: 'プレイ想定時間', open: true, opts: [
        { v: 'a', label: '〜2時間', test: function (r) { return r.hMin != null && r.hMin <= 2; } },
        { v: 'b', label: '2〜4時間', test: function (r) { return overlap(r, 2, 4.01); } },
        { v: 'c', label: '4〜8時間', test: function (r) { return overlap(r, 4, 8.01); } },
        { v: 'd', label: '8時間〜・複数日', test: function (r) { return r.hMin != null && (r.hMax == null ? r.hMin : r.hMax) >= 8; } }
      ] },
      { key: 'price', label: '価格', open: true, price: true, opts: [
        { v: 'free', label: '無料', test: function (r) { return r.priceMin === 0; } },
        { v: 'p1', label: '〜500円', test: function (r) { return r.priceMin > 0 && r.priceMin <= 500; } },
        { v: 'p2', label: '501〜999円', test: function (r) { return r.priceMin > 500 && r.priceMin < 1000; } },
        { v: 'p3', label: '1,000〜1,999円', test: function (r) { return r.priceMin >= 1000 && r.priceMin < 2000; } },
        { v: 'p4', label: '2,000円〜', test: function (r) { return r.priceMin >= 2000; } }
      ] },
      { key: 'lost', label: 'ロスト率', opts: dynOpts('lost', LOST_ORDER) },
      { key: 'cont', label: '新規・継続', opts: dynOpts('cont') },
      { key: 'ho', label: '秘匿HO', opts: dynOpts('ho', ['あり', 'なし']) },
      { key: 'map', label: '形式', opts: dynOpts('map') },
      { key: 'kind', label: '種類', opts: [
        { v: 'doujin', label: '同人', test: function (r) { return !r.official; } },
        { v: 'official', label: '公式', test: function (r) { return r.official; } }
      ] },
      { key: 'site', label: '掲載サイト', opts: dynOpts('site') }
    ];
    FACETS.forEach(function (f) {
      state.sel[f.key] = new Set();
      state.openFacets[f.key] = !!f.open && !matchMedia('(max-width: 760px)').matches;
    });
  }

  // ---------- 判定 ----------
  function navTest(r) {
    switch (state.nav) {
      case 'new': return newIds.has(r.id);
      case 'recs': return hasRecs ? r.recs > 0 : true;
      case 'events': return r.events.length > 0 || !!r.collection;
      case 'want': return has(store.want, r.id);
      case 'played': return has(store.played, r.id);
      default: return true;
    }
  }
  function baseTest(r, skipFacet, skipMood) {
    if (!state.showR18 && r.r18) return false;
    if (state.hidePlayed && state.nav !== 'played' && has(store.played, r.id)) return false;
    if (!navTest(r)) return false;
    if (state.q) {
      var hay = (r.title + ' ' + r.aliases.join(' ') + ' ' + r.circle + ' ' + r.writers + ' ' + (r.collection || '')).toLowerCase();
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0 && !wordAsFilter(r, words[i])) return false;
    }
    if (!skipMood && state.moods.size) {
      var ok = false;
      state.moods.forEach(function (m) { if (r.moods.indexOf(m) >= 0) ok = true; });
      if (!ok) return false;
    }
    if (state.rel.noRomance && r.moods.indexOf('romance') >= 0) return false;
    for (var k = 0; k < FACETS.length; k++) {
      var f = FACETS[k];
      if (f.key === skipFacet) continue;
      var s = state.sel[f.key];
      if (s.size) {
        var hit = false;
        for (var j = 0; j < f.opts.length; j++) if (s.has(f.opts[j].v) && f.opts[j].test(r)) { hit = true; break; }
        if (!hit) return false;
      }
      if (f.price && skipFacet !== 'price') {
        if (state.priceLo != null && (r.priceMin == null || r.priceMin < state.priceLo)) return false;
        if (state.priceHi != null && (r.priceMin == null || r.priceMin > state.priceHi)) return false;
      }
    }
    return true;
  }
  // 「タイマン」「KPレス」「無料」などはキーワードでも条件として効かせる
  function wordAsFilter(r, w) {
    if (w === 'タイマン') return plays(r, 1);
    if (w === 'kpレス' || w === 'kpless') return r.kpless;
    if (w === '無料') return r.priceMin === 0;
    if (w === '秘匿' || w === '秘匿ho') return r.ho === 'あり';
    var m = MOODS.filter(function (x) { return x.label.indexOf(w) >= 0; })[0];
    if (m) return r.moods.indexOf(m.id) >= 0;
    return false;
  }
  function sorted(list) {
    var a = list.slice();
    var by = {
      rec: function (x, y) { return score(y) - score(x); },
      new: function (x, y) { return (y.first || '').localeCompare(x.first || '') || y.likes - x.likes; },
      likes: function (x, y) { return y.likes - x.likes; },
      short: function (x, y) { return (x.hMin == null ? 999 : x.hMin) - (y.hMin == null ? 999 : y.hMin); },
      cheap: function (x, y) { return (x.priceMin == null ? 1e9 : x.priceMin) - (y.priceMin == null ? 1e9 : y.priceMin); }
    }[state.sort];
    return a.sort(by);
  }
  function score(r) { return r.recs * 500 + Math.log(1 + r.likes) * 100 + (newIds.has(r.id) ? 120 : 0); }

  var newIds = new Set();
  var hasRecs = false;
  function computeDerived() {
    var dates = all.map(function (r) { return r.first; }).filter(Boolean).sort();
    var last = dates[dates.length - 1];
    if (last) {
      var cut = new Date(last);
      cut.setDate(cut.getDate() - 14);
      var c = cut.toISOString().slice(0, 10);
      all.forEach(function (r) { if (r.first && r.first >= c) newIds.add(r.id); });
    }
    all.forEach(function (r) { if (r.isNew) newIds.add(r.id); });
    hasRecs = all.some(function (r) { return r.recs > 0; });
  }

  // ---------- サイドバー ----------
  var NAV_ICONS = {
    top: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    recs: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    new: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
    stats: '<path d="M5 20V11M12 20V5M19 20v-6M3 20h18"/>',
    want: '<path d="M5 4h4v16H5zM11 4h4v16h-4zM17 5.5l2.9.8-3.6 14.4-2.9-.8"/>',
    played: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'
  };
  function navIcon(id) { return '<svg class="ni" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + NAV_ICONS[id] + '</svg>'; }
  var NAV_MAIN = [
    { id: 'top', label: 'トップ', view: 'shelf' },
    { id: 'recs', label: 'みんなのおすすめ' },
    { id: 'new', label: '新着' },
    { id: 'events', label: '企画・イベント' },
    { id: 'table', label: '表で探す', view: 'table', nav: 'top' },
    { id: 'stats', label: '統計', view: 'stats', nav: 'top' }
  ];
  var NAV_MINE = [
    { id: 'want', label: 'マイ本棚（積み）' },
    { id: 'played', label: '通過済み' }
  ];
  function navCount(id) {
    if (id === 'new') return newIds.size;
    if (id === 'recs') return hasRecs ? all.filter(function (r) { return r.recs > 0; }).length : 'TOP';
    if (id === 'events') return all.filter(function (r) { return r.events.length || r.collection; }).length;
    if (id === 'want') return store.want.length;
    if (id === 'played') return store.played.length;
    if (id === 'stats') return '—';
    return all.length;
  }
  function currentNavId() {
    if (state.view === 'stats') return 'stats';
    if (state.nav === 'top' && state.view === 'table') return 'table';
    return state.nav;
  }
  function renderNav() {
    var cur = currentNavId();
    function html(items) {
      return items.map(function (n) {
        var c = navCount(n.id);
        return '<button type="button" class="nav' + (cur === n.id ? ' on' : '') + '" data-nav="' + n.id + '" title="' + esc(n.label) + '"' + (cur === n.id ? ' aria-current="page"' : '') + '>' +
          navIcon(n.id) + '<span class="nl">' + esc(n.label) + '</span><span class="cnt' + (c === 0 || c === '—' ? ' dim' : '') + '">' + esc(c) + '</span></button>';
      }).join('');
    }
    $('navMain').innerHTML = html(NAV_MAIN);
    $('navMine').innerHTML = html(NAV_MINE);
  }
  function goNav(id) {
    var n = NAV_MAIN.concat(NAV_MINE).filter(function (x) { return x.id === id; })[0];
    if (!n) return;
    if (n.view) state.view = n.view;
    else if (state.view === 'stats') state.view = 'shelf';
    state.nav = n.nav || n.id;
    if (id === 'recs' && !hasRecs) state.sort = 'likes';
    if (id === 'new') state.sort = 'new';
    $('sort').value = state.sort;
    state.page = 0;
    save();
    render();
    $('main').scrollTop = 0;
  }

  function renderFacets() {
    var out = FACETS.map(function (f) {
      var opts = f.opts.map(function (o) {
        var n = 0;
        for (var i = 0; i < all.length; i++) if (o.test(all[i]) && baseTest(all[i], f.key)) n++;
        return { o: o, n: n };
      });
      var total = f.opts.length;
      var on = state.sel[f.key].size + (f.price && (state.priceLo != null || state.priceHi != null) ? 1 : 0);
      var body;
      if (!total) {
        body = '<div class="facet-note">このデータにはまだ入っていない項目です。</div>';
      } else {
        body = opts.map(function (x) {
          var checked = state.sel[f.key].has(x.o.v);
          return '<label class="opt' + (x.n === 0 && !checked ? ' zero' : '') + '"><input type="checkbox" data-facet="' + f.key + '" value="' + esc(x.o.v) + '"' + (checked ? ' checked' : '') + '> ' + esc(x.o.label) + '<span class="n">(' + x.n + ')</span></label>';
        }).join('');
      }
      if (f.price) {
        body += '<div class="range"><span>¥</span><input type="number" min="0" step="100" id="pLo" aria-label="最低価格" placeholder="下限" value="' + (state.priceLo == null ? '' : state.priceLo) + '"><span>〜</span><input type="number" min="0" step="100" id="pHi" aria-label="最高価格" placeholder="上限" value="' + (state.priceHi == null ? '' : state.priceHi) + '"><button type="button" class="mini" id="pApply">適用</button></div>';
      }
      return '<details class="facet" data-key="' + f.key + '"' + (state.openFacets[f.key] ? ' open' : '') + '><summary>' + esc(f.label) + (on ? '<span class="on-n">' + on + '</span>' : '') + '</summary>' + body + '</details>';
    }).join('');
    $('facets').innerHTML = out;
  }

  // ---------- 上部 ----------
  function renderMoods() {
    var any = all.some(function (r) { return r.moods.length; });
    $('toneN').textContent = state.moods.size ? state.moods.size : '';
    $('moods').innerHTML = MOODS.map(function (m, idx) {
      var n = 0;
      if (any) for (var i = 0; i < all.length; i++) if (all[i].moods.indexOf(m.id) >= 0 && baseTest(all[i], null, true)) n++;
      var on = state.moods.has(m.id);
      return '<button type="button" style="--i:' + idx + '" class="pill' + (on ? ' on' : '') + '" data-mood="' + m.id + '" aria-pressed="' + on + '"' + (any ? '' : ' disabled title="このデータには雰囲気が入っていません"') + '>' + esc(m.label) + (any ? '<span class="n">' + n + '</span>' : '') + '</button>';
    }).join('');
  }
  function renderRel() {
    var anyRel = all.some(function (r) { return r.rel; });
    var dis = anyRel ? '' : ' disabled';
    function row(label, key, vals) {
      return '<div class="rel-row"><span>' + label + '</span>' + vals.map(function (v) {
        var on = state.rel[key] === v;
        return '<button type="button" class="pill' + (on ? ' on' : '') + '" data-rel="' + key + '" data-v="' + esc(v) + '"' + dis + '>' + esc(v) + '</button>';
      }).join('') + '</div>';
    }
    $('relBody').innerHTML =
      row('関係の深さ', 'depth', ['初対面OK', '友人・同僚', 'バディ', '唯一無二']) +
      row('PCの立ち位置', 'stance', ['助ける側', '助けられる側', '対等']) +
      '<div class="rel-row"><span>恋愛</span><label class="opt"><input type="checkbox" id="noRomance"' + (state.rel.noRomance ? ' checked' : '') + '> 恋愛なしで遊べるものだけ</label></div>' +
      (anyRel ? '' : '<div class="rel-note">関係性のデータはまだありません。今は「恋愛なしで遊べる」だけが雰囲気（恋愛）をもとに効きます。</div>');
  }
  function activeChips() {
    var chips = [];
    if (state.q) chips.push({ t: 'q', label: '「' + state.q + '」' });
    state.moods.forEach(function (m) { chips.push({ t: 'mood', v: m, label: moodOf(m).label }); });
    FACETS.forEach(function (f) {
      state.sel[f.key].forEach(function (v) {
        var o = f.opts.filter(function (x) { return x.v === v; })[0];
        chips.push({ t: 'facet', k: f.key, v: v, label: f.label + '：' + (o ? o.label : v) });
      });
    });
    if (state.priceLo != null || state.priceHi != null) chips.push({ t: 'price', label: '価格：' + (state.priceLo != null ? '¥' + state.priceLo : '') + '〜' + (state.priceHi != null ? '¥' + state.priceHi : '') });
    if (state.rel.noRomance) chips.push({ t: 'noRomance', label: '恋愛なし' });
    if (state.hidePlayed) chips.push({ t: 'hidePlayed', label: '通過済みを隠す' });
    return chips;
  }
  var chipsHtml = '', countText = '';
  function renderChips(n) {
    var navLabel = { recs: 'みんなのおすすめ', new: '新着', events: '企画・イベント', want: 'マイ本棚', played: '通過済み' }[state.nav];
    countText = (navLabel ? navLabel + '：' : '') + n.toLocaleString('ja-JP') + '件';
    $('count').textContent = countText;
    $('chips').innerHTML = chipsHtml = activeChips().map(function (c, i) {
      return '<button type="button" class="chip" data-chip="' + i + '">' + esc(c.label) + ' <b aria-hidden="true">×</b><span class="sr" style="position:absolute;left:-9999px">を外す</span></button>';
    }).join('');
  }
  function removeChip(i) {
    var c = activeChips()[i];
    if (!c) return;
    if (c.t === 'q') { state.q = ''; $('q').value = ''; }
    if (c.t === 'mood') state.moods.delete(c.v);
    if (c.t === 'facet') state.sel[c.k].delete(c.v);
    if (c.t === 'price') { state.priceLo = null; state.priceHi = null; }
    if (c.t === 'noRomance') state.rel.noRomance = false;
    if (c.t === 'hidePlayed') { state.hidePlayed = false; $('hidePlayed').checked = false; }
    state.page = 0;
    render();
  }

  // ---------- 棚 ----------
  function cardHtml(r, k) {
    var mood = r.moods.length ? primaryMood(r).label : r.system;
    var img = r.cover ? ' has-img" style="background-color:' + cardColor(r) + ';background-image:url(\'' + esc(r.cover) + '\')' : '" style="background:linear-gradient(160deg,' + cardColor(r) + ',' + cardColor(r) + 'cc)';
    var want = has(store.want, r.id), played = has(store.played, r.id);
    return '<div class="cell"><div class="card" data-card="' + esc(r.id) + '">' +
      '<button type="button" class="face front' + img + '" data-flip="' + esc(r.id) + '" aria-label="' + esc(r.title) + ' の裏面を見る">' +
        '<span class="k">' + esc(mood) + (newIds.has(r.id) ? '　NEW' : '') + '</span>' +
        '<span class="t">' + esc(r.title) + '</span>' +
        '<span class="m">' + esc(playersText(r)) + '・' + esc(hoursText(r)) + '</span>' +
      '</button>' +
      '<div class="face back">' +
        '<div class="bt">' + esc(r.title) + '</div>' +
        '<dl><dt>システム</dt><dd>' + esc(r.system) + '</dd><dt>人数</dt><dd>' + esc(playersText(r)) + '</dd><dt>時間</dt><dd>' + esc(hoursText(r)) + '</dd><dt>価格</dt><dd>' + esc(priceText(r)) + '</dd><dt>HO</dt><dd>' + esc(r.ho || '—') + '</dd></dl>' +
        '<div class="acts"><button type="button" class="mini solid" data-open="' + esc(r.id) + '">詳細</button>' +
        '<button type="button" class="mini' + (want ? ' on' : '') + '" data-want="' + esc(r.id) + '" aria-pressed="' + want + '">積み</button>' +
        '<button type="button" class="mini' + (played ? ' on' : '') + '" data-played="' + esc(r.id) + '" aria-pressed="' + played + '">通過</button>' +
        '<button type="button" class="mini" data-flip="' + esc(r.id) + '" aria-label="表に戻す">↺</button></div>' +
      '</div></div></div>';
  }
  function shelfRows(list) {
    var rows = [];
    var anyMood = list.some(function (r) { return r.moods.length; });
    if (anyMood) {
      MOODS.forEach(function (m) {
        var items = list.filter(function (r) { return r.moods.indexOf(m.id) >= 0; });
        if (items.length) rows.push({ label: m.label, color: m.color, items: items, apply: function () { state.moods = new Set([m.id]); } });
      });
    }
    var extra = [
      { label: 'タイマン', color: '#2c4f7c', f: 'players', v: '1' },
      { label: 'KPレス', color: '#7a4f86', f: 'players', v: 'kpless' },
      { label: '2PL', color: '#3c7a5a', f: 'players', v: '2' },
      { label: '2時間以内で遊べる', color: '#c27b2c', f: 'time', v: 'a' },
      { label: '無料で遊べる', color: '#6b2737', f: 'price', v: 'free' }
    ];
    extra.forEach(function (e) {
      var opt = FACETS.filter(function (f) { return f.key === e.f; })[0].opts.filter(function (o) { return o.v === e.v; })[0];
      var items = list.filter(opt.test);
      if (items.length) rows.push({ label: e.label, color: e.color, items: items, apply: function () { state.sel[e.f] = new Set([e.v]); } });
    });
    return rows;
  }
  var rowApply = [];
  function renderShelf(list) {
    var heroTitle = {
      top: '次の一本が、流れてくる。', recs: hasRecs ? 'みんなが推している作品' : 'BOOTHでいいねが多い作品',
      new: '最近見つかった作品', events: '企画・イベントの作品', want: 'マイ本棚（積み）', played: '通過済みの作品'
    }[state.nav] || '次の一本が、流れてくる。';
    if (!list.length) {
      $('view').innerHTML = '<div class="panel empty">' + (state.nav === 'want' ? 'まだ積んでいる作品がありません。カードを裏返して「積み」を押すと、ここに並びます。' : state.nav === 'played' ? 'まだ通過済みの作品がありません。カードを裏返して「通過」を押すと記録されます。' : state.nav === 'events' ? 'このデータには企画・イベントの情報がまだ入っていません。' : '条件に合う作品がありません。条件をいくつか外してみてください。') + '</div>';
      return;
    }
    var hero = list.slice(0, 14);
    var html = '<section class="panel hero" aria-label="おすすめの流れ">' +
      '<div class="hero-head"><h2>' + esc(heroTitle) + '</h2><span class="hero-sub">カードをクリックで裏返ります</span></div>' +
      '<div class="hero-win"><div class="hero-track" id="heroTrack">' + (hero.length >= 5 ? hero.concat(hero.slice(0, 6)) : hero).map(cardHtml).join('') + '</div></div></section>';
    rowApply = [];
    shelfRows(list).forEach(function (row, i) {
      var items = row.items.slice(0, 16);
      var move = items.length >= 6;
      var seq = move ? items.concat(items) : items;
      rowApply.push(row.apply);
      html += '<section aria-label="' + esc(row.label) + '"><div class="row-head"><span class="dot" style="background:' + row.color + '"></span>' + esc(row.label) + '<span class="n">' + row.items.length + '件</span>' +
        '<button type="button" class="link-btn more" data-row="' + i + '">表で全部見る</button></div>' +
        '<div class="shelf"><div class="track' + (move ? (i % 2 ? ' rev' : '') : ' still') + '" style="animation-duration:' + (items.length * 5) + 's">' + seq.map(cardHtml).join('') + '</div></div></section>';
    });
    $('view').innerHTML = html;
    startHero(hero.length);
  }
  function startHero(n) {
    clearInterval(heroTimer);
    if (n < 5 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var idx = 0;
    heroTimer = setInterval(function () {
      var tr = $('heroTrack');
      if (!tr) { clearInterval(heroTimer); return; }
      if (tr.matches(':hover') || tr.querySelector('.is-flipped') || tr.contains(document.activeElement)) return;
      idx++;
      tr.classList.remove('snap');
      tr.style.transform = 'translateX(' + (-idx * 206) + 'px)';
      if (idx >= n) {
        setTimeout(function () {
          tr.classList.add('snap');
          idx = 0;
          tr.style.transform = 'translateX(0)';
        }, 820);
      }
    }, 2600);
  }

    // ---------- 表 ----------
  function renderTable(list) {
    var pages = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.page >= pages) state.page = pages - 1;
    var start = state.page * state.pageSize;
    var rows = list.slice(start, start + state.pageSize);
    var head = '<tr><th style="width:34px"><span style="position:absolute;left:-9999px">積み</span></th><th style="width:30%">作品名</th><th style="width:100px">システム</th><th style="width:15%">形式・雰囲気</th><th style="width:110px">人数・継続</th><th style="width:96px">時間</th><th style="width:64px">ロスト</th><th style="width:96px">価格</th><th style="width:80px">' + (hasRecs ? 'おすすめ' : 'いいね') + '</th><th style="width:64px">HO</th></tr>';
    var body = rows.map(function (r) {
      var want = has(store.want, r.id);
      var tags = (r.map ? '<span class="tag t-plain">' + esc(r.map) + '</span> ' : '') + r.moods.map(function (m) { return '<span class="tag t-mood">' + esc(moodOf(m).label) + '</span>'; }).join(' ');
      return '<tr><td><button type="button" class="star' + (want ? ' on' : '') + '" data-want="' + esc(r.id) + '" aria-pressed="' + want + '" aria-label="' + esc(r.title) + ' を積みに入れる">' + (want ? '★' : '☆') + '</button></td>' +
        '<td><div class="tline">' + (newIds.has(r.id) ? '<span class="tag t-new">NEW</span>' : '') + (r.official ? '<span class="tag t-plain">公式</span>' : '') + (has(store.played, r.id) ? '<span class="tag t-plain">通過済み</span>' : '') +
          '<button type="button" class="rowbtn" data-open="' + esc(r.id) + '" title="' + esc(r.title) + '">' + esc(r.title) + '</button></div><div class="sub">' + esc(r.circle || '—') + '・' + esc(r.site) + '</div></td>' +
        '<td><span class="tag ' + sysClass(r.system) + '">' + esc(r.system) + '</span></td>' +
        '<td><div class="tagline">' + (tags || '<span class="sub">—</span>') + '</div></td>' +
        '<td>' + esc(playersText(r)) + (r.cont.length ? '<span class="sub">・' + esc(r.cont.join('・')) + '</span>' : '') + '</td>' +
        '<td>' + esc(hoursText(r)) + '</td>' +
        '<td>' + esc(r.lost || '—') + '</td>' +
        '<td>' + esc(priceText(r)) + '</td>' +
        '<td>' + (hasRecs ? r.recs : r.likes.toLocaleString('ja-JP')) + '</td>' +
        '<td>' + esc(r.ho || '—') + '</td></tr>';
    }).join('');
    var pager = '<div class="pager"><label>表示件数 <select id="pageSize">' + PAGE_SIZES.map(function (n) { return '<option' + (n === state.pageSize ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<span>' + (list.length ? start + 1 : 0) + '〜' + Math.min(list.length, start + state.pageSize) + ' / ' + list.length + '</span>' +
      '<button type="button" class="mini" id="prevPage"' + (state.page === 0 ? ' disabled' : '') + ' aria-label="前のページ">‹</button>' +
      '<select id="pageJump" aria-label="ページ">' + Array.from({ length: pages }, function (_, i) { return '<option value="' + i + '"' + (i === state.page ? ' selected' : '') + '>' + (i + 1) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="mini" id="nextPage"' + (state.page >= pages - 1 ? ' disabled' : '') + ' aria-label="次のページ">›</button></div>';
    $('view').innerHTML = '<section class="panel tablewrap"><div class="thead-bar"><strong>' + esc(countText) + '</strong><div class="chips">' + chipsHtml + '</div>' + pager + '</div><div class="tablescroll" id="tscroll">' +
      (list.length ? '<table class="tbl"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' : '<div class="empty">条件に合う作品がありません。</div>') +
      '</div></section>';
  }

  // ---------- 統計 ----------
  function renderStats(list) {
    function bars(title, opts) {
      var max = Math.max.apply(null, opts.map(function (o) { return o.n; }).concat([1]));
      return '<div class="stat-box"><h3>' + esc(title) + '</h3>' + opts.map(function (o) {
        return '<div class="bar"><span>' + esc(o.label) + '</span><i><b style="width:' + (o.n / max * 100) + '%"></b></i><span>' + o.n + '</span></div>';
      }).join('') + '</div>';
    }
    function facetBars(key) {
      var f = FACETS.filter(function (x) { return x.key === key; })[0];
      return bars(f.label, f.opts.map(function (o) { return { label: o.label, n: list.filter(o.test).length }; }));
    }
    var free = list.filter(function (r) { return r.priceMin === 0; }).length;
    var hrs = list.map(function (r) { return r.hMin; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
    var med = hrs.length ? hrs[Math.floor(hrs.length / 2)] : null;
    var html = '<section class="panel stats"><h2>統計</h2><div class="sub">いまの絞り込み条件に合う作品の傾向です。データ：' + esc(dataInfo.label) + '</div>' +
      '<div class="kpis"><div class="kpi"><b>' + list.length.toLocaleString('ja-JP') + '</b><span>作品</span></div>' +
      '<div class="kpi"><b>' + (list.length ? Math.round(free / list.length * 100) : 0) + '%</b><span>無料の割合</span></div>' +
      '<div class="kpi"><b>' + (med == null ? '—' : (Math.round(med * 2) / 2) + '時間') + '</b><span>想定時間（下限）の中央値</span></div>' +
      '<div class="kpi"><b>' + newIds.size + '</b><span>新着</span></div></div>' +
      '<div class="stats-grid">' + facetBars('system') + facetBars('players') + facetBars('time') + facetBars('price');
    if (all.some(function (r) { return r.moods.length; })) html += bars('雰囲気', MOODS.map(function (m) { return { label: m.label, n: list.filter(function (r) { return r.moods.indexOf(m.id) >= 0; }).length }; }));
    if (FACETS.filter(function (f) { return f.key === 'lost'; })[0].opts.length) html += facetBars('lost');
    if (FACETS.filter(function (f) { return f.key === 'map'; })[0].opts.length) html += facetBars('map');
    html += '</div></section>';
    $('view').innerHTML = html;
  }

  // ---------- 詳細 ----------
  var lastFocus = null;
  function openDetail(id) {
    var r = all.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    lastFocus = document.activeElement;
    var want = has(store.want, r.id), played = has(store.played, r.id);
    var p = $('detail');
    p.innerHTML = '<button type="button" class="mini d-close" id="dClose" aria-label="閉じる">×</button>' +
      '<div class="d-cover" style="background-color:' + cardColor(r) + (r.cover ? ';background-image:linear-gradient(#0000 40%,#000a),url(\'' + esc(r.cover) + '\')' : ';background-image:linear-gradient(160deg,' + cardColor(r) + ',' + cardColor(r) + 'aa)') + '">' + (r.cover ? '' : esc(r.title)) + '</div>' +
      '<div>' + (newIds.has(r.id) ? '<span class="tag t-new">NEW</span> ' : '') + '<span class="tag ' + sysClass(r.system) + '">' + esc(r.system) + '</span> ' + r.moods.map(function (m) { return '<span class="tag t-mood">' + esc(moodOf(m).label) + '</span>'; }).join(' ') + (r.r18 ? ' <span class="tag t-r18">R18</span>' : '') + '</div>' +
      '<h2 class="d-title" id="dTitle">' + esc(r.title) + '</h2>' +
      '<div class="sub">' + esc(r.circle || '') + (r.writers ? '（' + esc(r.writers) + '）' : '') + '</div>' +
      '<div class="d-acts"><button type="button" class="mini' + (want ? ' on' : '') + '" data-want="' + esc(r.id) + '" aria-pressed="' + want + '">' + (want ? '★ 積み中' : '☆ 積みに入れる') + '</button>' +
        '<button type="button" class="mini' + (played ? ' on' : '') + '" data-played="' + esc(r.id) + '" aria-pressed="' + played + '">' + (played ? '✓ 通過済み' : '通過済みにする') + '</button>' +
        (r.url ? '<a class="mini solid" style="display:inline-flex;align-items:center;text-decoration:none" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.site || '配布ページ') + 'で見る ↗</a>' : '') + '</div>' +
      '<dl class="d-grid">' +
        '<dt>人数</dt><dd>' + esc(playersText(r)) + '</dd>' +
        '<dt>プレイ時間</dt><dd>' + esc(hoursText(r)) + '</dd>' +
        '<dt>価格</dt><dd>' + esc(priceText(r)) + '</dd>' +
        '<dt>秘匿HO</dt><dd>' + esc(r.ho || '—') + '</dd>' +
        '<dt>ロスト率</dt><dd>' + esc(r.lost || '—') + '</dd>' +
        '<dt>新規・継続</dt><dd>' + esc(r.cont.join('・') || '—') + '</dd>' +
        '<dt>形式</dt><dd>' + esc(r.map || '—') + '</dd>' +
        (r.collection ? '<dt>収録</dt><dd>' + esc(r.collection) + '</dd>' : '') +
        '<dt>いいね</dt><dd>' + r.likes.toLocaleString('ja-JP') + '</dd>' +
        (r.first ? '<dt>掲載日</dt><dd>' + esc(r.first) + '</dd>' : '') +
      '</dl>' +
      (r.pEst || r.hEst ? '<div class="d-note">「?」が付いた値は、商品ページの記載から推定したものです。</div>' : '') +
      '<div class="d-note">内容のネタバレになる情報は載せていません。詳しくは配布ページをご確認ください。</div>';
    p.classList.add('open');
    p.setAttribute('aria-hidden', 'false');
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-labelledby', 'dTitle');
    $('veil').classList.add('open');
    setTimeout(function () { $('dClose').focus(); }, 50);
  }
  function closeDetail() {
    $('detail').classList.remove('open');
    $('detail').setAttribute('aria-hidden', 'true');
    $('veil').classList.remove('open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // ---------- 描画 ----------
  function render() {
    var ae = document.activeElement, refocus = null;
    if (ae && ae.closest && ae.closest('.side, .moods') && ae.matches('input[data-facet], [data-mood], [data-nav]')) {
      refocus = ae.hasAttribute('data-facet') ? 'input[data-facet="' + ae.getAttribute('data-facet') + '"][value="' + ae.value + '"]'
        : ae.hasAttribute('data-mood') ? '[data-mood="' + ae.getAttribute('data-mood') + '"]' : '[data-nav="' + ae.getAttribute('data-nav') + '"]';
    }
    renderInner();
    if (refocus) { var el = document.querySelector(refocus); if (el) el.focus({ preventScroll: true }); }
  }
  function renderInner() {
    var list = sorted(all.filter(function (r) { return baseTest(r); }));
    renderNav();
    renderFacets();
    renderMoods();
    renderChips(list.length);
    document.querySelectorAll('.seg-btn').forEach(function (b) {
      var on = b.getAttribute('data-view') === state.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    $('main').classList.toggle('fit', state.view === 'table');
    clearInterval(heroTimer);
    if (state.view === 'table') renderTable(list);
    else if (state.view === 'stats') renderStats(list);
    else renderShelf(list);
  }

  // ---------- イベント ----------
  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('button, [data-chip]');
      if (!t) return;
      if (t.hasAttribute('data-nav')) return goNav(t.getAttribute('data-nav'));
      if (t.hasAttribute('data-flip')) {
        var card = t.closest('.card');
        if (card) {
          var flip = !card.classList.contains('is-flipped');
          card.classList.toggle('is-flipped', flip);
          var focusTarget = flip ? card.querySelector('.back [data-open]') : card.querySelector('.front');
          if (focusTarget) setTimeout(function () { focusTarget.focus({ preventScroll: true }); }, 30);
        }
        return;
      }
      if (t.hasAttribute('data-open')) return openDetail(t.getAttribute('data-open'));
      if (t.hasAttribute('data-want')) {
        var w = toggleIn('want', t.getAttribute('data-want'));
        toast(w ? 'マイ本棚（積み）に入れました' : '積みから外しました');
        return refreshMarks();
      }
      if (t.hasAttribute('data-played')) {
        var p = toggleIn('played', t.getAttribute('data-played'));
        toast(p ? '通過済みにしました' : '通過済みを外しました');
        return refreshMarks();
      }
      if (t.hasAttribute('data-mood')) {
        var m = t.getAttribute('data-mood');
        if (state.moods.has(m)) state.moods.delete(m); else state.moods.add(m);
        state.page = 0;
        return render();
      }
      if (t.hasAttribute('data-rel')) {
        var k = t.getAttribute('data-rel');
        state.rel[k] = state.rel[k] === t.getAttribute('data-v') ? null : t.getAttribute('data-v');
        renderRel();
        return;
      }
      if (t.hasAttribute('data-chip')) return removeChip(+t.getAttribute('data-chip'));
      if (t.hasAttribute('data-row')) {
        var fn = rowApply[+t.getAttribute('data-row')];
        if (fn) fn();
        state.view = 'table';
        state.page = 0;
        render();
        $('main').scrollTop = 0;
        return;
      }
      if (t.hasAttribute('data-view')) {
        state.view = t.getAttribute('data-view');
        save();
        return render();
      }
      switch (t.id) {
        case 'toneBtn': return setTone(t.getAttribute('aria-expanded') !== 'true', true);
        case 'sideToggle': return setSide($('side').classList.contains('rail'));
        case 'veil': case 'dClose': return closeDetail();
        case 'loginBtn': return toast('試作ではログインは未実装です。記録はこのブラウザに保存されます。');
        case 'clearAll':
          state.moods.clear();
          FACETS.forEach(function (f) { state.sel[f.key].clear(); });
          state.priceLo = state.priceHi = null;
          state.q = ''; $('q').value = '';
          state.rel = { depth: null, stance: null, noRomance: false };
          state.hidePlayed = false; $('hidePlayed').checked = false;
          state.page = 0;
          renderRel();
          return render();
        case 'pApply':
          var lo = $('pLo').value, hi = $('pHi').value;
          state.priceLo = lo === '' ? null : +lo;
          state.priceHi = hi === '' ? null : +hi;
          state.page = 0;
          return render();
        case 'prevPage': state.page--; render(); $('tscroll').scrollTop = 0; return;
        case 'nextPage': state.page++; render(); $('tscroll').scrollTop = 0; return;
      }
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-facet')) {
        var s = state.sel[t.getAttribute('data-facet')];
        if (t.checked) s.add(t.value); else s.delete(t.value);
        state.page = 0;
        return render();
      }
      if (t.id === 'hidePlayed') { state.hidePlayed = t.checked; return render(); }
      if (t.id === 'showR18') { state.showR18 = t.checked; return render(); }
      if (t.id === 'noRomance') { state.rel.noRomance = t.checked; state.page = 0; return render(); }
      if (t.id === 'sort') { state.sort = t.value; state.page = 0; return render(); }
      if (t.id === 'pageSize') { state.pageSize = +t.value; state.page = 0; return render(); }
      if (t.id === 'pageJump') { state.page = +t.value; render(); $('tscroll').scrollTop = 0; }
    });
    document.addEventListener('toggle', function (e) {
      var d = e.target;
      if (d.classList && d.classList.contains('facet')) state.openFacets[d.getAttribute('data-key')] = d.open;
    }, true);
    var qTimer;
    $('q').addEventListener('input', function () {
      clearTimeout(qTimer);
      qTimer = setTimeout(function () { state.q = $('q').value.trim(); state.page = 0; render(); }, 180);
    });
    $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { state.q = $('q').value.trim(); render(); } });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('detail').classList.contains('open')) closeDetail();
      else if ($('relBox').open) { $('relBox').open = false; $('relBox').querySelector('summary').focus(); }
    });
    document.addEventListener('pointerdown', function (e) {
      if ($('relBox').open && !$('relBox').contains(e.target)) $('relBox').open = false;
    });
  }
  function setTone(open, focusFirst) {
    var tray = $('toneTray'), btn = $('toneBtn');
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? 'トーンのトレイを閉じる' : 'トーンで探す');
    tray.classList.toggle('open', open);
    document.querySelector('.moods').classList.toggle('tone-open', open);
    if (open) {
      tray.removeAttribute('inert');
      tray.classList.add('anim');
      clearTimeout(setTone.t);
      setTone.t = setTimeout(function () { tray.classList.remove('anim'); }, 900);
      if (focusFirst) { var f = tray.querySelector('.pill:not([disabled])'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 60); }
    } else {
      tray.setAttribute('inert', '');
    }
  }
  function setSide(open) {
    var side = $('side'), btn = $('sideToggle');
    document.querySelector('.shell').classList.toggle('side-off', !open);
    side.classList.toggle('rail', !open);
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? 'サイドバーを細くする' : 'サイドバーを広げる');
    store.sideOff = !open;
    save();
  }
  // 積み・通過の印だけ更新する（カードの裏返しを保ったまま）
  function refreshMarks() {
    document.querySelectorAll('[data-want]').forEach(function (b) {
      var on = has(store.want, b.getAttribute('data-want'));
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (b.classList.contains('star')) b.textContent = on ? '★' : '☆';
      else if (b.closest('.d-acts')) b.textContent = on ? '★ 積み中' : '☆ 積みに入れる';
    });
    document.querySelectorAll('[data-played]').forEach(function (b) {
      var on = has(store.played, b.getAttribute('data-played'));
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      if (b.closest('.d-acts')) b.textContent = on ? '✓ 通過済み' : '通過済みにする';
    });
    renderNav();
  }

  // ---------- 起動 ----------
  bind();
  $('view').innerHTML = '<div class="panel empty">読み込み中…</div>';
  loadData().then(function (rows) {
    all = rows;
    computeDerived();
    buildFacets();
    $('sort').value = state.sort;
    renderRel();
    if (store.sideOff) setSide(false);
    if (state.moods.size) setTone(true);
    render();
  }).catch(function (err) {
    $('view').innerHTML = '<div class="panel empty">データを読み込めませんでした。（' + esc(err && err.message) + '）</div>';
  });
})();
