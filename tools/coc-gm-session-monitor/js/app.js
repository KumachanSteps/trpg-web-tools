/*
 * CoC GMセッションモニター — 画面
 * 文字列は textContent で入れる（innerHTML に利用者のデータを入れない）。
 */
(function () {
  "use strict";

  var C = window.GMCore;
  var Store = window.GMStore;
  var Parser = window.ChatPaletteParser;
  var Schema = window.ChatPaletteSchema;
  var TABLES = { INITIAL_6E: Parser.INITIAL_6E, INITIAL_7E: Parser.INITIAL_7E, categorize: Parser.categorize };

  // スクロール中の要素にだけ一時的にスクロールバーを出す（CSS の .is-scrolling）
  (function () {
    var timers = typeof WeakMap === "function" ? new WeakMap() : null;
    document.addEventListener("scroll", function (e) {
      var t = e.target === document ? document.documentElement : e.target;
      if (!t || !t.classList || !timers) return;
      t.classList.add("is-scrolling");
      clearTimeout(timers.get(t));
      timers.set(t, setTimeout(function () { t.classList.remove("is-scrolling"); }, 900));
    }, { capture: true, passive: true });
  })();

  var REPORT_PENDING_IMPORT_KEY = "trpgWebTools.sessionReportGenerator.pendingImport";
  var SESSION_LOG_TRANSFER_KEY = "trpg-web-tools:session-log-transfer";
  var COLORS = ["#e9c46a", "#e07a6f", "#6fa8dc", "#8fc18f", "#c39bd3", "#f4a261", "#76c7c0", "#d4a5a5", "#b5b5b5", "#a3c4f3"];
  var STAT_LABELS = { hp: "HP", mp: "MP", san: "正気度", luck: "幸運" };
  var ROLE_LABELS = { PC: "PC", KPC: "KPC", NPC: "NPC", enemy: "敵対者" };
  var EDITION_LABELS = { "6e": "6版", "7e": "7版", pulp: "パルプ", unknown: "版不明" };

  var $ = function (id) { return document.getElementById(id); };
  var state;

  /* ---------- 小道具 ---------- */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === "text") node.textContent = v;
        else if (k === "class") node.className = v;
        else if (k === "style") node.setAttribute("style", v);
        else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), v);
        else if (k === "value") node.value = v;
        else if (k === "checked" || k === "disabled" || k === "selected" || k === "open") node[k] = !!v;
        else node.setAttribute(k, v === true ? "" : v);
      });
    }
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    });
    return node;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

  // 単色の線アイコン（文字色 currentColor を使うので色カードの上でも目立ちすぎない）
  var ICON_PATHS = {
    lock: ["M7 11V8a5 5 0 0 1 10 0v3", "M5 11h14v10H5z"],
    unlock: ["M7 11V8a5 5 0 0 1 9.6-2", "M5 11h14v10H5z"],
    search: ["M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z", "M15.5 15.5L20 20"]
  };
  function svgIcon(name) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", "18"); svg.setAttribute("height", "18");
    svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
    ICON_PATHS[name].forEach(function (d) { var path = document.createElementNS(NS, "path"); path.setAttribute("d", d); svg.appendChild(path); });
    return svg;
  }

  function toast(message, kind, action) {
    var t = el("div", { class: "toast " + (kind || ""), role: kind === "error" ? "alert" : "status" }, [el("span", { text: message })]);
    if (action) t.appendChild(el("button", { type: "button", class: "btn small", text: action.label, onclick: function () { action.run(); t.remove(); } }));
    t.appendChild(el("button", { type: "button", class: "toast-close", "aria-label": "閉じる", text: "×", onclick: function () { t.remove(); } }));
    $("toasts").appendChild(t);
    if (kind !== "error" && String(kind || "").indexOf("conflict") < 0) setTimeout(function () { t.remove(); }, action ? 9000 : 3600);
  }

  function copyText(text, label) {
    if (!text) { toast("コピーする内容がありません。", "warn"); return; }
    function fallback() {
      var ta = el("textarea", { value: text, style: "position:fixed;left:-9999px" });
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      toast(ok ? (label || "コピーしました") : "コピーできませんでした。手動で選択してください。", ok ? "" : "error");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(label || "コピーしました"); }, fallback);
    } else fallback();
  }

  var dialogResolve = null;
  var dialogReturnFocus = null;
  // actions: [{ label, value, kind }]。value が "cancel" のものは検証しない。
  function openDialog(title, body, actions, onSubmit) {
    var dlg = $("dialog");
    dialogReturnFocus = document.activeElement;
    $("dialogTitle").textContent = title;
    clear($("dialogBody")).appendChild(body);
    var box = clear($("dialogActions"));
    (actions || [{ label: "閉じる", value: "cancel" }]).forEach(function (a) {
      box.appendChild(el("button", { type: "submit", value: a.value, class: "btn " + (a.kind || (a.value === "cancel" ? "ghost" : "")), text: a.label, formnovalidate: a.value === "cancel" }));
    });
    return new Promise(function (resolve) {
      $("dialog").returnValue = "";
      dialogResolve = function (value) {
        if (onSubmit && value !== "cancel") {
          var err = onSubmit(value);
          if (err) { toast(err, "error"); return false; }
        }
        resolve(value);
        return true;
      };
      dlg.showModal();
    });
  }

  $("dialogForm").addEventListener("submit", function (e) {
    var value = e.submitter ? e.submitter.value : "cancel";
    if (dialogResolve && !dialogResolve(value)) { e.preventDefault(); return; }
  });
  // Enter での暗黙の送信は「先頭のボタン」（やめる／卓から外す 等）になるので止める
  $("dialogForm").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault();
  });
  $("dialog").addEventListener("close", function () {
    // 続けて別のダイアログを開いた場合は、そちらの待ち受けを消さない
    if ($("dialog").open) return;
    if (dialogResolve && $("dialog").returnValue === "") dialogResolve("cancel");
    dialogResolve = null;
    if (dialogReturnFocus && dialogReturnFocus.focus) dialogReturnFocus.focus();
  });

  function confirmDialog(title, message, okLabel, danger) {
    return openDialog(title, el("p", { text: message }), [
      { label: "やめる", value: "cancel" },
      { label: okLabel || "OK", value: "ok", kind: danger ? "danger-btn" : "" }
    ]).then(function (v) { return v === "ok"; });
  }

  function field(label, input, hint) {
    return el("label", { class: "field" }, [el("span", { text: label }), input, hint ? el("small", { class: "muted", text: hint }) : null]);
  }

  function numInput(value, attrs) {
    return el("input", Object.assign({ type: "number", value: value === null || value === undefined ? "" : String(value), inputmode: "numeric" }, attrs || {}));
  }

  function download(name, text) {
    var blob = new Blob([text], { type: "application/json" });
    var a = el("a", { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function pickJsonFile() {
    return new Promise(function (resolve) {
      var input = $("hiddenFile");
      input.value = "";
      input.onchange = function () {
        var f = input.files && input.files[0];
        if (!f) return resolve(null);
        if (f.size > 20 * 1024 * 1024) { toast("ファイルが大きすぎます（20MBまで）。", "error"); return resolve(null); }
        f.text().then(resolve, function () { toast("ファイルを読めませんでした。", "error"); resolve(null); });
      };
      input.click();
    });
  }

  /* ---------- 状態アクセス ---------- */

  function T() {
    return state.tables.find(function (t) { return t.id === state.currentTableId; }) || state.tables[0];
  }
  function charOf(p) { return state.characters[p.characterId]; }
  function visibleParticipants() { return T().participants.filter(function (p) { return p.visible !== false; }); }
  function isArchived() { return T().status === "archived"; }

  function displayName(p, mode) {
    var c = charOf(p);
    var name = (c && c.name) || "名称未設定";
    if (mode === "short") return name.split(/[\s　]+/)[0] || name;
    if (mode === "ho") return p.ho || name;
    return name;
  }

  function touch() {
    var t = T();
    t.updatedAt = Store.nowIso();
    Store.save();
  }

  /* ---------- 変動ログ / Undo ---------- */

  function fieldLabel(field) {
    return { hp: "HP", mp: "MP", san: "SAN", luck: "幸運", sanBaseline: "基準SAN", gameMinutes: "ゲーム内時間", mpFrac: "MP端数" }[field] || field;
  }

  function readField(p, field) {
    if (!p) return T()[field];
    return p.state[field];
  }
  function writeField(p, field, value) {
    if (!p) T()[field] = value;
    else p.state[field] = value;
  }

  function record(p, field, before, after, reason, groupId) {
    if (before === after) return;
    writeField(p, field, after);
    T().events.push({
      id: C.uid("ev"), groupId: groupId, at: Store.nowIso(), gameMinutes: T().gameMinutes,
      pid: p ? p.id : null, field: field, before: before, after: after, reason: reason || ""
    });
  }

  function undoLast() {
    if (isArchived()) { toast("アーカイブ中の卓は変更できません。", "warn"); return; }
    var t = T();
    for (var i = t.events.length - 1; i >= 0; i--) {
      var ev = t.events[i];
      if (ev.undone || ev.kind === "undo") continue;
      var gid = ev.groupId;
      var group = t.events.filter(function (e) { return e.groupId === gid && !e.undone && e.kind !== "undo"; });
      group.slice().reverse().forEach(function (e) {
        var p = e.pid ? t.participants.find(function (x) { return x.id === e.pid; }) : null;
        if (e.pid && !p) return;
        writeField(p, e.field, e.before);
        e.undone = true;
      });
      t.events.push({ id: C.uid("ev"), kind: "undo", of: gid, at: Store.nowIso(), gameMinutes: t.gameMinutes, reason: group[0] ? group[0].reason : "" });
      touch();
      renderAll();
      toast("取り消しました：" + (group[0] ? group[0].reason || fieldLabel(group[0].field) : ""));
      return;
    }
    toast("取り消せる操作がありません。", "warn");
  }

  function formatGameTime(min) {
    min = Math.round(min || 0);
    var d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    return (d ? d + "日" : "") + h + "時間" + (m ? m + "分" : "");
  }

  function renderLog() {
    var t = T();
    var list = clear($("logList"));
    var shown = t.events.filter(function (e) { return e.field !== "mpFrac"; });
    $("logCount").textContent = shown.length ? "（" + shown.length + "件）" : "";
    shown.slice(-200).reverse().forEach(function (e) {
      var time = new Date(e.at);
      var hhmm = isNaN(time) ? "" : String(time.getHours()).padStart(2, "0") + ":" + String(time.getMinutes()).padStart(2, "0");
      var text;
      if (e.kind === "undo") text = "取消：" + (e.reason || "");
      else {
        var p = e.pid ? t.participants.find(function (x) { return x.id === e.pid; }) : null;
        var who = e.pid ? (p ? displayName(p) : "（削除済み）") : "卓";
        var b = e.field === "gameMinutes" ? formatGameTime(e.before) : e.before;
        var a = e.field === "gameMinutes" ? formatGameTime(e.after) : e.after;
        text = who + "　" + fieldLabel(e.field) + " " + (b === null ? "—" : b) + " → " + (a === null ? "—" : a) + (e.reason ? "（" + e.reason + "）" : "");
      }
      list.appendChild(el("li", { class: e.undone ? "undone" : "" }, [
        el("span", { class: "log-time muted", text: hhmm + " / ゲーム内+" + formatGameTime(e.gameMinutes) }),
        el("span", { text: text })
      ]));
    });
    $("undoBtn").disabled = !t.events.some(function (e) { return !e.undone && e.kind !== "undo"; });
  }

  /* ---------- ステータス変更 ---------- */

  function maxOf(p, field) {
    var m = p.max || {};
    return field === "luck" ? null : (m[field] === undefined ? null : m[field]);
  }

  function changeStat(p, field, next, reason) {
    if (isArchived()) return;
    var before = p.state[field];
    next = C.toNum(next);
    if (next === null) { renderCards(); return; }
    next = Math.round(next);
    var max = maxOf(p, field);
    if (next < 0) { next = 0; toast(STAT_LABELS[field] + "は0未満にできません。", "warn"); }
    if (max !== null && next > max) { next = max; toast(STAT_LABELS[field] + "は最大値（" + max + "）までにしました。", "warn"); }
    if (before === next) { renderCards(); return; }
    var gid = C.uid("grp");
    record(p, field, before, next, reason, gid);
    if (field === "san" && C.isTempInsanityDrop(before, next, T().rules)) {
      toast(displayName(p) + "：1回で" + (before - next) + "減少。一時的狂気の目安です（判定はKP判断）。", "warn");
    }
    if (field === "san") {
      var info = C.sanInfo(p.state.sanBaseline, next, T().rules);
      var prev = C.sanInfo(p.state.sanBaseline, before, T().rules);
      if (info && info.reached && !(prev && prev.reached)) toast(displayName(p) + "：基準SANからの減少が" + info.lost + "。不定の狂気ラインです（判定はKP判断）。", "warn");
    }
    touch();
    renderCards(); renderLog(); renderAbility();
  }

  function updateBaseline(p, value, reason) {
    if (isArchived()) return;
    value = C.toNum(value);
    if (value === null) return;
    record(p, "sanBaseline", p.state.sanBaseline, Math.round(value), reason || "基準SAN更新", C.uid("grp"));
    touch();
    renderCards(); renderLog();
  }

  function advanceTime() {
    if (isArchived()) return;
    var hours = Number($("hoursInput").value);
    if (!isFinite(hours) || hours <= 0) { toast("経過時間は0より大きい数にしてください。", "warn"); return; }
    if (hours > 24 * 30) { toast("一度に進められるのは30日までです。", "warn"); return; }
    var t = T();
    var gid = C.uid("grp");
    var reason = "時間経過 " + hours + "時間";
    var summary = [];
    visibleParticipants().forEach(function (p) {
      var c = charOf(p);
      var pow = c && c.abilities ? C.toNum(c.abilities.POW) : null;
      var rate = C.mpRatePerHour(c ? c.edition : "unknown", pow, t.rules);
      if (rate !== null && p.state.mp !== null) {
        var r = C.advanceMp(p.state.mp, maxOf(p, "mp"), p.state.mpFrac || 0, rate, hours, t.rules);
        if (r.mp !== p.state.mp) summary.push(displayName(p, "short") + " MP+" + r.gained);
        record(p, "mp", p.state.mp, r.mp, reason, gid);
        record(p, "mpFrac", p.state.mpFrac || 0, r.frac, reason, gid);
      }
      if ($("advanceBaseline").checked && p.state.san !== null) record(p, "sanBaseline", p.state.sanBaseline, p.state.san, reason, gid);
    });
    record(null, "gameMinutes", t.gameMinutes || 0, (t.gameMinutes || 0) + Math.round(hours * 60), reason, gid);
    touch();
    renderAll();
    toast(reason + (summary.length ? "：" + summary.join("、") : "（MPの変化なし）"), "", { label: "取り消す", run: undoLast });
  }

  /* ---------- カード ---------- */

  function renderCards() {
    var t = T();
    var box = clear($("cards"));
    $("gameClock").textContent = "ゲーム内 経過 " + formatGameTime(t.gameMinutes);
    var vis = t.participants.filter(function (p) { return p.visible !== false; });
    var hidden = t.participants.filter(function (p) { return p.visible === false; });
    if (!t.participants.length) {
      box.appendChild(el("div", { class: "empty" }, [
        el("p", { text: "まだ探索者がいません。" }),
        el("button", { type: "button", class: "btn", text: "キャラクターを読み込む", onclick: function () { jump("importPanel"); } })
      ]));
    }
    vis.forEach(function (p, idx) { box.appendChild(card(p, idx, vis.length)); });
    if (hidden.length) {
      box.appendChild(el("div", { class: "hidden-list muted" }, [el("span", { text: "非表示：" })].concat(hidden.map(function (p) {
        return el("button", { type: "button", class: "chip", text: displayName(p) + "（表示する）", onclick: function () { p.visible = true; touch(); renderAll(); } });
      }))));
    }
    fitNames();
    var pcCount = t.participants.length;
    $("removeAllBtn").hidden = !pcCount || isArchived();
    $("navImport").textContent = "読込 " + pcCount + "/" + (t.slots || pcCount);
    $("importSummary").textContent = pcCount + "人登録 / 予定" + (t.slots || "—") + "人";
  }

  // カードの名前を1行に収める：18px から 12px まで縮め、それでも入らなければ省略記号（全文は title）
  var NAME_MAX = 18, NAME_MIN = 12;
  function fitNames() {
    document.querySelectorAll("#cards .name").forEach(function (node) {
      var size = NAME_MAX;
      node.style.fontSize = size + "px";
      while (size > NAME_MIN && node.scrollWidth > node.clientWidth + 1) {
        size -= 0.5;
        node.style.fontSize = size + "px";
      }
    });
  }
  var fitTimer = null;
  window.addEventListener("resize", function () {
    if (fitTimer) cancelAnimationFrame(fitTimer);
    fitTimer = requestAnimationFrame(fitNames);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNames);

  function statBox(p, field, si) {
    var warn = si && si.reached ? si : null;
    var max = maxOf(p, field);
    var cur = p.state[field];
    var input = numInput(cur, { class: "stat-input", "aria-label": displayName(p) + "の" + STAT_LABELS[field], min: 0 });
    input.addEventListener("change", function () { changeStat(p, field, input.value, "直接入力"); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") input.blur(); });
    var low = max && cur !== null && cur <= max / 4;
    var maxText = max === null ? (field === "luck" ? (p.luckStart !== undefined && p.luckStart !== null ? p.luckStart : "—") : "—") : max;
    return el("div", { class: "stat" + (low ? " low" : "") + (warn ? " warn" : ""), title: warn ? "不定ライン：SAN" + warn.line + "以下（" + warn.threshold + "減少）" : "" }, [
      el("div", { class: "stat-label" }, [warn ? el("span", { class: "warn-mark", text: "⚠" }) : null, STAT_SHORT[field] || STAT_LABELS[field], el("span", { class: "stat-max", text: "/" + maxText })]),
      el("div", { class: "stat-value" }, [
        el("button", { type: "button", class: "stat-step", text: "−", "aria-label": STAT_LABELS[field] + "を1減らす", onclick: function () { changeStat(p, field, (cur || 0) - 1, "−1"); } }),
        input,
        el("button", { type: "button", class: "stat-step", text: "+", "aria-label": STAT_LABELS[field] + "を1増やす", onclick: function () { changeStat(p, field, (cur || 0) + 1, "+1"); } })
      ]),
      si ? el("div", { class: "stat-foot", title: "基準SAN " + p.state.sanBaseline + " から " + si.threshold + " 減ると不定" }, [
        el("span", { text: "基準 " + p.state.sanBaseline }),
        el("span", { class: warn ? "warn-mark" : "", text: "不定 " + si.line })
      ]) : null
    ]);
  }
  var STAT_SHORT = { hp: "HP", mp: "MP", san: "SAN", luck: "幸運" };

  // 探索者を卓から外す（キャラクターの原本は、他の卓で使っていなければ消す。変動ログは残す）
  function removeParticipants(list) {
    var t = T();
    t.participants = t.participants.filter(function (x) { return list.indexOf(x) < 0; });
    list.forEach(function (p) {
      var stillUsed = state.tables.some(function (tb) { return tb.participants.some(function (x) { return x.characterId === p.characterId; }); });
      if (!stillUsed) delete state.characters[p.characterId];
    });
    touch(); renderAll();
  }
  function askRemoveParticipants(list) {
    if (!list.length) return;
    var msg = list.length === 1
      ? "「" + displayName(list[0]) + "」をこの卓から外します。変動ログは残ります。キャラクターの原本は他の卓で使っていなければ消えます。"
      : "この卓の探索者 " + list.length + "人をすべて外します。変動ログは残ります。キャラクターの原本は他の卓で使っていなければ消えます。";
    confirmDialog(list.length === 1 ? "卓から外す" : "探索者をすべて外す", msg, list.length === 1 ? "外す" : "すべて外す", true).then(function (ok) { if (ok) removeParticipants(list); });
  }

  function card(p, idx, count) {
    var t = T();
    var c = charOf(p);
    var d = t.display;
    var stats = ["hp", "mp", "san", "luck"].filter(function (f) { return d[f]; });
    var san = C.sanInfo(p.state.sanBaseline, p.state.san, t.rules);
    return el("article", { class: "card" + (san && san.reached ? " reached" : ""), style: "--pc:" + (p.color || "#888") }, [
      el("header", { class: "card-head" }, [
        el("span", { class: "swatch", "aria-hidden": "true" }),
        el("div", { class: "card-name" }, [
          c.ruby ? el("div", { class: "ruby", text: c.ruby }) : null,
          el("div", { class: "name", title: c.name || "", text: c.name || "名称未設定" })
        ]),
        el("div", { class: "card-tools" }, [
          c.sourceUrl && /^https:\/\//.test(c.sourceUrl) ? el("a", { class: "icon-btn", href: c.sourceUrl, target: "_blank", rel: "noopener noreferrer", title: "キャラシを開く", "aria-label": "キャラシを開く", text: "↗" }) : null,
          el("button", { type: "button", class: "icon-btn koma-btn", title: "コマとチャットパレット（ココフォリア用。チャパレ整形ツールと同じ整理つき）", "aria-label": displayName(p) + "のコマを作る", text: "駒", onclick: function () { komaDialog(p); } }),
          el("button", { type: "button", class: "icon-btn", title: "設定", "aria-label": displayName(p) + "の設定", text: "⚙", onclick: function () { openParticipantSettings(p); } }),
          el("button", { type: "button", class: "icon-btn card-del", title: "卓から外す", "aria-label": displayName(p) + "を卓から外す", text: "✕", onclick: function () { askRemoveParticipants([p]); } })
        ])
      ]),
      el("div", { class: "card-meta" }, [
        el("span", { class: "chip ed", text: EDITION_LABELS[c.edition] || "版不明" }),
        el("span", { class: "ho-slot" + (p.ho ? " chip" : ""), title: p.ho ? "HO" : "", text: p.ho || "" }),
        p.role !== "PC" ? el("span", { class: "chip", text: ROLE_LABELS[p.role] || p.role }) : null,
        el("span", { class: "nowrap pl-slot", title: p.pl ? "PL " + p.pl : "" }, [el("span", { class: "muted", text: "PL " }), el("span", { class: p.pl ? "" : "muted", text: p.pl || "未入力" })]),
        count > 1 ? el("span", { class: "order-tools" }, [
          el("button", { type: "button", class: "icon-btn", title: "前へ", "aria-label": "前へ移動", disabled: idx === 0, text: "←", onclick: function () { move(p, -1); } }),
          el("button", { type: "button", class: "icon-btn", title: "後ろへ", "aria-label": "後ろへ移動", disabled: idx === count - 1, text: "→", onclick: function () { move(p, 1); } })
        ]) : null
      ]),
      stats.length ? el("div", { class: "stats", style: "grid-template-columns:repeat(" + Math.min(stats.length, 2) + ",minmax(0,1fr))" }, stats.map(function (f) { return statBox(p, f, f === "san" ? san : null); })) : null,
      (function () {
        var mb = C.investigatorMoveBuild(c.abilities, c.edition), boxes = [];
        if (mb.mov !== null) boxes.push(el("div", { class: "stat stat-sub", title: "1ラウンドに MOV×5 m（" + mb.mov * 5 + "m）移動できる" }, [el("span", { class: "stat-label", text: "MOV" }), el("span", { class: "stat-sub-val", text: String(mb.mov) })]));
        if (mb.build !== null) boxes.push(el("div", { class: "stat stat-sub" }, [el("span", { class: "stat-label", text: "ビルド" }), el("span", { class: "stat-sub-val", text: String(mb.build) })]));
        return boxes.length ? el("div", { class: "stats stats-sub", style: "grid-template-columns:repeat(" + boxes.length + ",minmax(0,1fr))" }, boxes) : null;
      })(),
      (function () {
        var ab = c.abilities || {};
        var cells = C.ABILITY_KEYS.filter(function (k) { return ab[k] !== undefined && ab[k] !== null && ab[k] !== ""; });
        return cells.length ? el("div", { class: "ab-row" }, C.ABILITY_KEYS.map(function (k) {
          var v = ab[k];
          return el("div", { class: "ab-cell" }, [el("span", { class: "ab-k", text: k }), el("span", { class: "ab-v", text: v === undefined || v === null || v === "" ? "—" : String(v) })]);
        })) : null;
      })()
    ]);
  }

  function move(p, dir) {
    var list = T().participants;
    var vis = list.filter(function (x) { return x.visible !== false; });
    var i = vis.indexOf(p), j = i + dir;
    if (j < 0 || j >= vis.length) return;
    var a = list.indexOf(vis[i]), b = list.indexOf(vis[j]);
    list[a] = vis[j]; list[b] = vis[i];
    touch(); renderAll();
  }

  /* ---------- キャラクター取込 ---------- */

  var pendingImports = [];

  function characterFromBuilt(b, raw, edition) {
    var t = Store.nowIso();
    var c = {
      id: C.uid("urn:trpg-data:character"),
      createdAt: t, updatedAt: t, revision: 1,
      provenance: [{ source: b.meta.service || "manual", recordedAt: t }],
      edition: edition || b.meta.edition || "unknown",
      editionSource: edition && edition !== b.meta.edition ? "manual" : b.meta.editionSource,
      name: b.meta.name || "",
      ruby: b.meta.ruby || "",
      occupation: b.meta.occupation || "",
      service: b.meta.service || "unknown",
      sourceUrl: b.meta.sourceUrl || "",
      abilities: Object.assign({}, b.abilities),
      derived: JSON.parse(JSON.stringify(b.derived || {})),
      skills: (b.skills || []).map(function (s) { return { name: s.name, value: s.value, valueToken: s.valueToken, category: s.category }; }),
      raw: raw || ""
    };
    c.luck = C.resolveLuck(c);
    return c;
  }

  function participantFor(c, role) {
    var t = T();
    var d = c.derived || {};
    function v(k) { return d[k] && d[k].value !== undefined ? C.toNum(d[k].value) : null; }
    function m(k) { return d[k] && d[k].max !== undefined ? C.toNum(d[k].max) : v(k); }
    var used = t.participants.map(function (p) { return p.color; });
    var color = COLORS.find(function (x) { return used.indexOf(x) < 0; }) || COLORS[t.participants.length % COLORS.length];
    return {
      id: C.uid("pt"),
      characterId: c.id,
      role: role || "PC",
      pl: "", ho: "",
      color: color,
      visible: true,
      max: { hp: m("HP"), mp: m("MP"), san: m("SAN") },
      luckStart: c.luck ? c.luck.value : null,
      state: { hp: v("HP"), mp: v("MP"), san: v("SAN"), luck: c.luck ? c.luck.value : null, sanBaseline: v("SAN"), mpFrac: 0 }
    };
  }

  function previewImport() {
    var text = $("importText").value;
    var chunks = C.splitImportChunks(text);
    if (!chunks.length) { $("importStatus").textContent = "貼り付けた内容がありません。"; return; }
    if (text.length > 5 * 1024 * 1024) { $("importStatus").textContent = "大きすぎます（5MBまで）。"; return; }
    pendingImports = chunks.map(function (raw) {
      var b;
      try { b = Schema.buildCharacter(raw); } catch (e) { return { raw: raw, error: "読み取れませんでした：" + e.message }; }
      var existing = null;
      if (b.meta.sourceUrl) {
        existing = T().participants.find(function (p) { var c = charOf(p); return c && c.sourceUrl === b.meta.sourceUrl; }) || null;
      }
      return { raw: raw, built: b, name: b.meta.name || "", edition: b.meta.edition, role: "PC", include: true, mode: existing ? "update" : "add", existing: existing };
    });
    renderImportPreview();
  }

  function renderImportPreview() {
    var box = clear($("importPreview"));
    if (!pendingImports.length) return;
    var list = el("div", { class: "import-list" });
    pendingImports.forEach(function (item) {
      if (item.error) { list.appendChild(el("div", { class: "import-item error", text: item.error })); return; }
      var b = item.built;
      var nameIn = el("input", { type: "text", value: item.name, "aria-label": "名前" });
      nameIn.addEventListener("input", function () { item.name = nameIn.value; });
      var edSel = el("select", { "aria-label": "版" }, ["6e", "7e", "unknown"].map(function (e) { return el("option", { value: e, text: EDITION_LABELS[e], selected: item.edition === e }); }));
      edSel.addEventListener("change", function () { item.edition = edSel.value; });
      var roleSel = el("select", { "aria-label": "役割" }, Object.keys(ROLE_LABELS).map(function (r) { return el("option", { value: r, text: ROLE_LABELS[r], selected: item.role === r }); }));
      roleSel.addEventListener("change", function () { item.role = roleSel.value; });
      var inc = el("input", { type: "checkbox", checked: item.include, "aria-label": "登録する" });
      inc.addEventListener("change", function () { item.include = inc.checked; });
      var modeSel = null;
      if (item.existing) {
        modeSel = el("select", { "aria-label": "登録方法" }, [
          el("option", { value: "update", text: "既存の「" + displayName(item.existing) + "」を更新（卓内の現在値は保持）", selected: item.mode === "update" }),
          el("option", { value: "add", text: "別のキャラとして追加", selected: item.mode === "add" })
        ]);
        modeSel.addEventListener("change", function () { item.mode = modeSel.value; });
      }
      var warn = (b.meta.warnings || []).map(function (w) { return w.detail; });
      if (b.meta.edition === "unknown") warn.push("版を判定できませんでした。手動で選んでください。");
      list.appendChild(el("div", { class: "import-item" }, [
        el("div", { class: "row gap wrap" }, [inc, nameIn, edSel, roleSel]),
        el("div", { class: "muted small", text: [
          "入力元：" + (b.meta.service || "不明"),
          "版判定：" + (b.meta.editionSource || "—"),
          "能力値 " + b.counts.abilities + "/8",
          "技能 " + b.counts.skills,
          b.derived.HP ? "HP " + b.derived.HP.value : "HP ?",
          b.derived.MP ? "MP " + b.derived.MP.value : "MP ?",
          b.derived.SAN ? "SAN " + b.derived.SAN.value + "/" + b.derived.SAN.max : "SAN ?"
        ].join("　") }),
        modeSel,
        warn.length ? el("ul", { class: "warn-list" }, warn.map(function (w) { return el("li", { text: w }); })) : null
      ]));
    });
    box.appendChild(list);
    box.appendChild(el("div", { class: "row gap" }, [
      el("button", { type: "button", class: "btn", text: "登録する", onclick: commitImport }),
      el("button", { type: "button", class: "btn ghost", text: "やめる", onclick: function () { pendingImports = []; renderImportPreview(); } })
    ]));
  }

  function commitImport() {
    if (isArchived()) return;
    var t = T();
    // 念のため、更新対象が今の卓の参加者かを確かめる
    pendingImports.forEach(function (item) {
      if (item.existing && t.participants.indexOf(item.existing) < 0) { item.existing = null; item.mode = "add"; }
    });
    var added = 0, updated = 0;
    pendingImports.forEach(function (item) {
      if (item.error || !item.include) return;
      var c = characterFromBuilt(item.built, item.raw, item.edition);
      c.name = item.name.trim() || c.name || "名称未設定";
      if (item.existing && item.mode === "update") {
        var old = charOf(item.existing);
        reimportInto(item.existing, old, c, true);
        updated++;
        return;
      }
      state.characters[c.id] = c;
      t.participants.push(participantFor(c, item.role));
      added++;
    });
    pendingImports = [];
    $("importText").value = "";
    if (added || updated) $("importDetails").open = false;
    renderImportPreview();
    $("importStatus").textContent = "";
    touch();
    renderAll();
    toast("登録 " + added + "件" + (updated ? "、更新 " + updated + "件" : ""));
  }

  // シート由来の値だけを更新する。keepState=false なら卓内の現在値もシートの値に戻す。
  function reimportInto(p, oldChar, fresh, keepState) {
    ["edition", "editionSource", "name", "ruby", "occupation", "service", "sourceUrl", "abilities", "derived", "skills", "raw", "luck"].forEach(function (k) {
      oldChar[k] = fresh[k];
    });
    oldChar.updatedAt = Store.nowIso();
    oldChar.revision = (oldChar.revision || 1) + 1;
    var fp = participantFor(oldChar, p.role);
    p.max = fp.max;
    if (!keepState) {
      var gid = C.uid("grp");
      ["hp", "mp", "san", "luck", "sanBaseline"].forEach(function (f) { record(p, f, p.state[f], fp.state[f], "再取込", gid); });
      p.luckStart = fp.luckStart;
    }
  }

  function manualAdd() {
    if (isArchived()) return;
    var name = el("input", { type: "text", required: true });
    var ed = el("select", null, [el("option", { value: "6e", text: "6版" }), el("option", { value: "7e", text: "7版" })]);
    var role = el("select", null, Object.keys(ROLE_LABELS).map(function (r) { return el("option", { value: r, text: ROLE_LABELS[r] }); }));
    var ab = {};
    var grid = el("div", { class: "grid4" }, C.ABILITY_KEYS.map(function (k) { ab[k] = numInput(null, { min: 0 }); return field(k, ab[k]); }));
    var hp = numInput(null, { min: 0 }), mp = numInput(null, { min: 0 }), san = numInput(null, { min: 0 }), sanMax = numInput(null, { min: 0 });
    var body = el("div", null, [
      el("div", { class: "grid3" }, [field("名前", name), field("版", ed), field("役割", role)]),
      el("h3", { class: "sub-title", text: "能力値（空欄は不明として扱います）" }), grid,
      el("div", { class: "grid4" }, [field("HP", hp), field("MP", mp), field("SAN", san), field("SAN最大", sanMax)])
    ]);
    openDialog("手入力で追加", body, [{ label: "やめる", value: "cancel" }, { label: "追加", value: "ok" }], function () {
      if (!name.value.trim()) return "名前を入れてください。";
      return null;
    }).then(function (v) {
      if (v !== "ok") return;
      var abilities = {};
      C.ABILITY_KEYS.forEach(function (k) { abilities[k] = C.toNum(ab[k].value); });
      function st(a, b) { var x = C.toNum(a.value); var y = b ? C.toNum(b.value) : null; return x === null ? null : { value: x, max: y === null ? x : y }; }
      var built = { meta: { service: "manual", edition: ed.value, editionSource: "manual", name: name.value.trim() }, abilities: abilities, derived: { HP: st(hp), MP: st(mp), SAN: st(san, sanMax), DB: null }, skills: [] };
      var c = characterFromBuilt(built, "", ed.value);
      state.characters[c.id] = c;
      T().participants.push(participantFor(c, role.value));
      touch(); renderAll();
      toast("「" + c.name + "」を追加しました。");
    });
  }

  function openParticipantSettings(p) {
    var c = charOf(p);
    var name = el("input", { type: "text", value: c.name });
    var ruby = el("input", { type: "text", value: c.ruby || "" });
    var pl = el("input", { type: "text", value: p.pl || "" });
    var ho = el("input", { type: "text", value: p.ho || "" });
    var role = el("select", null, Object.keys(ROLE_LABELS).map(function (r) { return el("option", { value: r, text: ROLE_LABELS[r], selected: p.role === r }); }));
    var ed = el("select", null, ["6e", "7e", "unknown"].map(function (e) { return el("option", { value: e, text: EDITION_LABELS[e], selected: c.edition === e }); }));
    var color = el("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#888888" });
    var url = el("input", { type: "url", value: c.sourceUrl || "", placeholder: "https://" });
    var visible = el("input", { type: "checkbox", checked: p.visible !== false });
    var maxHp = numInput(p.max.hp, { min: 0 }), maxMp = numInput(p.max.mp, { min: 0 }), maxSan = numInput(p.max.san, { min: 0, max: 99 });
    var ab = {};
    var abGrid = el("div", { class: "grid4" }, C.ABILITY_KEYS.map(function (k) { ab[k] = numInput(c.abilities ? c.abilities[k] : null, { min: 0 }); return field(k, ab[k]); }));
    var reText = el("textarea", { rows: 3, placeholder: "新しい駒JSON / 保管所テキストを貼ると再取込します" });
    var keep = el("input", { type: "checkbox", checked: true });
    var usedIn = state.tables.filter(function (t) { return t.participants.some(function (x) { return x.characterId === c.id; }); }).length;
    var tr = T().rules;
    var baseline = numInput(p.state.sanBaseline, { min: 0, max: 99 });
    var sanNow = C.sanInfo(p.state.sanBaseline, p.state.san, tr);
    var mpRate = C.mpRatePerHour(c.edition, c.abilities ? C.toNum(c.abilities.POW) : null, tr);
    var sanBox = el("div", null, [
      el("div", { class: "baseline" }, [
        field("基準SAN", baseline),
        el("button", { type: "button", class: "btn small ghost", text: "現在のSAN（" + (p.state.san === null || p.state.san === undefined ? "—" : p.state.san) + "）にする", onclick: function () { baseline.value = p.state.san; } })
      ]),
      el("p", { class: "hint" + (sanNow && sanNow.reached ? " warn-line" : "") }, [
        sanNow ? "SAN" + sanNow.line + "以下（" + sanNow.threshold + "減少）で不定" + (sanNow.reached ? "　⚠ ライン到達・KP判断" : "") : "基準SANが未設定です",
        "　／　",
        mpRate !== null ? "MP回復 " + Math.round(mpRate * 100) / 100 + "/時" : "版が不明のためMP回復は計算しません"
      ])
    ]);

    var body = el("div", null, [
      el("div", { class: "grid3" }, [field("名前", name), field("ふりがな", ruby), field("版", ed)]),
      el("div", { class: "grid3" }, [field("PL名", pl), field("HO", ho), field("役割", role)]),
      el("div", { class: "grid3" }, [field("色", color), field("キャラシURL", url), el("label", { class: "check" }, [visible, " カードを表示"])]),
      el("h3", { class: "sub-title", text: "正気度・MP回復" }), sanBox,
      el("h3", { class: "sub-title", text: "この卓での最大値" }),
      el("div", { class: "grid3" }, [field("HP最大", maxHp), field("MP最大", maxMp), field("SAN最大", maxSan)]),
      el("h3", { class: "sub-title", text: "能力値（シートの値）" }), abGrid,
      usedIn > 1 ? el("p", { class: "hint", text: "名前・版・能力値は、このキャラを入れている他の卓（" + (usedIn - 1) + "卓）にも反映されます。HP/SAN等の現在値は卓ごとです。" }) : null,
      el("details", { class: "inner" }, [
        el("summary", { text: "再取込" }), reText,
        el("label", { class: "check" }, [keep, " 卓内の現在値（HP・MP・SAN・幸運・基準SAN）を保持する"])
      ])
    ]);
    openDialog(displayName(p) + " の設定", body, [
      { label: "卓から外す", value: "remove", kind: "danger-btn" },
      { label: "やめる", value: "cancel" },
      { label: "保存", value: "ok" }
    ], function (v) {
      if (v === "ok" && url.value && !/^https:\/\//.test(url.value.trim())) return "URLは https:// で始まるものだけ使えます。";
      return null;
    }).then(function (v) {
      if (v === "remove") {
        askRemoveParticipants([p]);
        return;
      }
      if (v !== "ok") return;
      c.name = name.value.trim() || c.name;
      c.ruby = ruby.value.trim();
      if (c.edition !== ed.value) { c.edition = ed.value; c.editionSource = "manual"; }
      c.sourceUrl = url.value.trim();
      C.ABILITY_KEYS.forEach(function (k) { c.abilities[k] = C.toNum(ab[k].value); });
      c.luck = C.resolveLuck(c);
      c.updatedAt = Store.nowIso();
      p.pl = pl.value.trim(); p.ho = ho.value.trim(); p.role = role.value; p.color = color.value; p.visible = visible.checked;
      p.max = { hp: C.toNum(maxHp.value), mp: C.toNum(maxMp.value), san: C.toNum(maxSan.value) };
      var nb = C.toNum(baseline.value);
      if (nb !== null && Math.round(nb) !== p.state.sanBaseline) record(p, "sanBaseline", p.state.sanBaseline, Math.round(nb), "基準SAN 手入力", C.uid("grp"));
      if (reText.value.trim()) {
        try {
          var b = Schema.buildCharacter(reText.value.trim());
          var fresh = characterFromBuilt(b, reText.value.trim(), b.meta.edition === "unknown" ? c.edition : b.meta.edition);
          fresh.name = fresh.name || c.name;
          reimportInto(p, c, fresh, keep.checked);
          toast("再取込しました" + (keep.checked ? "（現在値は保持）" : ""));
        } catch (e) { toast("再取込できませんでした：" + e.message, "error"); }
      }
      touch(); renderAll();
    });
  }

  /* ---------- 比較表 ---------- */

  function renderAbility() {
    var wrap = clear($("abilityWrap"));
    var ps = visibleParticipants();
    if (!ps.length) { wrap.appendChild(el("p", { class: "muted", text: "探索者を登録すると表示されます。" })); return; }
    var entries = ps.map(function (p) {
      var c = charOf(p);
      return { edition: c.edition, abilities: c.abilities, hp: p.state.hp, mp: p.state.mp, sanCur: p.state.san, sanMax: p.max.san, luck: p.state.luck, luckDerived: c.luck && c.luck.derived, db: c.derived && c.derived.DB };
    });
    var tb = C.buildAbilityTable(entries);
    var head = el("tr", null, [el("th", { class: "rowhead", scope: "col" })].concat(tb.columns.map(function (col) {
      return el("th", { scope: "col", class: "c-" + col.key }, [col.label, col.sub ? el("small", { text: col.sub }) : null]);
    })));
    var body = tb.rows.map(function (r, i) {
      var p = ps[i];
      return el("tr", null, [el("th", { scope: "row", class: "rowhead" }, [el("span", { class: "dot", style: "background:" + p.color }), displayName(p)])].concat(tb.columns.map(function (col) {
        var cell = r.cells[col.key];
        return el("td", { class: "c-" + col.key + (cell.star ? " star" : "") }, [
          el("span", { class: "v", text: cell.text }), cell.star ? el("span", { class: "st", "aria-label": "最大", text: "★" }) : null,
          cell.sub ? el("small", { text: cell.sub }) : null
        ]);
      })));
    });
    wrap.appendChild(el("table", { class: "grid-table ability" }, [el("thead", null, [head]), el("tbody", null, body)]));
  }

  function skillOpts() {
    var s = T().ui.skill;
    return { fill: s.fill, rare: s.rare, filter: s.filter, sort: s.sort, query: s.query, category: s.category, tag: s.tag, threshold: C.toNum(s.threshold), starIncludesFilled: s.starFilled };
  }

  function renderChips() {
    var s = T().ui.skill;
    var cat = clear($("categoryChips"));
    C.CATEGORY_ORDER.forEach(function (k) {
      cat.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": String(s.category === k), text: C.CATEGORY_LABELS[k], onclick: function () { s.category = s.category === k ? "" : k; touch(); renderChips(); renderSkills(); } }));
    });
    var tags = clear($("tagChips"));
    Object.keys(C.SKILL_TAGS).forEach(function (k) {
      tags.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": String(s.tag === k), text: k, onclick: function () { s.tag = s.tag === k ? "" : k; touch(); renderChips(); renderSkills(); } }));
    });
    if (s.tag || s.category) tags.appendChild(el("button", { type: "button", class: "chip clear", text: "解除", onclick: function () { s.tag = ""; s.category = ""; touch(); renderChips(); renderSkills(); } }));
  }

  function renderSkills() {
    var wrap = clear($("skillWrap"));
    var ps = visibleParticipants();
    if (!ps.length) return;
    var chars = ps.map(function (p) { var c = charOf(p); return { id: p.id, edition: c.edition, abilities: c.abilities, skills: c.skills }; });
    var opts = skillOpts();
    var table = C.buildSkillTable(chars, TABLES, opts);
    var pinned = T().ui.pinned || [];
    var pinnedRows = [];
    if (pinned.length) {
      var all = C.buildSkillTable(chars, TABLES, Object.assign({}, opts, { filter: "all", query: "", category: "", tag: "", rare: true }));
      pinnedRows = all.rows.filter(function (r) { return pinned.indexOf(r.key) >= 0; });
    }
    var rows = table.rows.filter(function (r) { return pinned.indexOf(r.key) < 0; });

    var head = el("tr", null, [el("th", { class: "rowhead", scope: "col", text: "技能" })].concat(ps.map(function (p) {
      return el("th", { scope: "col", class: "pc-col", style: "--pc:" + p.color }, [el("span", { class: "dot", style: "background:" + p.color }), displayName(p, "short")]);
    })));
    var body = [];
    function group(label) { body.push(el("tr", { class: "group" }, [el("th", { colspan: String(ps.length + 1), scope: "colgroup", text: label })])); }
    function rowEl(r, isPinned) {
      var label = el("th", { scope: "row", class: "rowhead skill-name" + (isPinned ? " pinned" : "") }, [
        el("button", { type: "button", class: "link-btn", "aria-pressed": String(!!isPinned), title: "行を固定 / 解除", text: r.key, "data-skill": r.key, "data-skill-alt": r.note ? r.note.replace(/^6版：/, "") : null, onclick: function () { togglePin(r.key); } }),
        r.note ? el("small", { text: r.note }) : null
      ]);
      return el("tr", { class: isPinned ? "pinned" : "" }, [label].concat(ps.map(function (p, i) {
        var cell = r.cells[p.id];
        var cls = "cell " + (cell.state || "") + (cell.star ? " star" : "") + (cell.high ? " high" : "");
        if (cell.hidden) return el("td", { class: "cell hidden-cell" });
        if (cell.state === "na" || cell.state === "unknown") return el("td", { class: cls, title: cell.state === "na" ? "この版には無い技能" : "算出できません" , text: cell.text });
        var c = charOf(p);
        var native = c.edition === "6e" && r.note ? r.note.replace(/^6版：/, "") : r.key;
        return el("td", { class: cls }, [el("button", {
          type: "button",
          class: "cell-btn" + (isPicked(p, r.key) ? " picked" : ""),
          "aria-pressed": rollMode === "combo" ? String(isPicked(p, r.key)) : null,
          title: (cell.filled ? "初期値で補完 / " : "") + (rollMode === "combo" ? "クリックで組合せ判定の技能に選ぶ" : "クリックで判定コマンドをコピー"),
          "aria-label": displayName(p) + " " + r.key + " " + cell.text + (cell.filled ? "（補完）" : ""),
          onclick: function () { onCellRoll(p, c, r.key, native, cell.value); }
        }, [cell.text, cell.star ? el("span", { class: "st", text: "★" }) : null])]);
      })));
    }
    if (pinnedRows.length) { group("固定した技能"); pinnedRows.forEach(function (r) { body.push(rowEl(r, true)); }); }
    var lastCat = null;
    rows.forEach(function (r) {
      if (opts.tag) { if (lastCat !== opts.tag) { group(opts.tag); lastCat = opts.tag; } }
      else if (opts.sort === "category" && r.category !== lastCat) { group(C.CATEGORY_LABELS[r.category] || "その他"); lastCat = r.category; }
      body.push(rowEl(r, false));
    });
    if (!rows.length && !pinnedRows.length) body.push(el("tr", null, [el("td", { colspan: String(ps.length + 1), class: "muted", text: "条件に合う技能がありません。" })]));
    wrap.appendChild(el("table", { class: "grid-table skills" }, [el("thead", null, [head]), el("tbody", null, body)]));
  }

  function togglePin(key) {
    var ui = T().ui;
    ui.pinned = ui.pinned || [];
    var i = ui.pinned.indexOf(key);
    if (i >= 0) ui.pinned.splice(i, 1); else ui.pinned.push(key);
    touch(); renderSkills();
  }

  /* ---------- 判定コマンド（単一・組合せ・抵抗表） ---------- */

  var rollMode = "single";
  var comboPick = null; // { pid, key, label, value }

  function isPicked(p, key) { return !!comboPick && comboPick.pid === p.id && comboPick.key === key; }

  function onCellRoll(p, c, key, label, value) {
    if (rollMode !== "combo") {
      var cmd = C.rollCommand(c.edition, value, label, c.edition === "7e" ? $("bonusDice").value : 0);
      copyText(cmd, "コピー：" + cmd);
      return;
    }
    if (isPicked(p, key)) { comboPick = null; }
    else if (comboPick && comboPick.pid === p.id) {
      var combo = C.comboCommand(c.edition, comboPick.value, value, comboPick.label, label);
      comboPick = null;
      copyText(combo, "コピー：" + combo);
    } else {
      if (comboPick) toast("組合せ判定は同じ探索者の技能どうしで選びます。1つ目を選び直しました。", "warn");
      comboPick = { pid: p.id, key: key, label: label, value: value };
    }
    renderRollNote();
    renderSkills();
  }

  function renderRollNote() {
    document.querySelectorAll("[data-roll-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-roll-mode") === rollMode)); });
    var note = clear($("rollModeNote"));
    if (rollMode === "single") {
      note.append("数値をクリックすると単一判定（6版 ", el("code", { text: "CCB<=" }), " / 7版 ", el("code", { text: "CC<=" }), "）をコピーします。");
      return;
    }
    var p = comboPick && T().participants.find(function (x) { return x.id === comboPick.pid; });
    if (!p) {
      comboPick = null;
      note.append("組合せ判定：同じ探索者の数値を2つクリックすると、", el("code", { text: "CBRB(x,y)" }), "（7版は ", el("code", { text: "CBR(x,y)" }), "）をコピーします。");
      return;
    }
    note.append("1つ目：" + displayName(p) + "の「" + comboPick.label + " " + comboPick.value + "」。同じ探索者の2つ目の数値をクリックしてください。 ",
      el("button", { type: "button", class: "btn ghost small", text: "選び直す", onclick: function () { comboPick = null; renderRollNote(); renderSkills(); } }));
  }

  function bindRollTools() {
    document.querySelectorAll("[data-roll-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        rollMode = b.getAttribute("data-roll-mode");
        comboPick = null;
        renderRollNote(); renderSkills();
      });
    });
    ["resActive", "resPassive"].forEach(function (id) { buildResistSide($(id)); });
    $("resistCopy").addEventListener("click", function () { copyText($("resistOut").textContent, "コピー：" + $("resistOut").textContent); });
  }

  function buildResistSide(box) {
    var who = el("select", { class: "res-who", "aria-label": box.id === "resActive" ? "能動側" : "受動側" });
    var ab = el("select", { class: "res-ab", "aria-label": "能力値" }, C.ABILITY_KEYS.map(function (k) { return el("option", { value: k, text: k }); }));
    var num = el("input", { type: "number", class: "num-sm res-num", min: "0", max: "99", inputmode: "numeric", "aria-label": "値" });
    function fill() {
      var p = T().participants.find(function (x) { return x.id === who.value; });
      ab.hidden = !p;
      if (p) { var v = C.toNum((charOf(p).abilities || {})[ab.value]); num.value = v === null ? "" : String(v); }
      renderResist();
    }
    who.addEventListener("change", fill);
    ab.addEventListener("change", fill);
    num.addEventListener("input", renderResist);
    box.append(who, ab, num);
  }

  function resistSideValue(box) {
    var who = box.querySelector(".res-who"), ab = box.querySelector(".res-ab"), num = box.querySelector(".res-num");
    var p = T().participants.find(function (x) { return x.id === who.value; });
    return { value: C.toNum(num.value), label: p ? displayName(p, "short") + "の" + ab.value : "" };
  }

  function renderResist() {
    var a = resistSideValue($("resActive")), b = resistSideValue($("resPassive"));
    var cmd = C.resistCommand(a.value, b.value, a.label || "能動側", b.label || "受動側");
    var out = $("resistOut");
    out.textContent = cmd || "両方の値を入れてください。";
    out.classList.toggle("error", !cmd);
    $("resistCopy").disabled = !cmd;
  }

  var resistReady = false;
  function renderResistOptions() {
    var six = T().participants.filter(function (p) { return p.visible !== false && charOf(p) && charOf(p).edition === "6e"; });
    ["resActive", "resPassive"].forEach(function (id, i) {
      var who = $(id).querySelector(".res-who");
      var prev = who.value;
      clear(who);
      who.appendChild(el("option", { value: "", text: "数値を入力" }));
      six.forEach(function (p) { who.appendChild(el("option", { value: p.id, text: displayName(p) })); });
      // 初回だけ能動側に最初の6版PCを入れる。以後は「数値を入力」を選んだままにする
      who.value = six.some(function (p) { return p.id === prev; }) ? prev : (!resistReady && i === 0 && six[0] ? six[0].id : "");
      var ab = $(id).querySelector(".res-ab");
      ab.hidden = !who.value;
      if (who.value) { var v = C.toNum((charOf(T().participants.find(function (x) { return x.id === who.value; })).abilities || {})[ab.value]); $(id).querySelector(".res-num").value = v === null ? "" : String(v); }
    });
    if (six.length) resistReady = true;
    renderResist();
  }

  /* ---------- 職業検索 ---------- */

  var occJobs = null, occLoading = false, occLimit = 30;
  var occSelId = null;          // 詳細を開いている職業
  var occDetailState = null;    // 詳細を描いたときの state（復元・全消去で入れ替わったら描き直す）
  var OCC_URL = "./data/occupations.json?v=20261208-01"; // データを更新したら上げる（force-cache のため）

  function loadOccupations() {
    if (occJobs || occLoading) return;
    occLoading = true;
    $("occResults").textContent = "職業データを読み込んでいます…";
    fetch(OCC_URL, { cache: "force-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (jobs) {
      if (!Array.isArray(jobs)) throw new Error("形式が違います");
      occJobs = jobs;
      var eds = {};
      visibleParticipants().forEach(function (p) { var e = charOf(p).edition; if (e === "6e" || e === "7e") eds[e] = true; });
      if (Object.keys(eds).length === 1) $("occEdition").value = Object.keys(eds)[0];
      var cats = [];
      jobs.forEach(function (j) { if (j.occupationCategory && cats.indexOf(j.occupationCategory) < 0) cats.push(j.occupationCategory); });
      var sel = $("occCategory");
      cats.forEach(function (c) { sel.appendChild(el("option", { value: c, text: c })); });
      var names = {};
      jobs.forEach(function (j) { (j.skills || []).concat(C.occupationOptions ? C.occupationOptions(j) : []).forEach(function (x) { if (!C.occSpecialtySlot(x) && x.length < 20) names[x] = 1; }); });
      document.body.appendChild(el("datalist", { id: "occSkillNames" }, Object.keys(names).sort().map(function (x) { return el("option", { value: x }); })));
      var srcs = {};
      jobs.forEach(function (j) { var k = j.sourceShort || j.source; if (k) srcs[k] = (srcs[k] || 0) + 1; });
      Object.keys(srcs).forEach(function (k) { $("occSource").appendChild(el("option", { value: k, text: k + "（" + srcs[k] + "）" })); });
      renderOccupations();
    }).catch(function (e) {
      $("occResults").textContent = "職業データを読み込めませんでした（" + e.message + "）。";
    }).then(function () { occLoading = false; });
  }

  function occSkillList() { return String($("occSkills").value || "").split(/[\s　,，、]+/).filter(Boolean); }

  function renderOccPcChips() {
    var names = [];
    visibleParticipants().forEach(function (p) {
      var o = (charOf(p).occupation || "").trim();
      if (o && names.indexOf(o) < 0) names.push(o);
    });
    $("occPcRow").hidden = !names.length;
    var box = clear($("occPcChips"));
    names.forEach(function (n) {
      box.appendChild(el("button", { type: "button", class: "chip", text: n, onclick: function () {
        $("occQuery").value = n.replace(/[（(].*$/, "").trim(); $("occSkills").value = ""; occLimit = 30; renderOccupations();
      } }));
    });
  }

  function renderOccupations() {
    renderOccPcChips();
    // バックアップの復元・全消去で state が入れ替わったら、古いメモで上書きしないよう詳細を描き直す
    if (occSelId && occDetailState && occDetailState !== state) renderOccDetail(false);
    if (!occJobs) return;
    var wanted = occSkillList();
    var res = C.searchOccupations(occJobs, {
      query: $("occQuery").value, edition: $("occEdition").value, source: $("occSource").value, category: $("occCategory").value,
      skills: wanted, includeOptions: $("occOptions").checked, texts: occTexts()
    });
    $("occCount").textContent = res.length + " / " + occJobs.length + "件";
    var box = clear($("occResults"));
    if (!res.length) { box.appendChild(el("p", { class: "muted", text: "条件に合う職業がありません。" })); return; }
    res.slice(0, occLimit).forEach(function (r) {
      var j = r.job;
      var skills = (j.skills || []).map(function (sk, i) {
        var hit = C.occSkillMatched(sk, wanted);
        var core = (j.coreSkillsFixed || []).indexOf(sk) >= 0;
        return [i ? "、" : "", hit ? el("mark", { class: "occ-hit", text: sk }) : el("span", { text: sk }), core ? el("sup", { class: "occ-core", title: "三大探索技能（固定）", text: "◆" }) : null];
      });
      var opts = (j.skillOptions || []).map(function (o) {
        var list = (o.options || []).filter(function (x) { return x && x !== "任意の技能"; });
        return el("li", null, [el("span", { class: "muted", text: o.label + (list.length ? "：" : "") })].concat(list.map(function (x, i) {
          return [i ? "、" : "", C.occSkillMatched(x, wanted) ? el("span", { class: "occ-opt-hit", text: x }) : x];
        }).reduce(function (a, b) { return a.concat(b); }, [])));
      });
      var card = el("article", { class: "occ-item" + (occSelId === j.id ? " selected" : ""), tabindex: "0", role: "button", "aria-pressed": occSelId === j.id ? "true" : "false", "aria-label": j.name + " の詳細を開く", "data-occ-id": j.id }, [
        el("header", { class: "occ-head" }, [
          el("b", { class: "occ-name", text: j.name }),
          el("span", { class: "chip ed", text: EDITION_LABELS[j.ruleType] || j.ruleType }),
          j.occupationCategory ? el("span", { class: "chip", text: j.occupationCategory }) : null,
          el("span", { class: "muted occ-src", text: (j.sourceShort || j.source || "") + (j.page ? " " + j.page : "") })
        ]),
        el("div", { class: "occ-skills" }, [el("span", { class: "muted", text: "職業技能：" })].concat([].concat.apply([], skills))),
        opts.length ? el("ul", { class: "occ-opts" }, opts) : null
      ]);
      card.addEventListener("click", function () { occOpen(j.id); });
      card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); occOpen(j.id); } });
      box.appendChild(card);
    });
    if (res.length > occLimit) {
      box.appendChild(el("button", { type: "button", class: "btn ghost small", text: "さらに表示（残り " + (res.length - occLimit) + "件）", onclick: function () { occLimit += 50; renderOccupations(); } }));
    }
  }

  /* ---------- 職業の詳細（右から開くパネル） ---------- */

  function occNotes() { return state.occNotes || (state.occNotes = {}); }
  function occTexts() { return state.occTexts || (state.occTexts = {}); }   // 読み込んだ説明（全卓共通）
  function occJob(id) { return (occJobs || []).find(function (j) { return j.id === id; }) || null; }

  function occOpen(id) {
    occSelId = id;
    Array.prototype.forEach.call($("occResults").querySelectorAll(".occ-item"), function (n) {
      var on = n.getAttribute("data-occ-id") === id;
      n.classList.toggle("selected", on); n.setAttribute("aria-pressed", on ? "true" : "false");
    });
    renderOccDetail(true);
  }
  function occClose() {
    occSelId = null; skillSel = null;
    $("occLayout").classList.remove("open");
    clear($("occDetail"));
    Array.prototype.forEach.call($("occResults").querySelectorAll(".occ-item.selected"), function (n) { n.classList.remove("selected"); n.setAttribute("aria-pressed", "false"); });
  }
  function renderOccDetail(scroll) {
    var job = occSelId && occJob(occSelId);
    var box = clear($("occDetail"));
    occDetailState = state;
    if (!job) { $("occLayout").classList.remove("open"); return; }
    $("occLayout").classList.add("open");
    var note = occNotes()[job.id] || {};
    // データに入っている説明などに、読み込んだ説明（あれば）を上書きする
    var text = Object.assign({ description: job.description, special: job.special, alliesExample: job.alliesExample, note: job.note }, occTexts()[job.id] || {});
    var def = C.occDefaultFormulas(job);
    var pointsF = note.formula || def.points;
    var copyBox = el("textarea", { rows: "6", class: "occ-copy", spellcheck: "false", "aria-label": "コピー用テキスト（自由に直せます。保存はしません）" });
    var dirty = false;
    copyBox.addEventListener("input", function () { dirty = true; });
    // 選んだ技能・専門分野（この詳細を開いている間だけ）
    var picks = { spec: {}, groups: (job.skillOptions || []).map(function () { return []; }) };
    function rebuildCopy() { if (!dirty) copyBox.value = C.occupationText(job, note, picks, text); }

    var skills = (job.skills || []).map(function (sk, i) {
      var core = (job.coreSkillsFixed || []).indexOf(sk) >= 0;
      if (C.occSpecialtySlot(sk)) {
        var inp = el("input", { type: "text", class: "occ-spec", placeholder: "専門分野", "aria-label": sk + " の専門分野", list: "occSkillNames" });
        inp.addEventListener("input", function () { picks.spec[i] = inp.value; rebuildCopy(); });
        return el("span", { class: "chip occ-skill occ-skill-spec" }, [sk.replace(/（[^）]*）$/, ""), "（", inp, "）"]);
      }
      return el("span", { class: "chip occ-skill" + (core ? " core" : "") }, [sk, core ? el("sup", { class: "occ-core", text: "◆" }) : null]);
    });
    // 選択枠：候補があればドロップダウン、無ければ（対人関係技能・任意の技能など）自由に書く欄。choose の数だけ並べる
    var optList = (job.skillOptions || []).map(function (o, gi) {
      var list = (o.options || []).filter(function (x) { return x && x !== "任意の技能"; });
      // 「対人関係技能」は候補が書かれていなくても、版ごとの対人関係技能から選べるようにする
      if (!list.length && /対人関係/.test(o.label || "")) list = job.ruleType === "6e" ? ["言いくるめ", "信用", "説得", "値切り"] : ["威圧", "言いくるめ", "信用", "説得", "魅惑"];
      var n = Math.max(1, Number(o.choose) || 1);
      var ctrls = [];
      for (var k = 0; k < n; k++) (function (k) {
        var c;
        if (list.length) {
          c = el("select", { class: "occ-pick", "aria-label": o.label + "（" + (k + 1) + "）" }, [el("option", { value: "", text: "選ぶ" })].concat(list.map(function (x) { return el("option", { value: x, text: x }); })));
          c.addEventListener("change", function () { picks.groups[gi][k] = c.value; rebuildCopy(); });
        } else {
          c = el("input", { type: "text", class: "occ-pick", placeholder: "技能名", list: "occSkillNames", "aria-label": o.label + "（" + (k + 1) + "）" });
          c.addEventListener("input", function () { picks.groups[gi][k] = c.value; rebuildCopy(); });
        }
        ctrls.push(c);
      })(k);
      return el("li", { class: "occ-group" }, [el("span", { class: "occ-group-label", text: o.label + (n > 1 ? "（" + n + "つ）" : "") }), el("div", { class: "occ-picks" }, ctrls)]);
    });
    function paras(t) { return String(t || "").split(/\r?\n/).filter(function (x) { return x.trim(); }).map(function (x) { return el("p", { class: "occ-desc", text: x }); }); }
    var descText = note.description || text.description;
    var traitText = [text.special, note.traits].filter(Boolean).join("\n");

    // 自分用メモ（全卓共通で保存）
    var fDesc = el("textarea", { rows: "3", placeholder: "職業の説明（自分の言葉で要約）" }); fDesc.value = note.description || "";
    var fTraits = el("textarea", { rows: "2", placeholder: "特記（信用の範囲、特別な能力・制限など）" }); fTraits.value = note.traits || "";
    var fFormula = el("input", { type: "text", placeholder: def.points ? "空なら " + def.points : "例：EDU×10＋DEX×10" }); fFormula.value = note.formula || "";
    var noteBox = el("details", { class: "occ-note-edit" }, [
      el("summary", { text: note.description || note.traits || note.formula ? "メモを直す" : "メモを書く（説明・特記・ポイントの式）" }),
      field("説明", fDesc), field("特記", fTraits), field("職業技能ポイントの式", fFormula),
      el("div", { class: "lib-links" }, [
        el("button", { type: "button", class: "btn small", text: "保存", onclick: function () {
          var n = C.normalizeOccNote({ description: fDesc.value, traits: fTraits.value, formula: fFormula.value });
          if (n) occNotes()[job.id] = n; else delete occNotes()[job.id];
          Store.save(); toast("「" + job.name + "」のメモを保存しました。");
          renderOccDetail(false);
        } }),
        note.description || note.traits || note.formula ? el("button", { type: "button", class: "btn small ghost", text: "メモを消す", onclick: function () {
          delete occNotes()[job.id]; Store.save(); toast("メモを消しました。"); renderOccDetail(false);
        } }) : null
      ])
    ]);

    var card = el("div", { class: "occ-detail-card" }, [
      el("div", { class: "occ-detail-head" }, [
        el("h3", { text: job.name }),
        el("button", { type: "button", class: "icon-btn", title: "閉じる", "aria-label": "詳細を閉じる", text: "×", onclick: occClose })
      ]),
      el("div", { class: "occ-head" }, [
        el("span", { class: "chip ed", text: EDITION_LABELS[job.ruleType] || job.ruleType }),
        job.occupationCategory ? el("span", { class: "chip", text: job.occupationCategory }) : null,
        el("span", { class: "muted occ-src", text: (job.sourceShort || job.source || "") + (job.page ? " " + job.page : "") })
      ]),
      el("h4", { text: "説明" }),
      descText ? el("div", null, paras(descText)) : el("p", { class: "muted occ-desc", text: job.descriptionNote || "未登録" }),
      el("h4", { text: "職業技能" }),
      el("div", { class: "chips" }, skills),
      optList.length ? el("ul", { class: "occ-opts occ-groups" }, optList) : null,
      el("h4", { text: "職業技能ポイント" }),
      el("div", { class: "occ-points" }, [
        el("div", null, [el("b", { text: pointsF || "式が未登録" }),
          !note.formula && def.points ? el("small", { class: "muted", text: "（" + def.note + "）" }) : null]),
        !pointsF && def.note ? el("small", { class: "muted", text: def.note + "。" }) : null
      ]),
      el("h4", { text: "信用" }),
      el("p", { class: job.credit ? "occ-desc" : "muted occ-desc", text: job.credit || "未登録" }),
      el("h4", { text: "特記" }),
      traitText ? el("div", null, paras(traitText)) : el("p", { class: "muted occ-desc", text: "未登録" }),
      text.alliesExample ? el("h4", { text: "縁故の例" }) : null,
      text.alliesExample ? el("div", null, paras(text.alliesExample)) : null,
      text.note ? el("h4", { text: "備考" }) : null,
      text.note ? el("div", null, paras(text.note)) : null,
      noteBox,
      el("h4", { text: "コピー用テキスト" }),
      copyBox,
      el("div", { class: "lib-links" }, [
        el("button", { type: "button", class: "btn small", text: "コピー", onclick: function () { copyText(copyBox.value, "職業テキストをコピーしました"); } }),
        el("button", { type: "button", class: "btn small ghost", text: "作り直す", onclick: function () { dirty = false; rebuildCopy(); } })
      ]),
      el("small", { class: "muted", text: "この欄は自由に直せます（保存はしません）。" })
    ]);
    box.appendChild(card);
    rebuildCopy();
    if (scroll && window.matchMedia && window.matchMedia("(max-width: 1100px)").matches) card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- 技能の情報（職業検索の「技能」タブ・技能表のポップアップ） ---------- */

  var skillData = null, skillLoading = null, skillSel = null, occTab = "jobs";
  var SKILL_URL = "./data/skills.json?v=20261204-01";

  function loadSkills() {
    if (skillData) return Promise.resolve(skillData);
    if (skillLoading) return skillLoading;
    skillLoading = fetch(SKILL_URL, { cache: "force-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      skillData = Array.isArray(d) ? d : (d.skills || []);
      return skillData;
    }).catch(function (e) { skillLoading = null; throw e; });
    return skillLoading;
  }

  function setOccTab(tab) {
    occTab = tab;
    Array.prototype.forEach.call($("occTabs").querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-occ-tab") === tab)); });
    $("occJobsView").hidden = tab !== "jobs";
    $("occSkillsView").hidden = tab !== "skills";
    occClose();
    if (tab === "skills") loadSkills().then(renderSkillList, function (e) { $("skillResults").textContent = "技能データを読み込めませんでした（" + e.message + "）。"; });
    else { loadOccupations(); if (occJobs) renderOccupations(); }
  }

  function renderSkillList() {
    if (!skillData) return;
    var sel = $("skillCategory");
    if (sel.options.length === 1) Object.keys(C.SKILL_CATEGORY_LABELS).forEach(function (k) { if (skillData.some(function (e) { return e.category === k; })) sel.appendChild(el("option", { value: k, text: C.SKILL_CATEGORY_LABELS[k] })); });
    var res = C.searchSkills(skillData, { query: $("skillQuery").value, edition: $("skillEdition").value, category: sel.value });
    $("occCount").textContent = occTab === "skills" ? res.length + " / " + skillData.length + "技能" : $("occCount").textContent;
    var box = clear($("skillResults"));
    if (!res.length) { box.appendChild(el("p", { class: "muted", text: "条件に合う技能がありません。" })); return; }
    res.forEach(function (e) {
      var card = el("article", { class: "occ-item" + (skillSel === e.id ? " selected" : ""), tabindex: "0", role: "button", "aria-pressed": String(skillSel === e.id), "aria-label": e.name + " の詳細を開く", "data-skill-id": e.id }, [
        el("header", { class: "occ-head" }, [
          el("b", { class: "occ-name", text: e.name }),
          el("span", { class: "chip", text: C.SKILL_CATEGORY_LABELS[e.category] || "その他" }),
          el("span", { class: "muted occ-src", text: C.skillBaseText(e) })
        ]),
        e.description ? el("div", { class: "occ-skills sup-sub", text: e.description }) : null
      ]);
      function open() { skillOpen(e.id); }
      card.addEventListener("click", open);
      card.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(); } });
      box.appendChild(card);
    });
  }

  function skillOpen(id) {
    skillSel = id;
    Array.prototype.forEach.call($("skillResults").querySelectorAll(".occ-item"), function (n) {
      var on = n.getAttribute("data-skill-id") === id;
      n.classList.toggle("selected", on); n.setAttribute("aria-pressed", String(on));
    });
    var e = (skillData || []).find(function (x) { return x.id === id; });
    var box = clear($("occDetail"));
    if (!e) { $("occLayout").classList.remove("open"); return; }
    $("occLayout").classList.add("open");
    // この技能を職業技能に持つ職業の数（固定・選択式）
    var counts = el("p", { class: "muted occ-desc", text: "職業データを読み込んでいます…" });
    function fillCounts() {
      if (!occJobs) return;
      var fixed = C.searchOccupations(occJobs, { skills: [e.name] }).length;
      var all = C.searchOccupations(occJobs, { skills: [e.name], includeOptions: true }).length;
      counts.textContent = "固定 " + fixed + "件・選択式も含めると " + all + "件";
    }
    if (occJobs) fillCounts(); else { loadOccupations(); var t = setInterval(function () { if (occJobs) { clearInterval(t); fillCounts(); } }, 200); setTimeout(function () { clearInterval(t); }, 8000); }
    var card = el("div", { class: "occ-detail-card" }, [
      el("div", { class: "occ-detail-head" }, [
        el("h3", { text: e.name }),
        el("button", { type: "button", class: "icon-btn", title: "閉じる", "aria-label": "詳細を閉じる", text: "×", onclick: occClose })
      ]),
      el("div", { class: "occ-head" }, [
        el("span", { class: "chip", text: C.SKILL_CATEGORY_LABELS[e.category] || "その他" }),
        e.source ? el("span", { class: "muted occ-src", text: e.source }) : null
      ]),
      el("h4", { text: "初期値" }),
      el("p", { class: "occ-desc", text: C.skillBaseText(e) || "—" }),
      el("h4", { text: "説明" }),
      el("p", { class: "occ-desc", text: e.description || "未登録" }),
      e.notes && e.notes.length ? el("ul", { class: "sup-effects" }, e.notes.map(function (x) { return el("li", { text: x }); })) : null,
      e.specializations && e.specializations.length ? el("h4", { text: "専門分野の例" }) : null,
      e.specializations && e.specializations.length ? el("div", { class: "chips" }, e.specializations.map(function (x) { return el("span", { class: "chip", text: x }); })) : null,
      el("h4", { text: "この技能を持つ職業" }),
      counts,
      el("div", { class: "lib-links" }, [
        el("button", { type: "button", class: "btn small", text: "職業を表示", onclick: function () { showJobsWithSkill(e.name); } }),
        el("button", { type: "button", class: "btn small ghost", text: "技能の説明をコピー", onclick: function () { copyText(C.skillText(e), "技能の説明をコピーしました"); } })
      ])
    ]);
    box.appendChild(card);
    // 狭い画面では詳細が一覧の上に出るので、見えるところまで動かす
    if (window.matchMedia && window.matchMedia("(max-width: 1100px)").matches) card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // 技能から職業へ：職業タブに切り替え、その技能で絞る（選択式も含める）
  function showJobsWithSkill(name) {
    setOccTab("jobs");
    $("occQuery").value = "";
    $("occSkills").value = name;
    $("occOptions").checked = true;
    occLimit = 30;
    loadOccupations();
    renderOccupations();
    var d = $("occDetails"); if (!d.open) d.open = true;
    jump("occPanel");
  }

  // 技能表の技能名にマウスを乗せると説明を出す（ポップアップの中のテキストは選択・コピーできる）
  var skillPop = (function () {
    var pop = null, timer = 0, hideTimer = 0, current = null, pending = null;   // pending：表示を待っている技能名（離れたら取り消す）
    function ensure() {
      if (pop) return pop;
      pop = el("div", { class: "skill-pop", role: "tooltip", id: "skillPop", hidden: true });
      pop.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });
      pop.addEventListener("mouseleave", function () { hideSoon(); });
      document.body.appendChild(pop);
      return pop;
    }
    function hideSoon() { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 220); }
    function hide() { if (pop) pop.hidden = true; current = null; pending = null; }
    function show(target) {
      var names = [target.getAttribute("data-skill-alt"), target.getAttribute("data-skill")].filter(Boolean);
      pending = target;
      loadSkills().then(function (list) {
        if (pending !== target) return;   // 読み込み中にマウスが離れた・Esc を押した
        pending = null;
        var e = null;
        for (var i = 0; i < names.length && !e; i++) e = C.skillLookup(list, names[i]);
        var p = ensure();
        clear(p);
        p.appendChild(el("div", { class: "skill-pop-head" }, [el("b", { text: e ? e.name : names[names.length - 1] }), e ? el("span", { class: "muted", text: C.skillBaseText(e) }) : null]));
        p.appendChild(el("p", { text: e ? (e.description || "説明は未登録です。") : "この技能の説明は未登録です。" }));
        if (e && e.notes && e.notes.length) p.appendChild(el("ul", null, e.notes.map(function (x) { return el("li", { text: x }); })));
        if (e) p.appendChild(el("div", { class: "skill-pop-act" }, [
          el("button", { type: "button", class: "btn small ghost", text: "職業を表示", onclick: function () { hide(); showJobsWithSkill(e.name); } }),
          el("button", { type: "button", class: "btn small", text: "コピー", onclick: function () { copyText(C.skillText(e), "技能の説明をコピーしました"); } })
        ]));
        p.hidden = false;
        var r = target.getBoundingClientRect(), w = Math.min(340, window.innerWidth - 16);
        p.style.width = w + "px";
        var left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
        var top = r.bottom + 6;
        if (top + p.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - p.offsetHeight - 6);
        p.style.left = left + "px"; p.style.top = top + "px";
        current = target;
      });
    }
    return {
      bind: function () {
        document.addEventListener("mouseover", function (ev) {
          var t = ev.target.closest && ev.target.closest("[data-skill]");
          if (!t) return;
          clearTimeout(hideTimer);
          if (t === current) return;
          clearTimeout(timer);
          timer = setTimeout(function () { show(t); }, 280);
        });
        document.addEventListener("mouseout", function (ev) {
          var t = ev.target.closest && ev.target.closest("[data-skill]");
          if (!t) return;
          clearTimeout(timer);
          if (pending === t) pending = null;
          if (current) hideSoon();
        });
        window.addEventListener("scroll", function () { if (current) hide(); }, { passive: true });
        document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") hide(); });
      }
    };
  })();

  function bindSkills() {
    Array.prototype.forEach.call($("occTabs").querySelectorAll("button"), function (b) { b.addEventListener("click", function () { setOccTab(b.getAttribute("data-occ-tab")); }); });
    ["skillQuery", "skillEdition", "skillCategory"].forEach(function (id) { $(id).addEventListener(id === "skillQuery" ? "input" : "change", renderSkillList); });
    skillPop.bind();
  }

  /* ---------- サプリ情報（特徴表・経験パッケージ・異才のエントリー・アーキタイプ・パルプ・タレント） ---------- */

  var supKind = "trait";
  var supSelId = null;
  var supDetailState = null;

  function SUP() {
    var o = state.supplements || (state.supplements = C.emptySupplements());
    C.SUP_KINDS.forEach(function (k) { if (!Array.isArray(o[k.list])) o[k.list] = []; });
    return o;
  }
  function supItems(kind) { return SUP()[C.supKindOf(kind).list]; }
  function supFind(id) { return supItems(supKind).find(function (x) { return x.id === id; }) || null; }

  function renderSupplements() {
    var sup = SUP();
    var tabs = clear($("supTabs"));
    C.SUP_KINDS.forEach(function (k) {
      tabs.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": String(supKind === k.key), text: k.label + "（" + k.edition + "）" + (sup[k.list].length ? " " + sup[k.list].length : ""), onclick: function () {
        if (supKind === k.key) return;
        supKind = k.key; supClose(); renderSupplements();
      } }));
    });
    var total = C.SUP_KINDS.reduce(function (n, k) { return n + sup[k.list].length; }, 0);
    $("supCount").textContent = total ? total + "件" : "";
    var kind = C.supKindOf(supKind);
    $("supRoll").hidden = !kind.roll;
    $("supRoll").textContent = kind.label + "を振る（1D6・1D10）";
    var res = C.searchSupplements(supKind, supItems(supKind), $("supQuery").value);
    var box = clear($("supResults"));
    if (!supItems(supKind).length) {
      box.appendChild(el("p", { class: "muted", text: kind.label + "はまだ登録されていません。「＋ 登録」か「JSONを読み込む」で追加してください。" }));
    } else if (!res.length) {
      box.appendChild(el("p", { class: "muted", text: "条件に合うものがありません。" }));
    }
    res.forEach(function (it) {
      var sub = it.effect || it.description || "";
      var card = el("article", { class: "occ-item" + (supSelId === it.id ? " selected" : ""), tabindex: "0", role: "button", "aria-pressed": String(supSelId === it.id), "aria-label": it.name + " の詳細を開く", "data-sup-id": it.id }, [
        el("header", { class: "occ-head" }, [
          kind.roll && it.code ? el("span", { class: "chip ed sup-code", text: it.code }) : null,
          kind.key === "pulpTalent" && it.category ? el("span", { class: "chip ed sup-code", text: it.category + (it.roll ? " " + it.roll : "") }) : null,
          el("b", { class: "occ-name", text: it.name }),
          it.source ? el("span", { class: "muted occ-src", text: it.source }) : null
        ]),
        sub ? el("div", { class: "occ-skills sup-sub", text: sub }) : null
      ]);
      card.addEventListener("click", function () { supOpen(it.id); });
      card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); supOpen(it.id); } });
      box.appendChild(card);
    });
    if (supSelId && (!supFind(supSelId) || supDetailState !== state)) renderSupDetail(false);
  }

  function supOpen(id) {
    supSelId = id;
    Array.prototype.forEach.call($("supResults").querySelectorAll(".occ-item"), function (n) {
      var on = n.getAttribute("data-sup-id") === id;
      n.classList.toggle("selected", on); n.setAttribute("aria-pressed", String(on));
    });
    renderSupDetail(true);
  }
  function supClose() {
    supSelId = null;
    $("supLayout").classList.remove("open");
    clear($("supDetail"));
    Array.prototype.forEach.call($("supResults").querySelectorAll(".occ-item.selected"), function (n) { n.classList.remove("selected"); n.setAttribute("aria-pressed", "false"); });
  }

  function renderSupDetail(scroll) {
    var it = supSelId && supFind(supSelId);
    var box = clear($("supDetail"));
    supDetailState = state;
    if (!it) { supSelId = null; $("supLayout").classList.remove("open"); return; }
    $("supLayout").classList.add("open");
    var kind = C.supKindOf(supKind);
    var copyBox = el("textarea", { rows: "6", class: "occ-copy", spellcheck: "false", "aria-label": "コピー用テキスト（自由に直せます。保存はしません）" });
    copyBox.value = C.supText(supKind, it);
    var rows = [];
    kind.fields.forEach(function (f) {
      if (f[0] === "name" || f[0] === "code" || !it[f[0]]) return;
      rows.push(el("h4", { text: f[1].replace(/（.*）$/, "") }));
      if (f[0] === "tags") { rows.push(el("div", { class: "chips" }, String(it.tags).split(/[、,，]\s*/).filter(Boolean).map(function (t) { return el("span", { class: "chip", text: t }); }))); return; }
      if (f[0] === "effects") { rows.push(el("ul", { class: "sup-effects" }, String(it.effects).split(/\r?\n/).filter(Boolean).map(function (l) { return el("li", { text: l.replace(/^[-・]\s*/, "") }); }))); return; }
      rows.push(el("p", { class: "occ-desc" + (f[0] === "source" || f[0] === "memo" || f[0] === "note" ? " muted" : ""), text: it[f[0]] }));
    });
    var card = el("div", { class: "occ-detail-card" }, [
      el("div", { class: "occ-detail-head" }, [
        el("h3", { text: (kind.roll && it.code ? it.code + " " : "") + it.name }),
        el("button", { type: "button", class: "icon-btn", title: "閉じる", "aria-label": "詳細を閉じる", text: "×", onclick: supClose })
      ]),
      el("div", { class: "occ-head" }, [el("span", { class: "chip ed", text: kind.edition }), el("span", { class: "chip", text: kind.label })]),
    ].concat(rows).concat([
      el("div", { class: "lib-links", style: "margin-top:10px" }, [
        el("button", { type: "button", class: "btn small ghost", text: "編集", onclick: function () { supEdit(supKind, it); } }),
        el("button", { type: "button", class: "btn small ghost", text: "複製", onclick: function () {
          var c = Object.assign({}, it, { id: null, name: it.name + "（コピー）" });
          supEdit(supKind, c, true);
        } }),
        el("button", { type: "button", class: "btn small ghost danger", text: "削除", onclick: function () {
          confirmDialog("削除", "「" + it.name + "」を削除します。", "削除", true).then(function (ok) {
            if (!ok) return;
            var arr = supItems(supKind), i = arr.findIndex(function (x) { return x.id === it.id; });
            if (i >= 0) arr.splice(i, 1);
            Store.save(); supClose(); renderSupplements(); toast("削除しました：" + it.name);
          });
        } })
      ]),
      el("h4", { text: "コピー用テキスト" }),
      copyBox,
      el("div", { class: "lib-links" }, [
        el("button", { type: "button", class: "btn small", text: "コピー", onclick: function () { copyText(copyBox.value, "「" + it.name + "」をコピーしました"); } }),
        el("button", { type: "button", class: "btn small ghost", text: "作り直す", onclick: function () { copyBox.value = C.supText(supKind, it); } })
      ]),
      el("small", { class: "muted", text: "この欄は自由に直せます（保存はしません）。" })
    ]));
    box.appendChild(card);
    if (scroll && window.matchMedia && window.matchMedia("(max-width: 1100px)").matches) card.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // 登録・編集フォーム。asNew は複製（新しい ID で登録）
  function supEdit(kind, it, asNew) {
    var k = C.supKindOf(kind);
    var isNew = !it || asNew;
    var src = it || {};
    var inputs = {};
    var long = { effect: 1, effects: 1, description: 1, note: 1, memo: 1 };
    var parts = k.fields.map(function (f) {
      var key = f[0];
      var node = long[key] ? el("textarea", { rows: key === "effects" ? "6" : key === "effect" ? "3" : "2" }) : el("input", { type: "text" });
      node.value = src[key] || "";
      if (key === "code") node.placeholder = "例：3-5（1D6 と 1D10）";
      if (key === "source") node.placeholder = "例：クトゥルフ2015 p.12";
      if (key === "effect") node.placeholder = "原文を写さず、自分の言葉で短く";
      inputs[key] = node;
      var fl = field(f[1], node);
      if (long[key] || key === "source") fl.classList.add("wide");
      return fl;
    });
    openDialog((isNew ? "登録：" : "編集：") + k.label, el("div", { class: "lib-form" }, parts), [
      { label: "やめる", value: "cancel" },
      { label: isNew ? "登録" : "保存", value: "save" }
    ], function () {
      var o = { id: isNew ? null : it.id };
      Object.keys(inputs).forEach(function (key) { o[key] = inputs[key].value; });
      if (k.roll && String(o.code || "").trim() && !C.supCode(o.code)) return "ダイスは 1D6（1〜6）と 1D10（1〜10）の組で書いてください（例：3-5、1-10）。";
      var n = C.normalizeSupEntry(k.key, o);
      if (!n) return "名前を入れてください。";
      n.updatedAt = Store.nowIso();
      var arr = supItems(k.key);
      var i = isNew ? -1 : arr.findIndex(function (x) { return x.id === it.id; });   // 読み込みで差し替わっていても ID で探す
      if (i >= 0) arr[i] = n; else arr.push(n);
      Store.save();
      supKind = k.key; supSelId = n.id;
      renderSupplements(); renderSupDetail(false);
      toast((isNew ? "登録しました：" : "保存しました：") + n.name);
      return null;
    });
  }

  function supMerge(data) {
    var added = 0, updated = 0;
    C.SUP_KINDS.forEach(function (k) {
      var arr = supItems(k.key);
      (data[k.list] || []).forEach(function (n) {
        var i = arr.findIndex(function (x) { return x.id === n.id; });
        if (i >= 0) { arr[i] = n; updated++; } else { arr.push(n); added++; }
      });
    });
    Store.save();
    renderSupplements();
    if (supSelId) renderSupDetail(false);   // 開いている項目が上書きされたら、新しい内容で描き直す
    return { added: added, updated: updated };
  }

  function bindSupplements() {
    $("supQuery").addEventListener("input", renderSupplements);
    $("supAdd").addEventListener("click", function () { supEdit(supKind, null); });
    $("supRoll").addEventListener("click", function () {
      var kind = C.supKindOf(supKind);
      var a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 10), code = a + "-" + b;
      var hits = supItems(supKind).filter(function (x) { return x.code === code; });
      if (!hits.length) { toast("出目 " + code + "：" + kind.label + "に未登録です。", "warn"); return; }
      $("supQuery").value = ""; renderSupplements();
      supOpen(hits[0].id);
      toast("出目 " + code + "：" + hits.map(function (h) { return h.name; }).join("／"));
    });
    $("supExport").addEventListener("click", function () {
      var sup = SUP();
      if (!C.SUP_KINDS.some(function (k) { return sup[k.list].length; })) { toast("書き出すデータがありません。", "warn"); return; }
      download("gm-monitor-supplements-" + Store.nowIso().slice(0, 10) + ".json", C.supExport(sup, Store.nowIso()));
    });
    $("supImport").addEventListener("click", function () {
      pickJsonFile().then(function (text) {
        if (!text) return;
        var data;
        try { data = C.parseSupImport(text); } catch (e) { toast("読み込めませんでした：" + e.message, "error"); return; }
        confirmDialog("サプリ情報を読み込む", C.SUP_KINDS.map(function (k) { return k.label + " " + data[k.list].length + "件"; }).join("・") + (data.skipped ? "（名前の無い " + data.skipped + "件は飛ばします）" : "") + "。同じIDのものは上書き、それ以外は追加します。", "読み込む").then(function (ok) {
          if (!ok) return;
          var r = supMerge(data);
          toast("追加 " + r.added + "件・上書き " + r.updated + "件");
        });
      });
    });
    $("supSample").addEventListener("click", function () {
      var sample = {};
      C.SUP_KINDS.forEach(function (k) { sample[k.list] = (C.SUP_SAMPLE[k.list] || []).map(function (o) { return C.normalizeSupEntry(k.key, o); }); });
      var r = supMerge(sample);
      toast("架空の入力例を入れました（" + (r.added ? "追加" : "上書き") + "）。");
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && supSelId && !document.querySelector("dialog[open]")) supClose(); });
  }

  function bindOccupations() {
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && occSelId && !document.querySelector("dialog[open]")) occClose(); });
    $("occDetails").addEventListener("toggle", function () { if ($("occDetails").open) loadOccupations(); });
    ["occQuery", "occSkills"].forEach(function (id) { $(id).addEventListener("input", function () { occLimit = 30; renderOccupations(); }); });
    ["occEdition", "occSource", "occCategory", "occOptions"].forEach(function (id) { $(id).addEventListener("change", function () { occLimit = 30; renderOccupations(); }); });
    $("occTextImport").addEventListener("click", function () {
      pickJsonFile().then(function (text) {
        if (!text) return;
        var map;
        try { map = C.parseOccTexts(text); } catch (e) { toast("読み込めませんでした：" + e.message, "error"); return; }
        var t = occTexts(), n = 0, known = 0;
        Object.keys(map).forEach(function (id) { t[id] = map[id]; n++; if (occJob(id)) known++; });
        Store.save(); renderOccupations(); if (occSelId) renderOccDetail(false);
        toast("職業の説明を " + n + "件読み込みました" + (known < n ? "（データに無いID " + (n - known) + "件）" : "") + "。");
      });
    });
  }

  /* ---------- 配色ジェネレーター ---------- */

  var palCurrent = null, palHistory = [], palLocks = [], palTarget = -1;
  var DRAG_COLOR = "application/x-trpg-color", DRAG_SLOT = "application/x-trpg-pal-slot";

  function palName(c) {
    if (!colorRows) return null;
    if (!c._nm) c._nm = { ja: C.nearestColorName(colorRows, c, "ja"), en: C.nearestColorName(colorRows, c, "en") };
    return c._nm;
  }

  function palTextColor(c) {
    return C.contrastRatio(c, { r: 0, g: 0, b: 0 }) >= C.contrastRatio(c, { r: 255, g: 255, b: 255 }) ? "#1b1813" : "#fffdf8";
  }

  // 厳選配色（COLOURlovers 上位、CC BY-NC-SA 3.0）は選んだときに読み込む
  var CURATED_URL = "../../shared/color-palettes/colourlovers-top.json?v=20261130-01";
  var curatedData = null, curatedLoading = false;
  function loadCurated(done) {
    if (curatedLoading) return;
    curatedLoading = true;
    $("palCaption").textContent = "厳選配色を読み込み中…";
    fetch(CURATED_URL, { cache: "force-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) { curatedData = j.palettes || []; curatedLoading = false; done(); })
      .catch(function (e) { curatedLoading = false; $("palCaption").textContent = "厳選配色を読み込めませんでした（" + e.message + "）"; });
  }

  function generatePal(pushHistory) {
    var count = Number($("palCount").value) || 5;
    var locked = [];
    for (var i = 0; i < count; i++) locked.push(palLocks[i] && palCurrent && palCurrent.colors[i] ? palCurrent.colors[i].hex : null);
    var mode = $("palTheme").value;
    var cm = /^curated(?::(.+))?$/.exec(mode);
    if (cm && !curatedData) { loadCurated(function () { generatePal(pushHistory); }); return; }
    var p = cm ? C.generateCuratedPalette({ palettes: curatedData, mood: cm[1] || "", count: count, locked: locked })
      : C.generatePalette({ theme: mode, count: count, locked: locked });
    p.mode = $("palTheme").value; // おまかせ（""）かテーマ指定か。戻したときにセレクトも戻す
    if (pushHistory !== false && palCurrent) { palHistory.unshift(palCurrent); palHistory = palHistory.slice(0, 12); }
    palCurrent = p;
    palLocks = p.colors.map(function (c) { return c.locked; });
    if (palTarget >= p.colors.length) palTarget = -1;
    renderPalette();
  }

  // 配色の i 番目を指定の色に入れ替えて固定する（辞典からのドラッグ・クリック、枠どうしの入れ替えで使う）
  function placeColor(i, hex) {
    if (!palCurrent || i < 0 || i >= palCurrent.colors.length) return;
    var c = C.parseHex(hex);
    if (!c) return;
    var o = C.rgbToOklch(c);
    palHistory.unshift(palCurrent); palHistory = palHistory.slice(0, 12);
    var colors = palCurrent.colors.slice();
    colors[i] = { hex: c.hex, r: c.r, g: c.g, b: c.b, L: o.L, C: o.C, h: o.h, locked: true };
    palCurrent = { theme: palCurrent.theme, harmony: palCurrent.harmony, seed: palCurrent.seed, mode: palCurrent.mode, colors: colors };
    palLocks = palLocks.slice(); palLocks[i] = true;
    renderPalette();
  }

  function swapSlots(a, b) {
    if (!palCurrent || a === b) return;
    palHistory.unshift(palCurrent); palHistory = palHistory.slice(0, 12);
    var colors = palCurrent.colors.slice(), t = colors[a]; colors[a] = colors[b]; colors[b] = t;
    var lk = palLocks.slice(), tl = lk[a]; lk[a] = lk[b]; lk[b] = tl;
    palCurrent = { theme: palCurrent.theme, harmony: palCurrent.harmony, seed: palCurrent.seed, mode: palCurrent.mode, colors: colors };
    palLocks = lk;
    renderPalette();
  }

  function hasDragType(e, type) { return Array.prototype.indexOf.call(e.dataTransfer.types || [], type) >= 0; }

  function renderPalette() {
    if (!palCurrent) return;
    var p = palCurrent;
    $("palCaption").textContent = p.theme.label + "：" + p.theme.note + (p.harmony ? "（" + C.HARMONIES[p.harmony].label + "）" : "");
    var strip = clear($("palStrip"));
    var roles = C.paletteRoles(p.colors);
    p.colors.forEach(function (c, i) {
      var fg = palTextColor(c);
      var nm = palName(c);
      var lockBtn = el("button", { type: "button", class: "pal-icon", "aria-pressed": String(!!palLocks[i]), title: palLocks[i] ? "固定を外す" : "この色を固定", "aria-label": (palLocks[i] ? "固定を外す " : "固定する ") + c.hex, onclick: function () { palLocks[i] = !palLocks[i]; renderPalette(); } }, [svgIcon(palLocks[i] ? "lock" : "unlock")]);
      strip.appendChild(el("div", {
        class: "pal-swatch" + (palLocks[i] ? " locked" : "") + (palTarget === i ? " target" : ""), style: "background:" + c.hex + ";color:" + fg,
        draggable: "true", "data-slot": String(i), title: "クリックで入れ先に選ぶ／辞典の色や他の枠をドラッグして入れ替え",
        onclick: function (e) { if (e.target.closest("button")) return; palTarget = palTarget === i ? -1 : i; renderPalette(); },
        ondragstart: function (e) { e.dataTransfer.setData(DRAG_SLOT, String(i)); e.dataTransfer.setData("text/plain", c.hex); e.dataTransfer.effectAllowed = "move"; },
        ondragover: function (e) { if (hasDragType(e, DRAG_COLOR) || hasDragType(e, DRAG_SLOT)) { e.preventDefault(); e.dataTransfer.dropEffect = hasDragType(e, DRAG_SLOT) ? "move" : "copy"; } },
        ondragenter: function (e) { if (hasDragType(e, DRAG_COLOR) || hasDragType(e, DRAG_SLOT)) e.currentTarget.classList.add("drop-over"); },
        ondragleave: function (e) { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("drop-over"); },
        ondrop: function (e) {
          e.preventDefault();
          e.currentTarget.classList.remove("drop-over");
          var slot = e.dataTransfer.getData(DRAG_SLOT);
          if (slot !== "") { swapSlots(Number(slot), i); return; }
          var hex = e.dataTransfer.getData(DRAG_COLOR);
          if (hex) { placeColor(i, hex); toast(hex + " を配色の " + (i + 1) + " 番目に入れました（固定）。"); }
        }
      }, [
        el("div", { class: "pal-tools" }, [
          lockBtn,
          el("button", { type: "button", class: "pal-icon", title: "辞典で似た色を探す", "aria-label": c.hex + " に似た色を辞典で探す", onclick: function () {
            $("colorQuery").value = c.hex; colorFamilyKey = ""; colorLimit = 120; renderColorFamilies(); renderColors();
            $("colorQuery").scrollIntoView({ behavior: "smooth", block: "center" });
          } }, [svgIcon("search")])
        ]),
        el("button", { type: "button", class: "pal-hex", title: "クリックで色コードをコピー", text: c.hex.toUpperCase(), onclick: function () { copyText(c.hex, c.hex + " をコピーしました"); } }),
        nm && nm.ja ? el("span", { class: "pal-name", title: "いちばん近い和名（ΔE " + nm.ja.dist.toFixed(1) + "）", text: (nm.ja.dist > 6 ? "≈" : "") + nm.ja.row.name }) : el("span", { class: "pal-name", text: colorRows ? "" : "…" }),
        el("span", { class: "pal-role", title: "配色での役割の目安（ベース＝背景や文字、メイン・サブ＝面積の大きい色、アクセント＝少しだけ使う強い色）", text: roles[i] }),
        nm && nm.en ? el("span", { class: "pal-en", title: "いちばん近い英名（ΔE " + nm.en.dist.toFixed(1) + "）", text: nm.en.row.name }) : null
      ]));
    });
    $("palBackBtn").disabled = !palHistory.length;
    $("palToPcs").disabled = !visibleParticipants().length;
    var hist = clear($("palHistory"));
    palHistory.forEach(function (h, idx) {
      hist.appendChild(el("button", { type: "button", class: "pal-mini", title: h.theme.label + "：" + h.colors.map(function (c) { return c.hex; }).join(" "), "aria-label": "以前の配色に戻す（" + h.theme.label + "）", onclick: function () {
        palHistory.splice(idx, 1); palHistory.unshift(palCurrent); palCurrent = h;
        palLocks = h.colors.map(function () { return false; });
        $("palCount").value = String(h.colors.length);
        $("palTheme").value = h.mode || "";
        renderPalette();
      } }, h.colors.map(function (c) { return el("span", { style: "background:" + c.hex }); })));
    });
  }

  function palBack() {
    if (!palHistory.length) return;
    palCurrent = palHistory.shift();
    palLocks = palCurrent.colors.map(function () { return false; });
    $("palCount").value = String(palCurrent.colors.length);
    $("palTheme").value = palCurrent.mode || "";
    renderPalette();
  }

  function palNamesList() {
    return palCurrent.colors.map(function (c) {
      var nm = palName(c);
      return { hex: c.hex, name: nm && nm.ja ? nm.ja.row.name : "" };
    });
  }

  function updateStickyTop() {
    var nav = document.querySelector(".subnav");
    var top = nav ? Math.max(0, Math.round(nav.getBoundingClientRect().bottom)) : 0;
    if (nav && getComputedStyle(nav).position !== "sticky") top = 0;
    document.documentElement.style.setProperty("--sticky-top", (top + 10) + "px");
  }

  function bindPalette() {
    updateStickyTop();
    window.addEventListener("resize", updateStickyTop);
    var sel = $("palTheme");
    sel.appendChild(el("optgroup", { label: "厳選配色（COLOURlovers 上位992）" }, [el("option", { value: "curated", text: "厳選からおまかせ" })].concat(C.CURATED_MOODS.map(function (m) { return el("option", { value: "curated:" + m.key, text: "厳選：" + m.label }); }))));
    C.PALETTE_GROUPS.forEach(function (g) {
      var themes = C.PALETTE_THEMES.filter(function (t) { return t.group === g.key; });
      sel.appendChild(el("optgroup", { label: g.label + "（" + themes.length + "）" }, [el("option", { value: "group:" + g.key, text: g.label + "からおまかせ" })].concat(themes.map(function (t) { return el("option", { value: t.key, text: t.label }); }))));
    });
    $("palGenBtn").addEventListener("click", function () { generatePal(); });
    $("palBackBtn").addEventListener("click", palBack);
    sel.addEventListener("change", function () { palLocks = []; generatePal(); });
    $("palCount").addEventListener("change", function () { generatePal(); });
    $("palCopyHex").addEventListener("click", function () { copyText(palCurrent.colors.map(function (c) { return c.hex; }).join(" "), "色コードをコピーしました"); });
    $("palCopyCss").addEventListener("click", function () {
      var lines = palNamesList().map(function (x, i) { return "  --color-" + (i + 1) + ": " + x.hex + ";" + (x.name ? " /* " + x.name + " */" : ""); });
      copyText(":root {\n" + lines.join("\n") + "\n}", "CSS変数をコピーしました");
    });
    $("palToPcs").addEventListener("click", function () {
      var ps = visibleParticipants();
      if (!ps.length || !palCurrent) return;
      ps.forEach(function (p, i) { p.color = palCurrent.colors[i % palCurrent.colors.length].hex; });
      touch(); renderAll();
      toast(ps.length + "人の探索者に配色を配りました。");
    });
    document.addEventListener("keydown", function (e) {
      if (e.code !== "Space" && e.key !== " ") return;
      if (!$("colorDetails").open || $("dialog").open) return;
      var a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|A)$/.test(a.tagName) && a.id !== "palGenBtn") return;
      var r = $("palBox").getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      generatePal();
    });
  }

  /* ---------- テーマカラー検索 ---------- */

  var colorRows = null, colorMeta = null, colorLoading = false, colorLimit = 120, colorFamilyKey = "";
  var COLOR_URLS = ["../../shared/color-names/colors-ja.json?v=20261130-02", "../../shared/color-names/colors-en.json?v=20261130-02"];

  function loadColors() {
    if (colorRows || colorLoading) return;
    colorLoading = true;
    $("colorResults").textContent = "色データを読み込んでいます…";
    Promise.all(COLOR_URLS.map(function (u) {
      return fetch(u, { cache: "force-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    })).then(function (d) {
      var ja = d[0], en = d[1];
      colorMeta = { ja: ja.meta, en: en.meta };
      colorRows = ja.colors.map(function (c) {
        return { name: c.n, sub: [c.k, c.r, c.e].filter(Boolean).join(" / "), kana: c.k, hex: "#" + c.h, lang: "ja", src: c.s, jis: !!c.j };
      }).concat(en.colors.map(function (c) { return { name: c[0], sub: "", hex: "#" + c[1], lang: "en", src: c[2] }; }));
      renderColorLegend();
      renderColors();
      renderPalette();
    }).catch(function (e) {
      $("colorResults").textContent = "色データを読み込めませんでした（" + e.message + "）。";
    }).then(function () { colorLoading = false; });
  }

  function colorSourceTitle(row) {
    if (!colorMeta) return "";
    var list = row.lang === "ja" ? colorMeta.ja.sources : colorMeta.en.sources;
    var s = row.lang === "ja" ? list.filter(function (x) { return x.key === row.src; })[0] : list[row.src];
    return s ? s.title : "";
  }

  function renderColorLegend() {
    var box = clear($("colorLegend"));
    var n = { ja: 0, en: 0 };
    colorRows.forEach(function (r) { n[r.lang]++; });
    box.appendChild(document.createTextNode("和名 " + n.ja + "色・英名 " + n.en.toLocaleString() + "色。色コードを入れると近い色の順に並べます（数字は色差 ΔE、小さいほど近い）。系統は明るさと色相からの機械的な分け方です。出典："));
    colorMeta.ja.sources.concat(colorMeta.en.sources).forEach(function (s, i) {
      if (i) box.appendChild(document.createTextNode("、"));
      box.appendChild(el("a", { href: s.url, target: "_blank", rel: "noopener", text: s.title }));
      box.appendChild(document.createTextNode("（" + s.license + "）"));
    });
    box.appendChild(document.createTextNode("。英語版Wikipedia由来の和名の読みはローマ字からの自動変換です。"));
  }

  function renderColorFamilies() {
    var box = clear($("colorFamilies"));
    [{ key: "", label: "すべて" }].concat(C.COLOR_FAMILIES).forEach(function (f) {
      box.appendChild(el("button", { type: "button", class: "chip fam-chip", "data-fam": f.key, "aria-pressed": String(colorFamilyKey === f.key), text: f.label, onclick: function () {
        colorFamilyKey = f.key; colorLimit = 120; renderColorFamilies(); renderColors();
      } }));
    });
  }

  function renderColorActions() {
    var sel = $("colorAction"), cur = sel.value;
    clear(sel);
    sel.appendChild(el("option", { value: "copy", text: "クリックで色コードをコピー" }));
    sel.appendChild(el("option", { value: "copyName", text: "クリックで「色名 色コード」をコピー" }));
    sel.appendChild(el("option", { value: "palette", text: "クリックで配色の選んだ枠に入れる" }));
    T().participants.forEach(function (p) { sel.appendChild(el("option", { value: "pc:" + p.id, text: "クリックで " + displayName(p, "short") + " の色にする" })); });
    sel.value = Array.prototype.some.call(sel.options, function (o) { return o.value === cur; }) ? cur : "copy";
  }

  function pickColor(row) {
    var act = $("colorAction").value;
    if (act.indexOf("pc:") === 0) {
      var p = T().participants.filter(function (x) { return "pc:" + x.id === act; })[0];
      if (!p) return;
      p.color = row.hex; touch(); renderAll();
      toast(displayName(p, "short") + " の色を " + row.name + "（" + row.hex + "）にしました。");
    } else if (act === "palette") {
      if (!palCurrent) return;
      var slot = palTarget >= 0 ? palTarget : palLocks.indexOf(false);
      if (slot < 0) { toast("入れる枠がありません。配色の枠をクリックして選んでください。", "warn"); return; }
      placeColor(slot, row.hex);
      toast(row.name + " を配色の " + (slot + 1) + " 番目に入れました（固定）。");
    } else if (act === "copyName") copyText(row.name + " " + row.hex, row.name + " をコピーしました");
    else copyText(row.hex, row.hex + " をコピーしました");
  }

  function renderColors() {
    renderColorActions();
    if (!colorRows) return;
    var q = $("colorQuery").value;
    var res = C.searchColors(colorRows, { query: q, lang: $("colorLang").value, family: colorFamilyKey });
    $("colorCount").textContent = res.length.toLocaleString() + "色";
    var box = clear($("colorResults"));
    if (!res.length) { box.appendChild(el("p", { class: "muted", text: "当てはまる色がありません。" })); return; }
    var grid = el("div", { class: "color-grid" });
    res.slice(0, colorLimit).forEach(function (r) {
      var row = r.row, c = row._rgb;
      var dark = C.contrastRatio(c, { r: 0, g: 0, b: 0 }) >= C.contrastRatio(c, { r: 255, g: 255, b: 255 });
      grid.appendChild(el("div", { class: "color-tile" + (row.lang === "ja" ? " ja" : "") }, [
        el("button", { type: "button", class: "color-swatch" + (dark ? " on-light" : " on-dark"), style: "background:" + row.hex, title: colorSourceTitle(row) + (row.jis ? "（JIS慣用色名）" : "") + "／配色の枠へドラッグで入れ替え", draggable: "true",
          ondragstart: function (e) { e.dataTransfer.setData(DRAG_COLOR, row.hex); e.dataTransfer.setData("text/plain", row.hex); e.dataTransfer.effectAllowed = "copy"; },
          onclick: function () { pickColor(row); } }, [
          el("span", { class: "color-name", text: row.name }),
          row.kana || row.jis ? el("span", { class: "color-kana", text: (row.kana || "") + (row.jis ? "　JIS" : "") }) : null,
          el("span", { class: "color-hex", text: row.hex + (r.dist != null ? "　ΔE " + r.dist.toFixed(1) : "") })
        ]),
        el("button", { type: "button", class: "btn ghost small color-near", text: "似た色", "aria-label": row.name + " に似た色を探す", onclick: function () {
          $("colorQuery").value = row.hex; colorFamilyKey = ""; colorLimit = 120; renderColorFamilies(); renderColors();
          $("colorQuery").scrollIntoView({ block: "nearest" });
        } })
      ]));
    });
    box.appendChild(grid);
    if (res.length > colorLimit) {
      box.appendChild(el("button", { type: "button", class: "btn ghost small", text: "さらに表示（残り " + (res.length - colorLimit).toLocaleString() + "色）", onclick: function () { colorLimit += 240; renderColors(); } }));
    }
  }

  function bindColors() {
    renderColorFamilies();
    $("colorDetails").addEventListener("toggle", function () {
      if (!$("colorDetails").open) return;
      updateStickyTop();
      if (!palCurrent) generatePal(false);
      loadColors();
    });
    var timer = null;
    $("colorQuery").addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { colorLimit = 120; renderColors(); }, 120); });
    $("colorLang").addEventListener("change", function () { colorLimit = 120; renderColors(); });
  }

  /* ---------- コマ出力 ---------- */

  function komaBase(c) {
    var k = C.parseKoma(c.raw);
    if (k) return { koma: k, from: "取り込んだコマJSON", rawCommands: k.data.commands || "" };
    if (c.raw && Schema.toKomaJson) {
      try {
        var built = Schema.toKomaJson(c.raw, { injectMotherTongue: true });
        var ex = Parser.extractPaletteText(c.raw);
        // キャラシから作るコマは、もともとチャパレ整形ツールと同じ方式で整理済み
        return { koma: built, from: "取り込んだキャラシ", rawCommands: ex.text || built.data.commands || "", organized: built.data.commands || "" };
      } catch (e) { /* fallthrough */ }
    }
    var st = C.komaFromStored(c);
    return { koma: st, from: "登録済みの値（チャットパレットは技能の単一判定のみ）", rawCommands: st.data.commands || "" };
  }

  // CoCチャパレ整形ツールv2 と同じ方式（shared/coc-palette/parser.js）でチャットパレットを整理する
  // 「//目星=80」のようなパレット変数で書かれた判定（CCB<={目星}）は、先に値へ置き換えてから整理する。
  // 整形ツールは {…} の閾値を読めず「//目星 = {」を作ってしまうため。変数の行は整理後のパラメータ化欄で作り直される。
  function resolvePaletteVars(text) {
    var vars = {}, keep = [];
    String(text || "").replace(/\r\n/g, "\n").split("\n").forEach(function (line) {
      var m = /^\/\/\s*(.+?)\s*=\s*(-?\d+)\s*$/.exec(line.trim());
      if (m) vars[m[1]] = m[2]; else keep.push(line);
    });
    if (!Object.keys(vars).length) return String(text || "");
    return keep.join("\n").replace(/<=\s*\{([^{}]+)\}/g, function (all, name) {
      return Object.prototype.hasOwnProperty.call(vars, name.trim()) ? "<=" + vars[name.trim()] : all;
    });
  }
  function organizePalette(text, edition) {
    var ex = Parser.extractPaletteText(resolvePaletteVars(text));
    if (!ex.text) return String(text || "");
    var ed = edition === "6e" || edition === "7e" ? edition : Parser.detectEdition(ex.text);
    return Parser.buildOutput(ex.text, ed, {});
  }
  // 整形ツールの「よく使うコマンドを追加」と同じ先頭行
  function paletteAddPrefix(edition) {
    var cmds = [":HP-", ":SAN-"];
    if (edition !== "7e") cmds.push("RESB(X-Y)", "CBRB(x, y)");
    return cmds.join("\n");
  }

  var komaPalOpts = { organize: true, addCommands: false };
  function komaDialog(p) {
    var c = charOf(p);
    var base = komaBase(c);
    var edition = c.edition === "7e" ? "7e" : c.edition === "6e" ? "6e" : null;
    var cur = el("input", { type: "checkbox", checked: true });
    var org = el("input", { type: "checkbox", checked: komaPalOpts.organize });
    var add = el("input", { type: "checkbox", checked: komaPalOpts.addCommands });
    var out = el("textarea", { rows: "10", readonly: true, class: "koma-out", "aria-label": "コマJSON" });
    var pal = el("textarea", { rows: "10", readonly: true, class: "koma-out", "aria-label": "チャットパレット" });
    var organized = null;
    function palette() {
      var text;
      if (org.checked) {
        if (organized === null) organized = base.organized != null ? base.organized : organizePalette(base.rawCommands, edition);
        text = organized;
      } else text = base.rawCommands;
      if (add.checked) text = paletteAddPrefix(edition || Parser.detectEdition(text)) + "\n\n" + text;
      return text;
    }
    function render() {
      komaPalOpts.organize = org.checked; komaPalOpts.addCommands = add.checked;
      var k = C.applyKomaState(base.koma, p.state, p.max, { current: cur.checked });
      k.data.commands = palette();
      out.value = JSON.stringify(k);
      pal.value = k.data.commands;
    }
    [cur, org, add].forEach(function (n) { n.addEventListener("change", render); });
    render();
    var body = el("div", { class: "koma-pc" }, [
      el("div", { class: "koma-pc-checks" }, [
        el("label", { class: "check" }, [cur, " いまのHP・MP・SANを反映する（コマに幸運欄があれば幸運も。オフなら取込時の値）"]),
        el("label", { class: "check" }, [org, " チャットパレットを整理する"]),
        el("label", { class: "check" }, [add, " よく使うコマンドを先頭に足す（:HP- :SAN-" + (edition === "7e" ? "" : "、RESB・CBRB") + "）"])
      ]),
      field("コマJSON", out),
      field("チャットパレット", pal)
    ]);
    openDialog((c.name || "名称未設定") + " のコマ", body, [
      { label: "閉じる", value: "cancel" },
      { label: "チャットパレットだけをコピー", value: "pal", kind: "ghost" },
      { label: "コマJSONをコピー", value: "copy" }
    ]);
    // コピーのボタンはダイアログを閉じずにコピーだけする
    var acts = $("dialogActions");
    [["pal", function () { copyText(pal.value, "チャットパレットをコピーしました"); }],
     ["copy", function () { copyText(out.value, "コマJSONをコピーしました"); }]].forEach(function (a) {
      var b = acts.querySelector('button[value="' + a[0] + '"]');
      b.type = "button";
      b.addEventListener("click", a[1]);
    });
  }

  function bindSkillControls() {
    function bind(id, key, kind) {
      var node = $(id);
      node.addEventListener(kind === "text" ? "input" : "change", function () {
        var s = T().ui.skill;
        s[key] = node.type === "checkbox" ? node.checked : node.value;
        touch(); renderSkills();
      });
    }
    bind("skillQuery", "query", "text");
    bind("skillFilter", "filter");
    bind("skillSort", "sort");
    bind("skillFill", "fill");
    bind("skillRare", "rare");
    bind("skillStarFilled", "starFilled");
    bind("skillThreshold", "threshold", "text");
  }

  function syncSkillControls() {
    var s = T().ui.skill;
    $("skillQuery").value = s.query || "";
    $("skillFilter").value = s.filter;
    $("skillSort").value = s.sort;
    $("skillFill").checked = !!s.fill;
    $("skillRare").checked = !!s.rare;
    $("skillStarFilled").checked = s.starFilled !== false;
    $("skillThreshold").value = s.threshold;
  }

  /* ---------- チェックリスト ---------- */

  function addChecklist(lines, forceHeading) {
    if (isArchived()) return;
    var items = T().checklist.items;
    var n = 0;
    lines.forEach(function (line) {
      var parsed = forceHeading ? (line.trim() ? { kind: "heading", text: line.trim() } : null) : C.parseChecklistLine(line);
      if (!parsed) return;
      items.push(Object.assign({ id: C.uid("ck"), value: parsed.kind === "choice" ? "" : false, byChar: {} }, parsed));
      n++;
    });
    if (n) { touch(); renderChecklist(); }
    return n;
  }

  function renderChecklist() {
    var cl = T().checklist;
    var ps = visibleParticipants();
    var perChar = cl.perChar && ps.length > 0;
    $("checkPerChar").checked = !!cl.perChar;
    $("checkOpenOnly").checked = !!cl.openOnly;
    var prog = C.checklistProgress(cl.items, perChar, ps.map(function (p) { return p.id; }));
    $("checkCount").textContent = prog.total ? prog.done + "/" + prog.total : "";
    $("navCheck").textContent = "チェック " + prog.done + "/" + prog.total;
    var box = clear($("checkList"));
    if (!cl.items.length) { box.appendChild(el("p", { class: "empty muted", text: "項目がありません。上の欄から追加してください。" })); return; }
    var list = el("ul", { class: "check-list" });
    cl.items.forEach(function (it, idx) {
      var done = it.kind === "heading" ? false : perChar
        ? ps.every(function (p) { var v = it.byChar[p.id]; return it.kind === "choice" ? !!v : v === true; })
        : (it.kind === "choice" ? !!it.value : it.value === true);
      if (cl.openOnly && done) return;
      var tools = el("span", { class: "item-tools" }, [
        el("button", { type: "button", class: "icon-btn", text: "↑", "aria-label": "上へ", disabled: idx === 0, onclick: function () { moveItem(idx, -1); } }),
        el("button", { type: "button", class: "icon-btn", text: "↓", "aria-label": "下へ", disabled: idx === cl.items.length - 1, onclick: function () { moveItem(idx, 1); } }),
        el("button", { type: "button", class: "icon-btn", text: "×", "aria-label": "削除", onclick: function () { cl.items.splice(idx, 1); touch(); renderChecklist(); } })
      ]);
      if (it.kind === "heading") { list.appendChild(el("li", { class: "heading" }, [el("span", { text: it.text }), tools])); return; }
      var controls;
      function control(get, set, who) {
        if (it.kind === "choice") {
          var sel = el("select", { "aria-label": it.text + (who ? "（" + who + "）" : "") }, [el("option", { value: "", text: "—" })].concat(it.options.map(function (o) { return el("option", { value: o, text: o, selected: get() === o }); })));
          sel.addEventListener("change", function () { set(sel.value); touch(); renderChecklist(); });
          return sel;
        }
        var cb = el("input", { type: "checkbox", checked: get() === true, "aria-label": it.text + (who ? "（" + who + "）" : "") });
        cb.addEventListener("change", function () { set(cb.checked); touch(); renderChecklist(); });
        return cb;
      }
      if (perChar) {
        controls = el("span", { class: "per-char" }, ps.map(function (p) {
          return el("label", { class: "pc-check", style: "--pc:" + p.color, title: displayName(p) }, [
            control(function () { return it.byChar[p.id]; }, function (v) { it.byChar[p.id] = v; }, displayName(p)),
            el("span", { class: "dot", style: "background:" + p.color })
          ]);
        }));
      } else {
        controls = control(function () { return it.value; }, function (v) { it.value = v; });
      }
      list.appendChild(el("li", { class: done ? "done" : "" }, [
        it.kind === "choice" ? el("span", { class: "item-text", text: it.text }) : null,
        it.kind === "check" && !perChar ? el("label", { class: "check grow" }, [controls, el("span", { class: "item-text", text: it.text })]) : null,
        it.kind === "check" && perChar ? el("span", { class: "item-text", text: it.text }) : null,
        it.kind === "choice" || perChar ? controls : null,
        tools
      ]));
    });
    box.appendChild(list);
  }

  function moveItem(i, d) {
    var items = T().checklist.items;
    var j = i + d;
    if (j < 0 || j >= items.length) return;
    var tmp = items[i]; items[i] = items[j]; items[j] = tmp;
    touch(); renderChecklist();
  }

  function setAllChecks(value) {
    var cl = T().checklist;
    var ps = visibleParticipants();
    cl.items.forEach(function (it) {
      if (it.kind !== "check") return;
      if (cl.perChar) ps.forEach(function (p) { it.byChar[p.id] = value; });
      else it.value = value;
    });
    touch(); renderChecklist();
  }

  /* ---------- choice ---------- */

  function renderChoice() {
    var ch = T().choice;
    ch.excluded = ch.excluded || [];
    var ps = visibleParticipants();
    var chips = clear($("choiceChips"));
    ps.forEach(function (p) {
      var on = ch.excluded.indexOf(p.id) < 0;
      chips.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": String(on), onclick: function () {
        var i = ch.excluded.indexOf(p.id);
        if (i >= 0) ch.excluded.splice(i, 1); else ch.excluded.push(p.id);
        touch(); renderChoice();
      } }, [el("span", { class: "dot", style: "background:" + p.color }), displayName(p, ch.nameMode)]));
    });
    if (!ps.length) chips.appendChild(el("span", { class: "muted", text: "探索者を登録すると候補になります。" }));
    $("choiceCount").value = ch.count;
    $("choiceSecret").checked = !!ch.secret;
    $("choiceComment").value = ch.comment || "";
    $("choiceNameMode").value = ch.nameMode || "name";
    var names = ps.filter(function (p) { return ch.excluded.indexOf(p.id) < 0; }).map(function (p) { return displayName(p, ch.nameMode); });
    var r = C.choiceCommand(names, ch.count, ch.secret, ch.comment);
    $("choiceOut").textContent = r.ok ? r.command : r.error;
    $("choiceOut").classList.toggle("error", !r.ok);
    $("choiceCopy").disabled = !r.ok;
    $("choiceNote").textContent = (Number(ch.count) > 1 || ch.secret)
      ? "選ぶ数2以上（choice2[…]）とシークレット（先頭のS）はBCDiceの書式です。ココフォリアでの動作はまだ実機で確かめていません。"
      : "";
  }

  function bindChoice() {
    function upd(fn) { return function () { fn(T().choice); touch(); renderChoice(); }; }
    $("choiceCount").addEventListener("input", upd(function (ch) { ch.count = Number($("choiceCount").value) || 1; }));
    $("choiceSecret").addEventListener("change", upd(function (ch) { ch.secret = $("choiceSecret").checked; }));
    $("choiceNameMode").addEventListener("change", upd(function (ch) { ch.nameMode = $("choiceNameMode").value; }));
    $("choiceComment").addEventListener("change", upd(function (ch) { ch.comment = $("choiceComment").value; }));
    $("choiceComment").addEventListener("input", function () {
      var ch = T().choice; ch.comment = $("choiceComment").value;
      var ps = visibleParticipants().filter(function (p) { return (ch.excluded || []).indexOf(p.id) < 0; });
      var r = C.choiceCommand(ps.map(function (p) { return displayName(p, ch.nameMode); }), ch.count, ch.secret, ch.comment);
      $("choiceOut").textContent = r.ok ? r.command : r.error;
      Store.save();
    });
    $("choiceCopy").addEventListener("click", function () { copyText($("choiceOut").textContent); });
  }

  /* ---------- ダイス表 ---------- */

  function currentDice() {
    var d = T().dice;
    return d.tables.find(function (x) { return x.id === d.current; }) || null;
  }

  function renderDice() {
    var d = T().dice;
    if (!d.tables.length) { d.tables.push({ id: C.uid("dt"), name: "", text: "" }); d.current = d.tables[0].id; }
    if (!currentDice()) d.current = d.tables[0].id;
    var tabs = clear($("diceTabs"));
    d.tables.forEach(function (tb) {
      var n = C.parseDiceTableLines(tb.text).length;
      tabs.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": String(tb.id === d.current), onclick: function () { d.current = tb.id; touch(); renderDice(); } }, [(tb.name || "名称未設定") + " ", el("b", { text: String(n) })]));
    });
    tabs.appendChild(el("button", { type: "button", class: "chip", text: "＋ 新しい表", onclick: function () {
      var nt = { id: C.uid("dt"), name: "", text: "" }; d.tables.push(nt); d.current = nt.id; touch(); renderDice(); $("diceName").focus();
    } }));
    var cur = currentDice();
    if (document.activeElement !== $("diceName")) $("diceName").value = cur.name;
    if (document.activeElement !== $("diceItems")) $("diceItems").value = cur.text;
    updateDiceOut();
  }

  function updateDiceOut() {
    var cur = currentDice();
    var items = C.parseDiceTableLines(cur.text);
    var out = C.diceTableText(cur.name, items);
    $("diceOut").textContent = out || "（結果を入力すると、ここにダイス表が表示されます）";
    $("diceOut").classList.toggle("muted", !out);
    $("diceCopy").disabled = !out;
    var r = C.choiceCommand(items, 1, false, cur.name);
    $("diceChoiceCopy").disabled = !items.length || !r.ok;
    $("diceChoiceCopy").title = r.ok ? r.command : (items.length ? r.error : "");
  }

  function bindDice() {
    var presets = window.GMDicePresets || [];
    presets.forEach(function (pr, i) { $("dicePreset").appendChild(el("option", { value: String(i), text: pr.name + "（" + pr.items.length + "）" })); });
    $("dicePreset").addEventListener("change", function () {
      var pr = presets[Number($("dicePreset").value)];
      $("dicePreset").value = "";
      if (!pr) return;
      var d = T().dice, cur = currentDice();
      // 空の表を開いているときはそこに入れる。それ以外は新しい表として足す
      if (cur && !cur.name && !String(cur.text || "").trim()) { cur.name = pr.name; cur.text = pr.items.join("\n"); }
      else { var nt = { id: C.uid("dt"), name: pr.name, text: pr.items.join("\n") }; d.tables.push(nt); d.current = nt.id; }
      touch(); renderDice();
      toast("「" + pr.name + "」を追加しました。");
    });
    $("diceName").addEventListener("input", function () { currentDice().name = $("diceName").value; Store.save(); updateDiceOut(); });
    $("diceName").addEventListener("change", function () { touch(); renderDice(); });
    $("diceItems").addEventListener("input", function () { currentDice().text = $("diceItems").value; Store.save(); updateDiceOut(); });
    $("diceItems").addEventListener("change", function () { touch(); renderDice(); });
    $("diceCopy").addEventListener("click", function () { copyText($("diceOut").textContent); });
    $("diceChoiceCopy").addEventListener("click", function () {
      var cur = currentDice();
      var r = C.choiceCommand(C.parseDiceTableLines(cur.text), 1, false, cur.name);
      if (r.ok) copyText(r.command); else toast(r.error, "error");
    });
    $("diceDelete").addEventListener("click", function () {
      var cur = currentDice();
      confirmDialog("表を削除", "「" + (cur.name || "名称未設定") + "」を削除します。", "削除", true).then(function (ok) {
        if (!ok) return;
        var d = T().dice;
        d.tables = d.tables.filter(function (x) { return x !== cur; });
        d.current = d.tables.length ? d.tables[0].id : null;
        touch(); renderDice();
      });
    });
    $("diceExport").addEventListener("click", function () {
      var data = { format: "trpg-dice-tables.v1", exportedAt: Store.nowIso(), tables: T().dice.tables.map(function (x) { return { name: x.name, items: C.parseDiceTableLines(x.text) }; }) };
      download("dice-tables.json", JSON.stringify(data, null, 2));
    });
    $("diceImport").addEventListener("click", function () {
      pickJsonFile().then(function (text) {
        if (!text) return;
        try {
          var data = JSON.parse(text);
          var list = Array.isArray(data) ? data : data.tables;
          if (!Array.isArray(list)) throw new Error("tables がありません");
          var n = 0;
          list.forEach(function (x) {
            if (!x || typeof x !== "object") return;
            var items = Array.isArray(x.items) ? x.items.map(String) : C.parseDiceTableLines(x.text);
            T().dice.tables.push({ id: C.uid("dt"), name: String(x.name || ""), text: items.join("\n") });
            n++;
          });
          touch(); renderDice();
          toast(n + "個の表を読み込みました。");
        } catch (e) { toast("読み込めませんでした：" + e.message, "error"); }
      });
    });
  }

  /* ---------- 卓報告・ログ ---------- */

  function reportOpts() {
    var t = T();
    var r = t.report;
    var pcs = visibleParticipants().filter(function (p) { return p.role === "PC"; }).map(function (p) {
      var c = charOf(p);
      return { name: c.name, pl: p.pl, ho: p.ho, edition: c.edition };
    });
    return { scenario: r.scenario, kp: r.kp || t.kp, edition: r.edition, date: r.date, participants: pcs };
  }

  function renderReport() {
    var r = T().report;
    if (document.activeElement !== $("repScenario")) $("repScenario").value = r.scenario || "";
    if (document.activeElement !== $("repKp")) $("repKp").value = r.kp || T().kp || "";
    $("repEdition").value = r.edition || "auto";
    $("repDate").value = r.date || "";
    if (document.activeElement !== $("repOut")) $("repOut").value = C.reportText(reportOpts());
  }

  function bindReport() {
    [["repScenario", "scenario"], ["repKp", "kp"], ["repEdition", "edition"], ["repDate", "date"]].forEach(function (pair) {
      $(pair[0]).addEventListener("input", function () { T().report[pair[1]] = $(pair[0]).value; Store.save(); $("repOut").value = C.reportText(reportOpts()); });
    });
    $("repCopy").addEventListener("click", function () { copyText($("repOut").value); });
    $("repSend").addEventListener("click", function () {
      var opts = reportOpts();
      var existing = null;
      try { existing = localStorage.getItem(REPORT_PENDING_IMPORT_KEY); } catch (e) { existing = null; }
      var msg = "卓報告ジェネレーターに、シナリオ名・版・KP・PC名・PL名・日付を渡して開きます。HO・SAN・メモは渡しません。" + (existing ? "\n\nまだ取り込まれていない卓報告データがあるため、上書きします。" : "");
      confirmDialog("卓報告ジェネレーターへ送る", msg, "送って開く").then(function (ok) {
        if (!ok) return;
        var payload = C.reportPendingImport(opts, Store.nowIso());
        try { localStorage.setItem(REPORT_PENDING_IMPORT_KEY, JSON.stringify(payload)); }
        catch (e) { toast("ブラウザに書き込めませんでした。テキストをコピーして使ってください。", "error"); return; }
        window.open("../session-report-generator/", "_blank", "noopener");
      });
    });

    $("logFile").addEventListener("change", function () {
      var f = $("logFile").files && $("logFile").files[0];
      if (!f) return;
      if (f.size > 8 * 1024 * 1024) { toast("ログが大きすぎます（8MBまで）。", "error"); return; }
      f.text().then(function (text) { $("logText").value = text; toast("「" + f.name + "」を読み込みました（" + Math.round(f.size / 1024) + "KB）。"); analyzeLog(); collapseLogText(); });
    });
    function send(target, url) {
      var text = $("logText").value;
      if (!text.trim()) { toast("ログを貼り付けるか、ファイルを読み込んでください。", "warn"); return; }
      var payload = C.sessionLogTransfer({ target: target, sessionName: T().report.scenario || T().name, text: text }, Store.nowIso());
      try { localStorage.setItem(SESSION_LOG_TRANSFER_KEY, JSON.stringify(payload)); }
      catch (e) { toast("ログが大きくてブラウザに一時保存できませんでした。相手のツールに直接貼り付けてください。", "error"); return; }
      window.open(url + "?import=session-log&from=coc-gm-session-monitor&transfer=localStorage", "_blank", "noopener");
    }
    $("sendGrowth").addEventListener("click", function () { send("coc-growth-checker", "../coc-growth-checker/"); });
    $("sendDice").addEventListener("click", function () { send("dice-stat-analyst", "../dice-stat-analyst/"); });
    // 貼り付け・入力・ファイル読み込みのたびに自動で解析する（大きなログでも打鍵ごとに走らないよう少し待つ）
    var logTimer = null;
    // 「解析」：解析してログ欄を小さくたたみ、成長判定の候補を広く見せる。ログ欄をクリックすると元の大きさに戻る
    $("logAnalyzeBtn").addEventListener("click", function () { analyzeLog(); collapseLogText(); });
    $("logText").addEventListener("focus", function () { $("logText").classList.remove("is-collapsed"); });
    $("logText").addEventListener("input", function () {
      clearTimeout(logTimer);
      logTimer = setTimeout(function () { analyzeLog(true); }, 300);
    });
    ["growthMode", "growthParam", "logPcOnly", "logMinOn", "logMin"].forEach(function (id) { $(id).addEventListener("change", renderLogResult); });
    $("logMin").addEventListener("input", renderLogResult);
  }

  /* ---------- 卓後ログの解析（shared/session-log） ---------- */

  var GrowthLog = window.TrpgSessionLog && window.TrpgSessionLog.growth;
  var DiceLog = window.TrpgSessionLog && window.TrpgSessionLog.dice;
  var logAnalysis = null; // { growthRolls, dice: { rolls, detectedEdition }, labels } — メモリだけ、保存しない
  var REASON_LABELS = { success: "成功", critical: "クリティカル", fumble: "ファンブル", initial: "初期値成功" };

  function collapseLogText() {
    if (!logAnalysis) return;
    var t = $("logText");
    t.classList.add("is-collapsed");
    t.blur();
    t.scrollTop = 0;
  }
  function analyzeLog(quiet) {
    var raw = $("logText").value;
    if (!raw.trim()) {
      logAnalysis = null; renderLogResult();
      if (!quiet) toast("ログを貼り付けるか、ファイルを読み込んでください。", "warn");
      return;
    }
    if (!GrowthLog || !DiceLog) { toast("解析部品を読み込めませんでした。", "error"); return; }
    try {
      var text = GrowthLog.normalizeEscapedNewlines(raw);
      var dice = DiceLog.analyzeText(text); // 成長側と同じく、エスケープされた改行を戻した本文で解析する
      logAnalysis = {
        growthRolls: GrowthLog.parseRolls(text),
        dice: dice,
        labels: dice.rolls.map(function (r) { return DiceLog.classifyRoll(r, { detectedEdition: dice.detectedEdition }); })
      };
    } catch (e) {
      logAnalysis = null;
      toast("ログを解析できませんでした：" + e.message, "error");
    }
    renderLogResult();
  }

  function renderLogResult() {
    var box = clear($("logResult"));
    if (!logAnalysis) { $("logSummary").textContent = ""; return; }
    var a = logAnalysis;
    var ps = T().participants;
    var names = [];
    a.growthRolls.concat(a.dice.rolls).forEach(function (r) { var n = r.character || "不明"; if (names.indexOf(n) < 0) names.push(n); });
    var map = C.matchLogNames(names, ps.map(function (p) { return { id: p.id, name: charOf(p).name }; }));
    var matched = names.filter(function (n) { return map[n]; });
    var pcOnly = $("logPcOnly").checked && matched.length > 0;
    // 足切り：判定（ダイス解析で数えたロール）が最低数に満たないキャラは、成長候補・集計ともに出さない
    var minRolls = $("logMinOn").checked ? Math.max(0, parseInt($("logMin").value, 10) || 0) : 0;
    var rollCount = {};
    a.dice.rolls.forEach(function (r) { var n = r.character || "不明"; rollCount[n] = (rollCount[n] || 0) + 1; });
    var cut = names.filter(function (n) { return (!pcOnly || map[n]) && (rollCount[n] || 0) < minRolls; });
    function keep(n) { return (!pcOnly || !!map[n]) && (rollCount[n] || 0) >= minRolls; }
    function who(n) {
      var p = map[n] && ps.find(function (x) { return x.id === map[n]; });
      return el("span", { class: "log-who" }, [
        p ? el("span", { class: "dot", style: "background:" + p.color }) : null,
        el("b", { text: n }),
        p && charOf(p).name !== n ? el("span", { class: "muted", text: " → " + displayName(p) }) : null
      ]);
    }
    $("logSummary").textContent = (a.dice.detectedEdition === "7e" ? "7版" : "6版") + "のログ・判定 " + a.dice.rolls.length + "件・" + names.length + "人（探索者と対応 " + matched.length + "人）" + (cut.length ? "・判定" + minRolls + "回未満の" + cut.length + "人を除外" : "");
    if (!a.growthRolls.length && !a.dice.rolls.length) { box.appendChild(el("p", { class: "muted", text: "判定のロールが見つかりませんでした。" })); return; }

    // 成長判定の候補
    var mode = $("growthMode").value;
    var cands = GrowthLog.buildGrowthCandidates(a.growthRolls, mode, $("growthParam").checked).filter(function (c) { return keep(c.character); });
    var grouped = {}, order = [];
    cands.forEach(function (c) { if (!grouped[c.character]) { grouped[c.character] = []; order.push(c.character); } grouped[c.character].push(c); });
    var textLines = [];
    var growthBox = el("div", { class: "log-growth" });
    if (!order.length) growthBox.appendChild(el("p", { class: "muted", text: "成長判定の候補はありません。" }));
    order.forEach(function (n, gi) {
      var items = grouped[n];
      var skills = GrowthLog.sortSkillsByPriority(items);
      if (gi) textLines.push("");
      textLines.push("【" + n + "】【成長判定候補：" + skills.join("、") + "】");
      items.forEach(function (it) { textLines.push(it.line); });
      var reasonOf = {};
      items.forEach(function (it) { var k = it.skill; if (!reasonOf[k] || GrowthLog.getGrowthSortRank(it) < GrowthLog.getGrowthSortRank({ reason: reasonOf[k] })) reasonOf[k] = it.reason; });
      growthBox.appendChild(el("article", { class: "log-card" }, [
        el("header", null, [who(n), el("span", { class: "muted", text: " " + skills.length + "技能" })]),
        el("div", { class: "chips" }, skills.map(function (k) { return el("span", { class: "chip reason-" + reasonOf[k], title: REASON_LABELS[reasonOf[k]] || "", text: k + (reasonOf[k] && reasonOf[k] !== "success" ? "（" + REASON_LABELS[reasonOf[k]] + "）" : "") }); })),
        el("details", { class: "inner" }, [el("summary", { text: "根拠のロール " + items.length + "件" }), el("ol", { class: "log-lines" }, items.map(function (it) { return el("li", { text: it.line }); }))])
      ]));
    });
    var growthText = textLines.join("\n");
    box.appendChild(el("div", { class: "log-head" }, [
      el("h3", { class: "sub-title", text: "成長判定の候補" }),
      order.length ? el("button", { type: "button", class: "btn ghost small log-wide", text: "成長候補をコピー", onclick: function () { copyText(growthText, "成長候補をコピーしました"); } }) : null
    ]));
    box.appendChild(growthBox);

    // 出目の集計
    var rolls = [], labels = [];
    a.dice.rolls.forEach(function (r, i) { if (keep(r.character || "不明")) { rolls.push(r); labels.push(a.labels[i]); } });
    var stats = C.diceStats(rolls, labels);
    box.appendChild(el("h3", { class: "sub-title", text: "出目の集計" }));
    if (!stats.length) { box.appendChild(el("p", { class: "muted", text: "集計するロールがありません。" })); return; }
    var head = el("tr", null, ["名前", "回数", "平均出目", "クリティカル", "成功", "失敗", "ファンブル", "成功率"].map(function (h, i) { return el("th", { scope: "col", class: i ? "" : "rowhead", text: h }); }));
    var body = stats.map(function (o) {
      return el("tr", null, [el("th", { scope: "row", class: "rowhead" }, [who(o.character)])].concat([
        o.count, o.avg === null ? "—" : o.avg, o.critical, o.success, o.fail, o.fumble, o.successRate === null ? "—" : o.successRate + "%"
      ].map(function (v) { return el("td", { text: String(v) }); })));
    });
    box.appendChild(el("div", { class: "table-wrap" }, [el("table", { class: "grid-table log-stats" }, [el("thead", null, [head]), el("tbody", null, body)])]));
  }

  /* ---------- 卓メニュー ---------- */

  function renderTableSelect() {
    var sel = clear($("tableSelect"));
    var active = state.tables.filter(function (t) { return t.status !== "archived"; });
    var archived = state.tables.filter(function (t) { return t.status === "archived"; });
    function opt(t) { return el("option", { value: t.id, text: t.name + "（" + t.participants.length + "人）", selected: t.id === state.currentTableId }); }
    active.forEach(function (t) { sel.appendChild(opt(t)); });
    if (archived.length) sel.appendChild(el("optgroup", { label: "アーカイブ" }, archived.map(opt)));
    $("archivedBanner").hidden = !isArchived();
    $("workspaceFields").disabled = isArchived();
  }

  function tableSettingsDialog(t, title) {
    var name = el("input", { type: "text", value: t.name, required: true });
    var kp = el("input", { type: "text", value: t.kp || "" });
    var slots = numInput(t.slots, { min: 0, max: 99 });
    return openDialog(title, el("div", { class: "grid3" }, [field("卓名", name), field("KP名", kp), field("予定人数", slots)]),
      [{ label: "やめる", value: "cancel" }, { label: "保存", value: "ok" }],
      function () { return name.value.trim() ? null : "卓名を入れてください。"; }
    ).then(function (v) {
      if (v !== "ok") return false;
      t.name = name.value.trim(); t.kp = kp.value.trim(); t.slots = C.toNum(slots.value) || 0;
      return true;
    });
  }

  function onMenu(action) {
    var t = T();
    if (action === "scroll-lock") { sectionLock.toggle(); return; }
    if (action === "new-table") {
      var nt = Store.newTable("新しい卓");
      tableSettingsDialog(nt, "新しい卓").then(function (ok) {
        if (!ok) return;
        state.tables.push(nt); state.currentTableId = nt.id; Store.save(true); renderAll();
      });
    } else if (action === "edit-table") {
      tableSettingsDialog(t, "卓の設定").then(function (ok) { if (ok) { touch(); renderAll(); } });
    } else if (action === "dup-table") {
      var copy = JSON.parse(JSON.stringify(t));
      copy.id = C.uid("gm-table"); copy.name = t.name + "（複製）"; copy.status = "active"; copy.events = [];
      copy.createdAt = copy.updatedAt = Store.nowIso();
      copy.participants.forEach(function (p) { p.id = C.uid("pt"); });
      copy.choice.excluded = []; copy.checklist.items.forEach(function (it) { it.byChar = {}; });
      state.tables.push(copy); state.currentTableId = copy.id; Store.save(true); renderAll();
      toast("卓を複製しました（変動ログは引き継ぎません）。");
    } else if (action === "archive-table") {
      t.status = t.status === "archived" ? "active" : "archived";
      touch(); renderAll();
      toast(t.status === "archived" ? "アーカイブしました（読み取りのみ）。" : "復元しました。");
    } else if (action === "delete-table") {
      confirmDialog("卓を削除", "「" + t.name + "」を削除します。元に戻せません。必要ならバックアップを保存してから削除してください。", "削除する", true).then(function (ok) {
        if (!ok) return;
        state.tables = state.tables.filter(function (x) { return x !== t; });
        var used = {};
        state.tables.forEach(function (tb) { tb.participants.forEach(function (p) { used[p.characterId] = true; }); });
        Object.keys(state.characters).forEach(function (id) { if (!used[id]) delete state.characters[id]; });
        if (!state.tables.length) { var f = Store.newTable("最初の卓"); state.tables.push(f); }
        state.currentTableId = state.tables[0].id;
        Store.save(true); renderAll();
      });
    } else if (action === "reset-all") {
      confirmDialog("全データを消去", "すべての卓・キャラクター・チェックリスト・ダイス表を消去します。元に戻せません。", "続ける", true).then(function (ok) {
        if (!ok) return;
        return confirmDialog("本当に消去しますか？", "最後の確認です。消去したデータは復元できません。", "すべて消去", true).then(function (ok2) {
          if (!ok2) return;
          Store.clearAll(); state = Store.get(); renderAll(); toast("消去しました。");
        });
      });
    } else if (action === "export") {
      var d = new Date();
      var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + "-" + String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0");
      download("coc-gm-session-monitor-" + stamp + ".json", Store.exportJson());
      toast("バックアップを保存しました（探索者名・PL名・HOを含む平文のJSONです）。");
    } else if (action === "import") {
      pickJsonFile().then(function (text) {
        if (!text) return;
        var parsed;
        try { parsed = Store.parseBackup(text); } catch (e) { toast("復元できません：" + e.message, "error"); return; }
        var s = parsed.summary;
        confirmDialog("バックアップから復元", "卓 " + s.tables + "件・キャラクター " + s.characters + "件" + (s.library ? "・武器/アーティファクト/神話生物/呪文 " + s.library + "件" : "") + (s.exportedAt ? "（" + new Date(s.exportedAt).toLocaleString("ja-JP") + " 保存）" : "") + "。いまのデータはすべて置き換わります。先に現在のバックアップを保存しておくと安全です。", "置き換える", true).then(function (ok) {
          if (!ok) return;
          Store.replaceState(parsed.state); state = Store.get(); renderAll(); toast("復元しました。");
        });
      });
    }
  }

  function bindMenu() {
    var btn = $("tableMenuBtn"), menu = $("tableMenu");
    function close() { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      btn.setAttribute("aria-expanded", String(!menu.hidden));
      if (!menu.hidden) menu.querySelector("button").focus();
    });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-action]");
      if (!b) return;
      close(); onMenu(b.getAttribute("data-action"));
    });
    menu.addEventListener("keydown", function (e) { if (e.key === "Escape") { close(); btn.focus(); } });
    document.addEventListener("click", function (e) { if (!menu.hidden && !menu.contains(e.target)) close(); });
    $("tableSelect").addEventListener("change", function () {
      Store.flush();
      state.currentTableId = $("tableSelect").value;
      Store.save(true); renderAll();
    });
  }

  function displayDialog() {
    var t = T();
    var boxes = {};
    var body = el("div", null, [el("p", { class: "hint", text: "カードに出す項目" })].concat(["hp", "mp", "san", "luck"].map(function (f) {
      boxes[f] = el("input", { type: "checkbox", checked: !!t.display[f] });
      return el("label", { class: "check" }, [boxes[f], " " + STAT_LABELS[f]]);
    })));
    openDialog("表示項目", body, [{ label: "やめる", value: "cancel" }, { label: "保存", value: "ok" }]).then(function (v) {
      if (v !== "ok") return;
      Object.keys(boxes).forEach(function (f) { t.display[f] = boxes[f].checked; });
      touch(); renderCards();
    });
  }

  function rulesDialog() {
    var t = T();
    var r = C.rulesOf(t.rules);
    var sanDiv = numInput(r.sanDivisor, { min: 1, step: 1 });
    var temp = numInput(r.tempInsanity, { min: 1, step: 1 });
    var mp6 = numInput(r.mp6Divisor, { min: 1, step: 1 });
    var mp7 = numInput(r.mp7PerHour, { min: 0, step: 0.1 });
    var discard = el("input", { type: "checkbox", checked: !!r.discardFractionAtFull });
    var body = el("div", null, [
      el("p", { class: "hint", text: "警告と回復の目安です。狂気やINT判定などを自動で確定することはありません。卓のハウスルールに合わせて変えてください（この卓だけに効きます）。" }),
      el("div", { class: "grid2" }, [
        field("不定の狂気ライン：基準SANの 1/", sanDiv, "既定 5"),
        field("一時的狂気の目安：1回の減少", temp, "以上で警告（既定 5）"),
        field("6版MP回復：1時間あたり POW ÷", mp6, "既定 24（1日でPOW分）"),
        field("7版MP回復：1時間あたり", mp7, "既定 1")
      ]),
      el("label", { class: "check" }, [discard, " MPが最大に達したら端数を捨てる"]),
      el("p", { class: "hint", text: "基準SANの期間の目安：6版はゲーム内1時間、7版はゲーム内1日。時間経過の「基準SANも更新」や各カードの「更新」で基準を付け替えます。" })
    ]);
    openDialog("ルール設定", body, [{ label: "既定に戻す", value: "reset" }, { label: "やめる", value: "cancel" }, { label: "保存", value: "ok" }]).then(function (v) {
      if (v === "reset") { t.rules = Object.assign({}, C.DEFAULT_RULES); touch(); renderAll(); return; }
      if (v !== "ok") return;
      t.rules = {
        sanDivisor: C.toNum(sanDiv.value) || 5, tempInsanity: C.toNum(temp.value) || 5,
        mp6Divisor: C.toNum(mp6.value) || 24, mp7PerHour: C.toNum(mp7.value) === null ? 1 : C.toNum(mp7.value),
        discardFractionAtFull: discard.checked
      };
      touch(); renderAll();
    });
  }

  /* ---------- 全体 ---------- */

  /* ---------- ページ（GMモニター本体／卓後のログ解析・卓報告） ----------
   * 卓後の2パネルは本体のスクロールに入れず、別ページのように切り替える。#after で開き、ブラウザの戻るで本体へ戻る。 */
  function viewOf(node) { return $("afterView").contains(node) ? "after" : "main"; }
  var mainScrollY = 0; // 本体に戻ったとき、離れた位置から続けられるように
  function showView(name, keepScroll) {
    var after = name === "after";
    if (after && !$("mainView").hidden) mainScrollY = window.scrollY;
    var wasAfter = !$("afterView").hidden;
    $("mainView").hidden = after;
    $("afterView").hidden = !after;
    $("navAfter").setAttribute("aria-current", after ? "page" : "false");
    if (after) fitAfterView();
    if (!keepScroll) window.scrollTo(0, after || !wasAfter ? 0 : mainScrollY);
  }
  // 卓後ページの2パネルを、開いたときの画面の高さいっぱいに広げる（ナビの高さは幅で変わるので測る）
  function fitAfterView() {
    var v = $("afterView");
    if (v.hidden) return;
    var top = v.querySelector(".after-grid").getBoundingClientRect().top + window.scrollY;
    v.style.setProperty("--after-top", Math.round(top) + "px");
  }
  function openView(name) {
    var cur = location.hash === "#after" ? "after" : "main";
    if (cur === name) { showView(name); return; }
    if (name === "after") history.pushState({ view: "after" }, "", "#after");
    else if (history.state && history.state.view === "after") { history.back(); return; }
    else history.replaceState(null, "", location.pathname + location.search);
    showView(name);
  }
  function syncViewFromUrl() { showView(location.hash === "#after" ? "after" : "main"); }

  function jump(id) {
    var node = $(id);
    if (!node) return;
    if (viewOf(node) === "main" && $("mainView").hidden) {
      // 卓後ページから本体のパネルへ：履歴は積まずに本体へ戻してからスクロールする
      history.replaceState(null, "", location.pathname + location.search);
      showView("main", true);
      var instant = true;
    }
    var d = node.querySelector("details");
    if (node.tagName !== "DETAILS" && d) d.open = true;
    // 上に固定されたヘッダーとナビの下にパネルの見出しが隠れないよう、その高さ分ずらす
    var nav = document.querySelector(".subnav");
    var offset = nav ? Math.max(0, nav.getBoundingClientRect().bottom) + 8 : 8;
    window.scrollTo({ top: window.scrollY + node.getBoundingClientRect().top - offset, behavior: instant ? "auto" : "smooth" });
    var focusable = node.querySelector("summary, input, button");
    if (focusable) focusable.focus({ preventScroll: true });
  }

  /* ---------- パネルごとに止まるスクロール ----------
   * マウスホイール・トラックパッドでのスクロールを、いまのパネルの端でいったん止める。
   * 端で止まったあと、もう一度スクロールすると次（前）のパネルへ移る。
   * 右列（チェック・choice・ダイス表）は区切りにしない。卓後のページはスクロールを止めない。キーボード・スクロールバー・タッチはそのまま。 */
  var sectionLock = (function () {
    var IDS = ["importPanel", "cardsPanel", "comparePanel", "occPanel", "supPanel", "colorPanel", "libPanel"];
    var KEY = "coc-gm-session-monitor:scroll-lock";
    var GAP = 350; // これより間が空いたら新しいスクロール操作とみなす
    var enabled = true;
    try { enabled = localStorage.getItem(KEY) !== "off"; } catch (e) { /* 保存できない環境では毎回 ON */ }
    var lock = null, lastWheel = 0, anim = null;
    var PUSH = 60; // 端で止まったあと、この量だけ押し込んだら隣のパネルへ移る

    function paint() {
      var b = $("scrollLockItem");
      if (b) b.textContent = "パネルごとに止める：" + (enabled ? "ON" : "OFF");
    }
    function offset() {
      // 固定されたときのナビの下端（いまの位置で測ると、スクロール直後は数pxずれて区切りが動いてしまう）
      var nav = document.querySelector(".subnav");
      if (!nav) return 8;
      var cs = getComputedStyle(nav);
      if (cs.position !== "sticky") return Math.max(0, nav.getBoundingClientRect().bottom) + 8;
      return (parseFloat(cs.top) || 0) + nav.offsetHeight + 8;
    }
    function stops() {
      var y = window.scrollY, off = offset();
      return IDS.map(function (id) { return $(id); })
        .filter(function (n) { return n && n.getClientRects().length; })
        .map(function (n) { return Math.min(maxY(), y + n.getBoundingClientRect().top - off); })
        .sort(function (a, b) { return a - b; })
        // ページの最後で上まで来られない短いパネルは、ひとつの区切りにまとめる
        .filter(function (v, k, arr) { return k === 0 || v - arr[k - 1] > 2; });
    }
    function maxY() { return Math.max(0, document.documentElement.scrollHeight - window.innerHeight); }
    function indexAt(y, list) {
      var i = 0;
      for (var k = 0; k < list.length; k++) if (list[k] <= y + 2) i = k;
      return i;
    }
    function limits(i, list) {
      var m = maxY();
      var up = i === 0 ? 0 : list[i];
      var down = i + 1 < list.length ? Math.max(list[i], list[i + 1] + offset() - window.innerHeight) : m;
      return { up: Math.max(0, up), down: Math.min(m, down) };
    }
    function innerScrolls(target, dy) {
      for (var n = target; n && n.nodeType === 1 && n !== document.body && n !== document.documentElement; n = n.parentElement) {
        if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) {
          if (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0) return true;
        }
      }
      return false;
    }
    // スクロールは自前のアニメーションで動かす（ブラウザのなめらかスクロールと押し戻しがぶつかるとカクつくため）
    // 目標位置を追いかける1本のループ。ホイールのたびに目標だけ動かすので、イベントが続いても止まらない
    function step(now) {
      if (!anim) return;
      var dt = anim.last == null ? 16 : Math.max(1, Math.min(64, now - anim.last)); anim.last = now;
      var y = window.scrollY, d = anim.to - y;
      if (Math.abs(d) <= 1) { window.scrollTo(0, anim.to); anim = null; return; }
      var mv = d * (1 - Math.exp(-dt / anim.tau));
      if (Math.abs(mv) < 1) mv = d > 0 ? 1 : -1;   // 端数で止まったままにならないよう、最低1pxは進める
      window.scrollTo(0, y + mv);
      anim.raf = requestAnimationFrame(step);
    }
    function animateTo(y, tau) {
      if (anim) { anim.to = y; anim.tau = tau; return; }
      if (Math.abs(y - window.scrollY) <= 1) return;
      anim = { to: y, tau: tau, last: null };
      anim.raf = requestAnimationFrame(step);
    }
    function stop() { if (anim) cancelAnimationFrame(anim.raf); anim = null; }
    function onWheel(e) {
      if (!enabled || e.ctrlKey || e.defaultPrevented) return;
      if ($("dialog") && $("dialog").open) return;
      var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
      if (innerScrolls(e.target, dy)) return;
      var now = performance.now();
      var fresh = now - lastWheel > GAP;
      lastWheel = now;
      var base = anim ? anim.to : window.scrollY;
      if (fresh || !lock) {
        var list = stops();
        if (list.length < 2) { lock = null; return; }
        lock = { list: list, i: indexAt(base, list), push: 0 };
        var l0 = limits(lock.i, list);
        lock.edge = (dy > 0 ? base >= l0.down - 2 : base <= l0.up + 2) ? Math.sign(dy) : 0;
      }
      e.preventDefault();
      // パネルを移った操作の残り（トラックパッドの慣性など）は捨てる
      if (lock.moved) return;
      var lim = limits(lock.i, lock.list);
      if (lock.edge && Math.sign(dy) !== lock.edge) lock.edge = 0;   // 途中で向きを変えたら普通のスクロールに戻す
      if (lock.edge) {
        var ni = lock.i + lock.edge;
        if (ni >= 0 && ni < lock.list.length) {
          lock.push += dy;
          if (Math.abs(lock.push) < PUSH) return;
          var y = dy > 0 ? lock.list[ni] : limits(ni, lock.list).down;
          lock.i = ni; lock.moved = true;
          animateTo(y, 90);
          return;
        }
      }
      var to = Math.max(lim.up, Math.min(lim.down, base + dy));
      animateTo(to, 60);
    }
    return {
      bind: function () {
        paint();
        window.addEventListener("wheel", onWheel, { passive: false });
        // キー・スクロールバー・ナビのボタン・タッチなど、ホイール以外で動かすときは止めるのをやめる
        function release() { lock = null; lastWheel = 0; stop(); }
        ["keydown", "pointerdown", "touchstart"].forEach(function (t) { window.addEventListener(t, release, { capture: true, passive: true }); });
      },
      toggle: function () {
        enabled = !enabled;
        lock = null; stop();
        try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch (e) { /* 無視 */ }
        paint();
        toast(enabled ? "パネルの端でスクロールを止めます。" : "パネルごとに止めるのをやめました。");
      }
    };
  })();

  var renderedTableId = null;
  /* ---------- 呪文・神話生物（全卓共通の自分用データ） ---------- */

  var libKind = "weapon";        // "weapon" | "artifact" | "creature" | "spell"
  var libSelected = {};
  var libRolled = {};            // creatureId -> creatureStats（ロール結果。ページを閉じると消える）

  function LIB() {
    var lib = state.library || (state.library = C.emptyLibrary());
    C.LIB_KINDS.forEach(function (k) { if (!Array.isArray(lib[k.list])) lib[k.list] = []; });
    return lib;
  }
  function libItems(kind) { return LIB()[C.libKindOf(kind).list]; }
  function kindLabel(kind) { return C.libKindOf(kind).label; }
  function libSave() { Store.save(); }
  function libFind(kind, id) { return libItems(kind).find(function (x) { return x.id === id; }) || null; }
  function libFindByName(kind, name) {
    var k = String(name || "").trim();
    return libItems(kind).find(function (x) { return x.name === k || (x.aliases || []).indexOf(k) >= 0; }) || null;
  }
  function edLabel(ed) { return ed === "7e" ? "7版" : ed === "6e" ? "6版" : "版指定なし"; }

  // 相互リンクから開くときは、検索・版・タグの絞り込みを外して確実に表示する
  function libOpen(kind, id) {
    libKind = kind; libSelected[kind] = id;
    $("libQuery").value = ""; $("libEdition").value = ""; $("libTag").value = "";
    renderLibrary();
  }

  function renderLibrary() {
    var lib = LIB();
    $("libCount").textContent = C.LIB_KINDS.map(function (k) { return k.label + " " + lib[k.list].length; }).join("・");
    var tabs = clear($("libTabs"));
    C.LIB_KINDS.forEach(function (k) {
      tabs.appendChild(el("button", { type: "button", class: "chip", "aria-pressed": String(libKind === k.key), text: k.label + (lib[k.list].length ? " " + lib[k.list].length : ""), onclick: function () { libKind = k.key; renderLibrary(); } }));
    });
    // タグの候補
    var tagSel = $("libTag"), cur = tagSel.value, tags = {};
    libItems(libKind).forEach(function (x) { (x.tags || []).forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
    clear(tagSel).appendChild(el("option", { value: "", text: "すべてのタグ" }));
    Object.keys(tags).sort(function (a, b) { return a.localeCompare(b, "ja"); }).forEach(function (t) { tagSel.appendChild(el("option", { value: t, text: t + "（" + tags[t] + "）" })); });
    tagSel.value = tags[cur] ? cur : "";
    var rows = C.searchLibrary(libItems(libKind), { query: $("libQuery").value, edition: $("libEdition").value, tag: tagSel.value });
    var list = clear($("libList"));
    if (!libItems(libKind).length) {
      list.appendChild(el("div", { class: "lib-empty" }, [
        el("p", { text: kindLabel(libKind) + "はまだ登録されていません。" }),
        el("p", { text: "「＋ 登録」で手元の資料から追加するか、書き出したJSONを読み込んでください。「入力例を入れる」で架空の見本が入ります。" })
      ]));
    } else if (!rows.length) list.appendChild(el("p", { class: "lib-empty", text: "条件に合うものがありません。" }));
    var sel = libSelected[libKind];
    if (sel && !rows.some(function (r) { return r.id === sel; })) sel = null;
    if (!sel && rows.length) sel = rows[0].id;
    libSelected[libKind] = sel;
    rows.forEach(function (it) {
      var sub = (libKind === "spell" ? [edLabel(it.edition), it.cost]
        : libKind === "weapon" ? [edLabel(it.edition), it.skill, it.damage]
        : libKind === "artifact" ? [edLabel(it.edition), it.category, it.sanLoss ? "SAN " + it.sanLoss : ""]
        : [edLabel(it.edition), it.sanLoss ? "SAN " + it.sanLoss : ""]).concat(it.tags || []).filter(Boolean).join("・");
      list.appendChild(el("button", { type: "button", class: "lib-item", role: "listitem", "aria-current": String(it.id === sel), onclick: function () { libSelected[libKind] = it.id; renderLibrary(); } }, [
        el("span", { class: "lib-item-name", text: it.name }),
        el("span", { class: "lib-item-sub", text: sub })
      ]));
    });
    renderLibDetail(sel ? libFind(libKind, sel) : null);
  }

  function libSection(title, children) {
    return el("div", { class: "lib-sec" }, [el("h4", { text: title })].concat(children));
  }

  function copyBtn(label, text, done) {
    return el("button", { type: "button", class: "btn small ghost", text: label, disabled: !text, onclick: function () { copyText(text, done || "コピーしました"); } });
  }

  function libPcs() {
    return visibleParticipants().map(function (p) { var c = charOf(p); return { name: displayName(p, "short"), san: p.state.san, edition: c && c.edition, skills: (c && c.skills) || [], db: c && c.derived && c.derived.DB }; });
  }

  function renderLibDetail(it) {
    var box = clear($("libDetail"));
    if (!it) { box.appendChild(el("p", { class: "muted", text: "左の一覧から選ぶと、ここに詳細が出ます。" })); return; }
    var head = el("div", { class: "lib-head" }, [
      el("h3", { text: it.name }),
      el("span", { class: "chip ed", text: edLabel(it.edition) }),
      (it.aliases || []).length ? el("span", { class: "lib-meta", text: "別名：" + it.aliases.join("、") }) : null,
      libKind === "creature" ? el("button", { type: "button", class: "btn small lib-head-act", text: "コマを作る（ココフォリア）", onclick: function () { libKomaDialog(it); } }) : null
    ]);
    box.appendChild(head);
    if ((it.tags || []).length) box.appendChild(el("div", { class: "lib-links", style: "margin-top:6px" }, it.tags.map(function (t) {
      return el("button", { type: "button", class: "chip", text: t, onclick: function () { $("libTag").value = t; renderLibrary(); } });
    })));
    var lint = C.lintLibraryEntry(libKind, it);
    if (lint.length) box.appendChild(el("div", { class: "lib-lint", role: "note" }, [
      el("b", { text: "テキスト規則の注意（" + lint.length + "）" }),
      el("ul", null, lint.map(function (w) { return el("li", { text: w.rule + "：" + w.text }); }))
    ]));
    if (libKind === "spell") renderSpellBody(box, it);
    else if (libKind === "weapon") renderWeaponBody(box, it);
    else if (libKind === "artifact") renderArtifactBody(box, it);
    else renderCreatureBody(box, it);
    if (it.public && libKind !== "weapon") box.appendChild(libSection("概要・PL向けの描写", [el("p", { class: "lib-text", text: it.public })]));
    if (it.source) box.appendChild(libSection("出典", [el("p", { class: "lib-text", text: it.source })]));
    if (it.memo) box.appendChild(libSection("メモ", [el("p", { class: "lib-text", text: it.memo })]));
    var btns = [
      libKind === "creature" ? el("button", { type: "button", class: "btn small", text: "コマを作る（ココフォリア）", onclick: function () { libKomaDialog(it); } }) : null,
      el("button", { type: "button", class: "btn small", text: "テキストに追加", title: "右の出力パネルに、規則に沿ったテキストを足す", onclick: function () { libOutAdd([[libKind, it]]); } }),
      el("button", { type: "button", class: "btn small ghost", text: "編集", onclick: function () { libEdit(libKind, it); } }),
      el("button", { type: "button", class: "btn small ghost", text: "複製", onclick: function () {
        var copy = C.normalizeLibraryEntry(libKind, Object.assign({}, it, { id: null, name: it.name + "（複製）" }));
        copy.updatedAt = Store.nowIso();
        libItems(libKind).push(copy); libSelected[libKind] = copy.id; libSave(); renderLibrary();
        toast("複製しました。");
      } }),
      el("button", { type: "button", class: "btn small danger", text: "削除", onclick: function () {
        confirmDialog("削除", "「" + it.name + "」を削除します。", "削除", true).then(function (ok) {
          if (!ok) return;
          var arr = libItems(libKind), i = arr.indexOf(it);
          if (i >= 0) arr.splice(i, 1);
          delete libRolled[it.id];
          libSelected[libKind] = null; libSave(); renderLibrary();
        });
      } })
    ];
    box.appendChild(el("div", { class: "lib-btns" }, btns));
  }

  function renderCreatureBody(box, it) {
    var rolled = libRolled[it.id];
    var avg = C.creatureStats(it, "avg");
    var st = rolled || avg;
    var keys = C.LIB_STATS.filter(function (k) { return avg.values[k] !== undefined; });
    if (keys.length) {
      var table = el("table", { class: "lib-stats" }, [
        el("thead", null, [el("tr", null, [el("th", { text: "" })].concat(keys.map(function (k) { return el("th", { scope: "col", text: k }); })))]),
        el("tbody", null, [
          el("tr", null, [el("th", { scope: "row", text: "式" })].concat(keys.map(function (k) { return el("td", { class: "formula", text: it.stats[k] }); }))),
          el("tr", null, [el("th", { scope: "row", text: "範囲" })].concat(keys.map(function (k) { return el("td", { class: "formula", text: avg.ranges[k] }); }))),
          el("tr", null, [el("th", { scope: "row", text: rolled ? "ロール" : "平均" })].concat(keys.map(function (k) { return el("td", { text: String(st.values[k]) }); })))
        ])
      ]);
      box.appendChild(libSection("能力値", [
        el("div", { class: "lib-stats-wrap" }, [table])
      ]));
    }
    var d = st.derived;
    var derived = [["HP", d.HP], ["MP", d.MP], ["DB", d.DB], [it.edition === "7e" ? "ビルド" : null, d.Build], ["MOV", it.mov], ["装甲", it.armor]].filter(function (x) { return x[0] && x[1] !== null && x[1] !== undefined && x[1] !== ""; });
    if (derived.length) box.appendChild(libSection("副能力値" + (rolled ? "（ロール値から）" : ""), [el("div", { class: "lib-derived" }, derived.map(function (x) { return el("span", null, [el("b", { text: x[0] }), String(x[1])]); }))]));
    var ed = it.edition === "7e" ? "7e" : "6e";
    var attacks = String(it.attacks || "").split(/\r?\n/).map(C.parseAttackLine).filter(Boolean);
    if (attacks.length) {
      box.appendChild(libSection("攻撃", [el("table", { class: "lib-attacks" }, [el("tbody", null, attacks.map(function (a) {
        var roll = typeof a.chance === "number" ? C.rollCommand(ed, a.chance, a.name) : "";
        var dmg = C.damageCommand(a.damage, d.DB, a.name + " ダメージ");
        return el("tr", null, [
          el("td", null, [el("b", { text: a.name }), a.note ? el("span", { class: "muted", text: "　" + a.note }) : null]),
          el("td", { text: typeof a.chance === "number" ? a.chance + "%" : "" }),
          el("td", { text: a.damage || "" }),
          el("td", { class: "btns" }, [copyBtn("判定", roll, roll + " をコピーしました"), " ", copyBtn("ダメージ", dmg, dmg + " をコピーしました")])
        ]);
      }))])]));
    }
    if (it.sanLoss) {
      box.appendChild(libSection("正気度喪失", [
        el("p", { class: "lib-text", text: it.sanLoss + "（成功/失敗）" }),
        el("div", { class: "lib-links" }, [
          el("button", { type: "button", class: "btn small", text: "正気度ロールをコピー", title: C.sanAnnounce(it.sanLoss), onclick: function () {
            copyText(C.sanAnnounce(it.sanLoss), "「" + C.sanAnnounce(it.sanLoss) + "」をコピーしました");
          } })
        ])
      ]));
    }
    if (it.abilities) box.appendChild(libSection("特殊能力", [el("p", { class: "lib-text", text: it.abilities })]));
    if (it.spells) box.appendChild(spellLinks(it.spells, "呪文"));
  }

  function nameList(text) { return String(text || "").split(/[,，、\n]+/).map(function (n) { return n.trim(); }).filter(Boolean); }

  function spellLinks(text, title) {
    return libSection(title, [el("div", { class: "lib-links" }, nameList(text).map(function (n) {
      var sp = libFindByName("spell", n);
      return sp ? el("button", { type: "button", class: "chip", title: "呪文の詳細を開く", text: n, onclick: function () { libOpen("spell", sp.id); } })
        : el("span", { class: "chip", title: "呪文に未登録", text: n });
    }))]);
  }

  function infoRow(rows) {
    rows = rows.filter(function (x) { return x[1]; });
    return rows.length ? el("div", { class: "lib-derived" }, rows.map(function (x) { return el("span", null, [el("b", { text: x[0] }), x[1]]); })) : null;
  }

  function renderWeaponBody(box, it) {
    var info = infoRow([["使用技能", it.skill], ["成功率", it.chance], ["ダメージ", it.damage], ["射程", it.range], ["攻撃回数", it.rof], ["装弾数", it.ammo], ["耐久力", it.durability], ["故障", it.malfunction], ["価格", it.price], ["年代", it.era]]);
    if (info) box.appendChild(libSection("性能", [info]));
    var wp = C.weaponPalette(it);
    var both = [wp.skill, wp.damage].filter(Boolean).join("\n");
    box.appendChild(libSection("判定・ダメージ", [
      el("div", { class: "lib-links" }, [
        copyBtn("武器ステータスをコピー", C.weaponStatusText(it), "武器ステータスをコピーしました"),
        copyBtn("技能判定をコピー", wp.skill, "技能判定をコピーしました"),
        copyBtn("ダメージ判定をコピー", wp.damage, "ダメージ判定をコピーしました"),
        copyBtn("技能判定とダメージ判定をコピー", both, "技能判定とダメージ判定をコピーしました")
      ])
    ]));
  }

  function renderArtifactBody(box, it) {
    var info = infoRow([["種類", it.category], ["正気度喪失", it.sanLoss], ["クトゥルフ神話", it.mythos], ["研究・使用期間", it.study], ["コスト", it.cost]]);
    if (info) box.appendChild(libSection("基本", [info]));
    if (it.effect) box.appendChild(libSection("効果・内容（自分用の要約）", [el("p", { class: "lib-text", text: it.effect })]));
    if (it.spells) box.appendChild(spellLinks(it.spells, "含まれる呪文"));
    if (it.sanLoss) {
      var pcCount = libPcs().filter(function (p) { return typeof p.san === "number"; }).length;
      var loss = C.parseSanLoss(it.sanLoss);
      box.appendChild(libSection("正気度", [el("div", { class: "lib-links" }, [
        el("button", { type: "button", class: "btn small", text: "正気度ロールをコピー", title: C.sanAnnounce(it.sanLoss), onclick: function () {
          copyText(C.sanAnnounce(it.sanLoss), "「" + C.sanAnnounce(it.sanLoss) + "」をコピーしました");
        } }),
        el("button", { type: "button", class: "btn small ghost", text: loss ? (pcCount ? "探索者" + pcCount + "人分の判定コマンドをコピー" : "喪失ロールをコピー") : "喪失ロールをコピー", onclick: function () {
          var lines = loss ? C.sanCheckLines(it.name, it.sanLoss, libPcs(), "6e") : [String(it.sanLoss).replace(/×/g, "*") + " 【正気度喪失：" + it.name + "】"];
          copyText(lines.join("\n"), "正気度ロールのコマンドをコピーしました");
        } })
      ])]));
    }
  }

  function renderSpellBody(box, it) {
    var rows = [["コスト", it.cost], ["詠唱時間", it.castTime], ["持続", it.duration], ["範囲・対象", it.range]].filter(function (x) { return x[1]; });
    if (rows.length) box.appendChild(libSection("基本", [el("div", { class: "lib-derived" }, rows.map(function (x) { return el("span", null, [el("b", { text: x[0] }), x[1]]); }))]));
    if (it.effect) box.appendChild(libSection("効果（自分用の要約）", [el("p", { class: "lib-text", text: it.effect }), el("div", { class: "lib-links", style: "margin-top:6px" }, [copyBtn("要約をコピー", it.name + "：" + [it.cost, it.castTime, it.duration, it.range].filter(Boolean).join("／") + "\n" + it.effect)])]));
    function uses(x) { return nameList(x.spells).some(function (n) { return n === it.name || (it.aliases || []).indexOf(n) >= 0; }); }
    var users = LIB().creatures.filter(uses).map(function (x) { return ["creature", x]; }).concat(LIB().artifacts.filter(uses).map(function (x) { return ["artifact", x]; }));
    if (users.length) box.appendChild(libSection("この呪文が出てくる神話生物・アーティファクト", [el("div", { class: "lib-links" }, users.map(function (u) {
      return el("button", { type: "button", class: "chip", text: u[1].name + "（" + kindLabel(u[0]) + "）", onclick: function () { libOpen(u[0], u[1].id); } });
    }))]));
  }

  // 神話生物のコマ生成（ココフォリア用JSON）。1体ずつ作る
  var komaOpts = { stats: "avg", attacks: true, abilityRolls: true, secret: true, invisible: false, color: "" };
  function libKomaDialog(it) {
    var o = komaOpts;
    var baseName = it.name; // コマの名前欄・キャラ駒メモは設定を変えて作り直しても残す
    var baseMemo = "";
    var statsIn = el("select", { "aria-label": "能力値" }, [
      el("option", { value: "avg", text: "平均値" }), el("option", { value: "roll", text: "ロール（1体ずつ振る）" }), el("option", { value: "shown", text: "詳細に表示中の値" })
    ]);
    statsIn.value = o.stats;
    // 判定の形式：クリックで 6版（CCB<=）と 7版（CC<=）を切り替える。自分で選んだ形式は次のコマにも使う
    var dice = o.dice || (it.edition === "7e" ? "CC" : "CCB");
    var diceSw = el("button", { type: "button", role: "switch", class: "koma-switch-track", "aria-label": "判定の形式（オンで7版 CC<=、オフで6版 CCB<=）", onclick: function () {
      dice = o.dice = dice === "CC" ? "CCB" : "CC";
      paintDice(); build(false);
    } }, [el("span", { class: "koma-switch-knob" })]);
    var diceBtn = el("div", { class: "koma-switch" }, [
      el("span", { class: "koma-switch-label six", text: "6版", onclick: function () { if (dice === "CC") diceSw.click(); } }),
      diceSw,
      el("span", { class: "koma-switch-label seven", text: "7版", onclick: function () { if (dice !== "CC") diceSw.click(); } })
    ]);
    function paintDice() {
      var seven = dice === "CC";
      diceSw.setAttribute("aria-checked", String(seven));
      diceSw.title = seven ? "7版（CC<=）。クリックで6版に" : "6版（CCB<=）。クリックで7版に";
      diceBtn.classList.toggle("is-seven", seven);
    }
    paintDice();
    var atkIn = el("input", { type: "checkbox", checked: o.attacks });
    var abIn = el("input", { type: "checkbox", checked: o.abilityRolls });
    var secretIn = el("input", { type: "checkbox", checked: o.secret });
    var invisibleIn = el("input", { type: "checkbox", checked: o.invisible });
    var colorOn = el("input", { type: "checkbox", checked: !!o.color });
    var colorIn = el("input", { type: "color", value: o.color || "#9c6b6b", "aria-label": "名前の色" });
    var list = el("div", { class: "koma-list" });
    var pc = null;
    function build(reroll) {
      o.stats = statsIn.value; o.attacks = atkIn.checked; o.abilityRolls = abIn.checked; o.secret = secretIn.checked; o.invisible = invisibleIn.checked; o.color = colorOn.checked ? colorIn.value : "";
      var shown = libRolled[it.id] || C.creatureStats(it, "avg");
      var keep = !reroll && pc && pc.mode === o.stats ? pc.st : null;
      var st = keep || (o.stats === "roll" ? C.creatureStats(it, "roll") : o.stats === "shown" ? shown : C.creatureStats(it, "avg"));
      pc = { name: baseName.trim() || it.name, st: st, mode: o.stats };
      pc.base = C.creatureKoma(it, pc.st, { name: pc.name, memo: baseMemo, attacks: o.attacks, abilityRolls: o.abilityRolls, secret: o.secret, invisible: o.invisible, color: o.color, dice: dice });
      pc.edit = C.komaToEditable(pc.base);
      clear(list).appendChild(pieceEditor(pc));
      rerollBtn.hidden = o.stats !== "roll";
    }

    // 1体ぶんの手直し欄。入力するたびに JSON を作り直す
    function pieceEditor(pc) {
      var json = el("textarea", { rows: "7", readonly: true, class: "koma-out", "aria-label": pc.name + " のコマJSON" });
      var err = el("small", { class: "koma-err", role: "alert" });
      var inputs = {};
      pc.redraw = [];
      function refresh() {
        Object.keys(inputs).forEach(function (k) { pc.edit[k] = inputs[k].value; });
        // 行の欄（ステータス・パラメータ）は pc.edit の配列を直接書き換えている
        var r = C.komaFromEditable(pc.edit, pc.base);
        pc.errors = r.errors;
        json.value = JSON.stringify(r.koma);
        err.textContent = r.errors.join("　");
      }
      function box(key, label, rows, hint, attrs) {
        var node = rows ? el("textarea", { rows: String(rows), spellcheck: "false" }) : el("input", Object.assign({ type: "text" }, attrs || {}));
        node.value = pc.edit[key];
        node.addEventListener("input", refresh);
        inputs[key] = node;
        return field(label, node, hint);
      }
      // ステータス・パラメータの行（ラベル／値〔／最大〕／削除）と「＋ 追加」
      function rowsEditor(key, title, withMax) {
        var wrap = el("div", { class: "koma-rows-wrap field" });
        function draw() {
          var rows = pc.edit[key];
          clear(wrap).appendChild(el("span", { text: title }));
          var grid = el("div", { class: "koma-rows" + (withMax ? " with-max" : "") });
          grid.appendChild(el("span", { class: "koma-rows-h", text: "ラベル" }));
          grid.appendChild(el("span", { class: "koma-rows-h", text: "値" }));
          if (withMax) grid.appendChild(el("span", { class: "koma-rows-h", text: "最大" }));
          grid.appendChild(el("span"));
          rows.forEach(function (r, i) {
            function inp(prop, attrs) {
              var n = el("input", Object.assign({ type: "text", value: r[prop] }, attrs));
              n.value = r[prop];
              n.addEventListener("input", function () { r[prop] = n.value; refresh(); });
              return n;
            }
            grid.appendChild(inp("label", { "aria-label": title + " " + (i + 1) + " のラベル", class: "koma-label" }));
            grid.appendChild(inp("value", withMax ? { inputmode: "numeric", class: "koma-num", "aria-label": (r.label || "行") + " の値" } : { class: "koma-val", "aria-label": (r.label || "行") + " の値" }));
            if (withMax) grid.appendChild(inp("max", { inputmode: "numeric", class: "koma-num", placeholder: "＝値", "aria-label": (r.label || "行") + " の最大" }));
            grid.appendChild(el("button", { type: "button", class: "icon-btn koma-del", title: "この行を消す", "aria-label": (r.label || "行") + " を消す", text: "×", onclick: function () { rows.splice(i, 1); draw(); refresh(); } }));
          });
          wrap.appendChild(grid);
          wrap.appendChild(el("button", { type: "button", class: "btn small ghost koma-add", text: "＋ 追加", onclick: function () {
            rows.push(withMax ? { label: "", value: "0", max: "" } : { label: "", value: "" });
            draw(); refresh();
            var last = wrap.querySelectorAll("input.koma-label"); if (last.length) last[last.length - 1].focus();
          } }));
        }
        pc.redraw.push(draw);
        draw();
        return wrap;
      }
      pc.reload = function () { Object.keys(inputs).forEach(function (k) { inputs[k].value = pc.edit[k]; }); pc.redraw.forEach(function (f) { f(); }); refresh(); };
      var wrap = el("div", { class: "koma-piece" }, [
        el("div", { class: "koma-piece-head" }, [
          box("name", "コマの名前"),
          box("memo", "キャラ駒メモ", 0, null, { placeholder: "マウスを乗せると見える短いメモ（仮称など）", class: "koma-memo" }),
          box("initiative", "イニシアティブ", 0, null, { inputmode: "numeric", class: "koma-init" }),
          el("div", { class: "field koma-stats" }, [el("span", { text: "能力値" }), el("div", { class: "koma-stats-row" }, [statsIn, rerollBtn])])
        ]),
        el("div", { class: "koma-edit" }, [
          el("div", { class: "koma-edit-col" }, [
            rowsEditor("status", "ステータス（数値。最大が空なら値と同じ）", true),
            rowsEditor("params", "パラメータ", false)
          ]),
          el("div", { class: "koma-edit-col" }, [
            box("palMemo", "チャットパレット用メモ（チャットパレットの先頭に入ります）", 4),
            box("commands", "チャットパレット", 9),
            field("いまのJSON（貼り付け用）", json)
          ])
        ]),
        err
      ]);
      // 名前欄・キャラ駒メモの変更は覚えておき、設定を変えても消えないようにする
      inputs.name.addEventListener("input", function () { baseName = inputs.name.value; });
      inputs.memo.addEventListener("input", function () { baseMemo = inputs.memo.value; });
      pc.refresh = refresh;
      refresh();
      return wrap;
    }

    var rerollBtn = el("button", { type: "button", class: "btn small ghost", text: "振り直す", onclick: function () { build(true); } });
    [statsIn, atkIn, abIn, secretIn, invisibleIn, colorOn, colorIn].forEach(function (n) { n.addEventListener("change", function () { build(false); }); });
    var body = el("div", { class: "koma-gen" }, [
      el("div", { class: "koma-checks" }, [
        diceBtn,
        el("label", { class: "check" }, [atkIn, " 攻撃の判定とダメージ"]),
        el("label", { class: "check" }, [abIn, " 能力値ロール"]),
        el("label", { class: "check" }, [secretIn, " 非公開"]),
        el("label", { class: "check" }, [invisibleIn, " 非表示"]),
        el("label", { class: "check" }, [colorOn, " 名前の色 ", colorIn])
      ]),
      list
    ]);
    build(true);
    openDialog("コマを作る：" + it.name, body, [{ label: "コマJSONをコピー", value: "copy" }, { label: "閉じる", value: "cancel" }]);
    // 「コマJSONをコピー」は閉じずにコピーだけする
    var copyBtnEl = $("dialogActions").querySelector('button[value="copy"]');
    copyBtnEl.type = "button";
    copyBtnEl.addEventListener("click", function () {
      pc.refresh();
      if (pc.errors.length) { toast("直してからコピーしてください：" + pc.errors[0], "error"); return; }
      copyText(list.querySelector(".koma-out").value, pc.edit.name + " のコマJSONをコピーしました");
    });
  }

  // 登録・編集フォーム
  function libEdit(kind, it) {
    var isNew = !it;
    var src = it || { edition: (T().participants[0] && charOf(T().participants[0]) && charOf(T().participants[0]).edition) || "6e", stats: {} };
    var inputs = {};
    function text(key, label, attrs, wide, hint) {
      var v = key === "aliases" || key === "tags" ? (src[key] || []).join("、") : (src[key] || "");
      var node = attrs && attrs.rows ? el("textarea", Object.assign({ value: v }, attrs)) : el("input", Object.assign({ type: "text", value: v }, attrs || {}));
      if (attrs && attrs.rows) node.value = v;
      inputs[key] = node;
      var f = field(label, node, hint);
      if (wide) f.classList.add("wide");
      return f;
    }
    var edSel = el("select", null, [el("option", { value: "6e", text: "6版" }), el("option", { value: "7e", text: "7版" }), el("option", { value: "", text: "指定なし" })]);
    edSel.value = src.edition || "";
    inputs.edition = edSel;
    var parts = [
      text("name", "名前（必須）", { required: true, maxlength: "80" }),
      field("版", edSel),
      text("aliases", "別名（、区切り）"),
      text("tags", "タグ（、区切り。例：奉仕種族、海）")
    ];
    if (kind === "weapon") {
      parts.push(text("skill", "使用技能（探索者の技能名と同じに）", { placeholder: "例：拳銃、ナイフ" }), text("chance", "成功率（基本成功率）", { placeholder: "例：25" }), text("damage", "ダメージ", { placeholder: "例：1D10、1D4+2+DB" }),
        text("range", "射程"), text("rof", "攻撃回数"), text("ammo", "装弾数"), text("durability", "耐久力"), text("malfunction", "故障ナンバー"), text("price", "価格"), text("era", "年代"));
    } else if (kind === "artifact") {
      parts.push(text("category", "種類", { placeholder: "例：書物、道具、装置" }), text("sanLoss", "正気度喪失", { placeholder: "例：1D6、または 0/1D4" }),
        text("mythos", "クトゥルフ神話技能", { placeholder: "例：+5%" }), text("study", "研究・使用にかかる時間"), text("cost", "使用コスト"), text("spells", "含まれる呪文（、区切り）"),
        text("effect", "効果・内容（自分用の要約、120字以内）", { rows: "4" }, true, "ルールブックの文章をそのまま写さず、卓で使う分だけ要約します（規則 R1・R5）。"),
        text("public", "PL向けの描写（PL公開用テキストに出す。120字以内）", { rows: "2" }, true));
    } else if (kind === "spell") {
      parts.push(text("cost", "コスト", { placeholder: "例：MP 5、正気度 1D4" }), text("castTime", "詠唱時間"), text("duration", "持続"), text("range", "範囲・対象"),
        text("effect", "効果（自分用の要約、120字以内）", { rows: "4" }, true, "ルールブックの文章をそのまま写さず、卓で使う分だけ要約します（規則 R1・R5）。"),
        text("public", "PL向けの描写（空ならPL公開用には効果の要約を出す）", { rows: "2" }, true));
    } else {
      var grid = el("div", { class: "stat-grid" });
      inputs.stats = {};
      C.LIB_STATS.forEach(function (k) {
        var inp = el("input", { type: "text", value: (src.stats && src.stats[k]) || "", placeholder: k === "APP" || k === "EDU" ? "空欄可" : "例：3D6×5", "aria-label": k });
        inputs.stats[k] = inp;
        grid.appendChild(el("label", null, [k, inp]));
      });
      var statWrap = el("div", { class: "field wide" }, [el("span", { text: "能力値（式または数値）" }), grid]);
      parts.push(statWrap,
        text("hp", "HP（空欄なら計算）"), text("mp", "MP（空欄なら計算）"), text("db", "DB（空欄なら計算）", { placeholder: "例：+1D6" }), text("build", "ビルド（7版、空欄なら計算）"),
        text("mov", "MOV"), text("armor", "装甲"),
        text("attacks", "攻撃（1行に1つ：名前 成功率 ダメージ メモ）", { rows: "3", placeholder: "触手 50% 1D6+DB\n噛みつき 35% 1D8 つかみ" }, true),
        text("sanLoss", "正気度喪失（成功/失敗）", { placeholder: "例：1/1D6" }), text("spells", "呪文（、区切り）"),
        text("abilities", "特殊能力（120字以内）", { rows: "3" }, true),
        text("public", "PL向けの描写（PL公開用テキストに出す。120字以内）", { rows: "2" }, true));
    }
    parts.push(text("source", "出典（書名・ページ。自作・改変なら「（改変）」等も）", { placeholder: "例：基本ルールブック p.123" }, true), text("memo", "メモ", { rows: "2" }, true));
    var form = el("div", { class: "lib-form" }, parts);
    openDialog((isNew ? "登録：" : "編集：") + kindLabel(kind), form, [
      { label: "やめる", value: "cancel" },
      { label: isNew ? "登録" : "保存", value: "save" }
    ], function () {
      var o = { id: it ? it.id : null };
      Object.keys(inputs).forEach(function (k) {
        if (k === "stats") { o.stats = {}; Object.keys(inputs.stats).forEach(function (s) { o.stats[s] = inputs.stats[s].value; }); }
        else o[k] = inputs[k].value;
      });
      if (o.stats) {
        var bad = Object.keys(o.stats).filter(function (s) { return String(o.stats[s]).trim() && !C.parseDiceFormula(o.stats[s]); });
        if (bad.length) return "能力値の式を読めません：" + bad.join("、") + "（例：3D6×5、2D6+6、80）";
      }
      var n = C.normalizeLibraryEntry(kind, o);
      if (!n) return "名前を入れてください。";
      n.updatedAt = Store.nowIso();
      var arr = libItems(kind);
      var i = it ? arr.indexOf(it) : -1;
      if (i >= 0) arr[i] = n; else arr.push(n);
      delete libRolled[n.id];
      libKind = kind; libSelected[kind] = n.id;
      libSave(); renderLibrary();
      toast((isNew ? "登録しました：" : "保存しました：") + n.name);
      return null;
    });
  }

  function libMerge(data) {
    var added = 0, updated = 0, moved = 0;
    C.LIB_KINDS.forEach(function (k) {
      var arr = LIB()[k.list];
      (data[k.list] || []).forEach(function (n) {
        // 同じIDが別の種類に入っていたら（以前に種類を取り違えて読み込んだもの）、そちらからは外す
        C.LIB_KINDS.forEach(function (o) {
          if (o.list === k.list) return;
          var other = LIB()[o.list], j = other.findIndex(function (x) { return x.id === n.id; });
          if (j >= 0) { other.splice(j, 1); moved++; if (libSelected[o.key] === n.id) libSelected[o.key] = null; }
        });
        var i = arr.findIndex(function (x) { return x.id === n.id; });
        if (i >= 0) { arr[i] = n; updated++; } else { arr.push(n); added++; }
        delete libRolled[n.id]; // 上書きした神話生物の古いロール結果は捨てる
      });
    });
    libSave(); renderLibrary();
    return { added: added, updated: updated, moved: moved };
  }

  /* 右の出力パネル（卓ごとに保存。自由に編集できる） */
  function OUT() { var t = T(); return t.libOut || (t.libOut = { text: "", mode: "kp", open: true }); }

  function renderLibOut() {
    var o = OUT();
    $("libOut").parentNode.classList.toggle("out-closed", !o.open);
    $("libOutToggle").setAttribute("aria-expanded", String(!!o.open));
    $("libOutKp").setAttribute("aria-pressed", String(o.mode !== "pl"));
    $("libOutPl").setAttribute("aria-pressed", String(o.mode === "pl"));
    if (document.activeElement !== $("libOutText")) $("libOutText").value = o.text || "";
    var n = (o.text || "").length;
    $("libOutInfo").textContent = (o.mode === "pl" ? "PL公開用" : "KP用") + "で追加します・" + n + "字・この卓に保存（規則 " + C.SCENARIO_TEXT_RULES.version + "）";
  }

  function libOutAdd(pairs) {
    var o = OUT(), warn = 0;
    var blocks = pairs.map(function (p) {
      var kind = p[0], it = p[1];
      warn += C.lintLibraryEntry(kind, it).length;
      var rolled = kind === "creature" ? libRolled[it.id] : null;
      return C.scenarioText(kind, it, o.mode, { stats: rolled || null, rolled: !!rolled });
    });
    if (!blocks.length) return;
    o.text = (o.text && o.text.trim() ? o.text.replace(/\s+$/, "") + "\n\n" : "") + blocks.join("\n\n") + "\n";
    o.open = true;
    touch(); renderLibOut();
    var ta = $("libOutText"); ta.scrollTop = ta.scrollHeight;
    toast(blocks.length + "件をテキストに追加しました" + (warn ? "（規則の注意 " + warn + "件：詳細で確認）" : "") + "。", warn ? "warn" : "");
  }

  function rulesDialog2() {
    var R = C.SCENARIO_TEXT_RULES;
    openDialog("シナリオ・セッション用テキストの規則（" + R.version + "）", el("div", null, [
      el("p", { class: "hint", text: "ルールブック・サプリの丸写しをせず、KP・PLが卓でそれだけ見れば回せる量にするための規則です。使いながら改訂します（全文はツールの docs/scenario-text-rules.md）。" }),
      el("ul", { class: "rules-list" }, R.rules.map(function (r) { return el("li", null, [el("b", { text: r[0] }), r[1]]); }))
    ]), [{ label: "閉じる", value: "cancel" }]);
  }

  function bindLibOut() {
    $("libOutToggle").addEventListener("click", function () { var o = OUT(); o.open = !o.open; touch(); renderLibOut(); });
    $("libOutKp").addEventListener("click", function () { OUT().mode = "kp"; touch(); renderLibOut(); });
    $("libOutPl").addEventListener("click", function () { OUT().mode = "pl"; touch(); renderLibOut(); });
    $("libOutText").addEventListener("input", function () { OUT().text = $("libOutText").value; touch(); renderLibOut(); });
    $("libOutCopy").addEventListener("click", function () { copyText($("libOutText").value.trim(), "テキストをコピーしました"); });
    $("libOutRules").addEventListener("click", rulesDialog2);
    $("libOutClear").addEventListener("click", function () {
      if (!OUT().text) return;
      confirmDialog("テキストをクリア", "出力パネルの内容（この卓の分）を消します。", "消す", true).then(function (ok) { if (ok) { OUT().text = ""; touch(); renderLibOut(); } });
    });
    $("libOutAddAll").addEventListener("click", function () {
      var rows = C.searchLibrary(libItems(libKind), { query: $("libQuery").value, edition: $("libEdition").value, tag: $("libTag").value });
      if (!rows.length) { toast("追加する項目がありません。", "warn"); return; }
      libOutAdd(rows.map(function (it) { return [libKind, it]; }));
    });
  }

  // ツールに収録した資料（data/library.json）。版ごとに一度だけ、まだ無いIDを足す（消したもの・編集したものは戻さない）
  var LIB_BUNDLE = "20261210-01";
  var LIB_URL = "./data/library.json?v=" + LIB_BUNDLE;
  function loadBundledLibrary() {
    if (state.libBundle === LIB_BUNDLE) return;
    fetch(LIB_URL, { cache: "force-cache" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (text) {
      var data = C.parseLibraryImport(text), seen = state.libBundleIds || [], added = 0, moved = 0;
      C.LIB_KINDS.forEach(function (k) {
        var arr = LIB()[k.list];
        data[k.list].forEach(function (n) {
          // 以前に別の種類（神話生物など）として読み込まれた同じIDは、正しい種類へ移す（中身は収録データで置き換える）
          var wrong = false;
          C.LIB_KINDS.forEach(function (o) {
            if (o.list === k.list) return;
            var other = LIB()[o.list], j = other.findIndex(function (x) { return x.id === n.id; });
            if (j >= 0) { other.splice(j, 1); wrong = true; if (libSelected[o.key] === n.id) libSelected[o.key] = null; }
          });
          if (wrong) { if (!arr.some(function (x) { return x.id === n.id; })) arr.push(n); if (seen.indexOf(n.id) < 0) seen.push(n.id); moved++; return; }
          if (seen.indexOf(n.id) >= 0 || arr.some(function (x) { return x.id === n.id; })) return;
          arr.push(n); seen.push(n.id); added++;
        });
      });
      // サプリ（パルプのアーキタイプ・パルプタレント）も同じ決まりで一度だけ足す
      var supAdded = 0, raw = {};
      try { raw = JSON.parse(text).supplements || {}; } catch (e) { raw = {}; }
      C.SUP_KINDS.forEach(function (k) {
        var arr = SUP()[k.list];
        (raw[k.list] || []).forEach(function (o) {
          var n = C.normalizeSupEntry(k.key, o);
          if (!n || seen.indexOf(n.id) >= 0 || arr.some(function (x) { return x.id === n.id; })) return;
          arr.push(n); seen.push(n.id); supAdded++;
        });
      });
      added += supAdded;
      state.libBundle = LIB_BUNDLE; state.libBundleIds = seen;
      if (supAdded) renderSupplements();
      libSave(); renderLibrary();
      if (added || moved) toast("収録データ：" + [added ? added + "件を追加" : "", moved ? moved + "件を正しい種類へ移動" : ""].filter(Boolean).join("・") + "しました。");
    }).catch(function () { /* オフラインなどで読めなければ次回 */ });
  }

  function bindLibrary() {
    bindLibOut();
    $("libQuery").addEventListener("input", renderLibrary);
    $("libEdition").addEventListener("change", renderLibrary);
    $("libTag").addEventListener("change", renderLibrary);
    $("libAdd").addEventListener("click", function () { libEdit(libKind, null); });
    $("libExport").addEventListener("click", function () {
      var lib = LIB();
      if (!C.LIB_KINDS.some(function (k) { return lib[k.list].length; })) { toast("書き出すデータがありません。", "warn"); return; }
      download("gm-monitor-library-" + Store.nowIso().slice(0, 10) + ".json", C.libraryExport(lib, Store.nowIso()));
    });
    $("libImport").addEventListener("click", function () {
      pickJsonFile().then(function (text) {
        if (!text) return;
        var data;
        try { data = C.parseLibraryImport(text); } catch (e) { toast("読み込めませんでした：" + e.message, "error"); return; }
        if (!C.LIB_KINDS.some(function (k) { return data[k.list].length; })) { toast("武器・アーティファクト・神話生物・呪文が見つかりませんでした。", "warn"); return; }
        confirmDialog("資料を読み込む", C.LIB_KINDS.map(function (k) { return k.label + " " + data[k.list].length + "件"; }).join("・") + (data.skipped ? "（名前の無い " + data.skipped + "件は飛ばします）" : "") + "。同じIDのものは上書き、それ以外は追加します。", "読み込む").then(function (ok) {
          if (!ok) return;
          var r = libMerge(data);
          toast("追加 " + r.added + "件・上書き " + r.updated + "件" + (r.moved ? "・種類を直した " + r.moved + "件" : ""));
        });
      });
    });
    $("libSample").addEventListener("click", function () {
      var sample = {};
      C.LIB_KINDS.forEach(function (k) { sample[k.list] = (C.LIBRARY_SAMPLE[k.list] || []).map(function (o) { return C.normalizeLibraryEntry(k.key, o); }); });
      var r = libMerge(sample);
      var first = (C.LIBRARY_SAMPLE[C.libKindOf(libKind).list] || [])[0];
      if (first) libSelected[libKind] = first.id;
      renderLibrary();
      toast("架空の入力例を入れました（" + (r.added ? "追加" : "上書き") + "）。");
    });
  }

  function renderAll() {
    // 卓を切り替えたら、前の卓で作った取込プレビュー（既存参加者への参照を含む）は捨てる
    if (renderedTableId !== state.currentTableId) {
      if (renderedTableId !== null && pendingImports.length) { pendingImports = []; renderImportPreview(); }
      renderedTableId = state.currentTableId;
    }
    renderTableSelect();
    renderCards();
    renderLog();
    syncSkillControls();
    renderAbility();
    renderChips();
    renderSkills();
    renderRollNote();
    renderResistOptions();
    renderOccupations();
    renderSupplements();
    renderColorActions();
    if (palCurrent) $("palToPcs").disabled = !visibleParticipants().length;
    renderLogResult();
    renderChecklist();
    renderChoice();
    renderDice();
    renderReport();
    renderLibrary();
    renderLibOut();
  }

  function init() {
    Store.on(function (kind, detail) {
      var s = $("saveState");
      if (kind === "saved") { s.textContent = "保存済み " + new Date(detail).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }); s.className = "save-state ok"; }
      else if (kind === "dirty") { s.textContent = "保存中…"; s.className = "save-state"; }
      else if (kind === "error") { s.textContent = "保存エラー"; s.className = "save-state err"; toast(detail, "error"); }
      else if (kind === "conflict") {
        s.textContent = "他のタブで更新"; s.className = "save-state err";
        if (!document.querySelector(".toast.conflict")) {
          toast("他のタブ（またはウィンドウ）でデータが更新されました。上書きを防ぐため保存を止めています。", "error conflict", { label: "再読み込み", run: function () { location.reload(); } });
        }
      }
    });
    state = Store.load();

    $("importPreviewBtn").addEventListener("click", previewImport);
    $("manualAddBtn").addEventListener("click", manualAdd);
    $("advanceBtn").addEventListener("click", advanceTime);
    $("undoBtn").addEventListener("click", undoLast);
    $("removeAllBtn").addEventListener("click", function () { askRemoveParticipants(T().participants.slice()); });
    $("displayBtn").addEventListener("click", displayDialog);
    $("rulesBtn").addEventListener("click", rulesDialog);
    $("checkAddBtn").addEventListener("click", function () { if (addChecklist([$("checkInput").value])) $("checkInput").value = ""; $("checkInput").focus(); });
    $("checkInput").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); $("checkAddBtn").click(); } });
    $("checkHeadingBtn").addEventListener("click", function () { if (addChecklist([$("checkInput").value], true)) $("checkInput").value = ""; });
    $("checkBulkBtn").addEventListener("click", function () { var n = addChecklist($("checkBulk").value.split(/\r?\n/)); if (n) { $("checkBulk").value = ""; toast(n + "件追加しました。"); } });
    $("checkAllBtn").addEventListener("click", function () { setAllChecks(true); });
    $("checkNoneBtn").addEventListener("click", function () { setAllChecks(false); });
    $("checkClearBtn").addEventListener("click", function () {
      confirmDialog("チェックリストを削除", "この卓のチェック項目をすべて削除します。", "削除", true).then(function (ok) { if (ok) { T().checklist.items = []; touch(); renderChecklist(); } });
    });
    $("checkPerChar").addEventListener("change", function () { T().checklist.perChar = $("checkPerChar").checked; touch(); renderChecklist(); });
    $("checkOpenOnly").addEventListener("change", function () { T().checklist.openOnly = $("checkOpenOnly").checked; touch(); renderChecklist(); });
    document.querySelectorAll("[data-jump]").forEach(function (b) { b.addEventListener("click", function () { jump(b.getAttribute("data-jump")); }); });
    $("navAfter").addEventListener("click", function () { openView("after"); });
    $("afterBack").addEventListener("click", function (e) { e.preventDefault(); openView("main"); });
    window.addEventListener("popstate", syncViewFromUrl);
    window.addEventListener("resize", fitAfterView);
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !$("dialog").open) { e.preventDefault(); undoLast(); }
    });

    bindMenu();
    bindSkillControls();
    bindRollTools();
    sectionLock.bind();
    bindOccupations();
    bindSupplements();
    bindSkills();
    bindPalette();
    bindColors();
    bindChoice();
    bindDice();
    bindReport();
    bindLibrary();
    renderAll();
    loadBundledLibrary();
    if (!T().participants.length) $("importDetails").open = true;
    if (location.hash === "#after") showView("after");
  }

  init();
})();
