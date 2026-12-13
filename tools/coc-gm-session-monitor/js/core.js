/*
 * CoC GMセッションモニター — 計算ロジック（DOM非依存）
 * ブラウザでは window.GMCore、Node では module.exports。
 * 判定やルール適用を確定させる処理は置かない。ここで出すのは比較・警告・コマンド文字列だけ。
 */
(function (root) {
  "use strict";

  var ABILITY_KEYS = ["STR", "CON", "POW", "DEX", "APP", "SIZ", "INT", "EDU"];

  // 6版で名称が違い、7版の技能と同じ行で比べる対応（名称差）。数値は変換しない。
  var RENAMED_6E_TO_7E = {
    "博物学": "自然",
    "薬学": "科学：薬学",
    "生物学": "科学：生物学",
    "化学": "科学：化学",
    "物理学": "科学：物理学",
    "地質学": "科学：地質学",
    "天文学": "科学：天文学"
  };
  var RENAMED_7E_TO_6E = {};
  Object.keys(RENAMED_6E_TO_7E).forEach(function (k) { RENAMED_7E_TO_6E[RENAMED_6E_TO_7E[k]] = k; });

  // 判定用の技能（アイデア等）は技能比較表に出さない
  var DICE_SKILLS = ["正気度ロール", "アイデア", "幸運", "知識", "SAN"];

  var CATEGORY_LABELS = {
    combat: "戦闘", explore: "探索", action: "行動", social: "交渉", knowledge: "知識", other: "まれな技能"
  };
  var CATEGORY_ORDER = ["explore", "combat", "action", "social", "knowledge", "other"];

  // 類似技能タグ（検索用の独自分類。公式の技能統合ではない）
  var SKILL_TAGS = {
    "痕跡発見": ["目星", "聞き耳", "追跡", "鑑定", "写真術"],
    "情報収集": ["図書館", "コンピューター", "言いくるめ", "信用", "説得", "経理", "法律"],
    "機械知識": ["機械修理", "電気修理", "重機械操作", "電子工学", "コンピューター", "運転", "操縦"],
    "危機回避": ["回避", "隠れる", "忍び歩き", "隠密", "跳躍", "登攀", "水泳", "応急手当"],
    "神秘知識": ["オカルト", "クトゥルフ神話技能", "人類学", "考古学", "歴史", "伝承"],
    "人間心理": ["心理学", "精神分析", "言いくるめ", "説得", "魅惑", "威圧", "信用"],
    "生物知識": ["医学", "応急手当", "科学：薬学", "科学：生物学", "自然", "サバイバル"],
    "社会知識": ["法律", "経理", "歴史", "信用", "値切り"],
    "三大技能": ["目星", "聞き耳", "図書館"]
  };

  var DEFAULT_RULES = {
    // 不定の狂気ライン = ceil(基準SAN / sanDivisor)
    sanDivisor: 5,
    // 1回の減少がこの値以上なら一時的狂気の目安として警告
    tempInsanity: 5,
    // MP回復（ゲーム内1時間あたり）。6版は POW / mp6Divisor、7版は mp7PerHour
    mp6Divisor: 24,
    mp7PerHour: 1,
    // 最大MPに達したら端数を捨てる
    discardFractionAtFull: true
  };

  function isNum(v) { return typeof v === "number" && isFinite(v); }

  function toNum(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function round(v, digits) {
    var m = Math.pow(10, digits || 0);
    return Math.round(v * m) / m;
  }

  function uid(prefix) {
    var id;
    if (root.crypto && typeof root.crypto.randomUUID === "function") id = root.crypto.randomUUID();
    else id = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
    return prefix ? prefix + ":" + id : id;
  }

  /* ---------- 能力値 ---------- */

  // 比較尺度（6版相当）: 6版=原値、7版=原値/5（丸めない）
  function scaleStat(value, edition) {
    if (!isNum(value)) return null;
    return edition === "7e" ? value / 5 : value;
  }

  function formatScaled(v) {
    if (!isNum(v)) return "";
    return Number.isInteger(v) ? String(v) : String(round(v, 1));
  }

  // entries: [{ edition, abilities:{STR..}, hp, mp, sanCur, sanMax, luck, db }]
  function buildAbilityTable(entries) {
    var columns = ABILITY_KEYS.map(function (k) { return { key: k, label: k, kind: "ability" }; }).concat([
      { key: "HP", label: "HP", kind: "raw" },
      { key: "MP", label: "MP", kind: "raw" },
      { key: "SANCUR", label: "SAN", sub: "現在", kind: "raw" },
      { key: "SANMAX", label: "SAN", sub: "最大", kind: "raw" },
      { key: "LUCK", label: "幸運", kind: "raw" },
      { key: "DB", label: "DB", kind: "text" },
      { key: "SUM", label: "能力", sub: "合計", kind: "sum" },
      { key: "AVG", label: "能力", sub: "平均", kind: "avg" }
    ]);

    var rows = entries.map(function (e) {
      var cells = {};
      var ab = e.abilities || {};
      var count = 0, rawSum = 0, scaledSum = 0;
      ABILITY_KEYS.forEach(function (k) {
        var v = toNum(ab[k]);
        var cell = { value: v, compare: scaleStat(v, e.edition), text: v === null ? "?" : String(v), sub: "" };
        if (v !== null) {
          count += 1; rawSum += v; scaledSum += cell.compare;
          if (e.edition === "7e") cell.sub = formatScaled(cell.compare);
        }
        cells[k] = cell;
      });
      function raw(v) { v = toNum(v); return { value: v, compare: v, text: v === null ? "—" : String(v), sub: "" }; }
      cells.HP = raw(e.hp);
      cells.MP = raw(e.mp);
      cells.SANCUR = raw(e.sanCur);
      cells.SANMAX = raw(e.sanMax);
      cells.LUCK = raw(e.luck);
      if (e.luckDerived && cells.LUCK.value !== null) cells.LUCK.sub = "算出";
      cells.DB = { value: null, compare: null, text: e.db ? String(e.db) : "—", sub: "" };
      var complete = count === ABILITY_KEYS.length;
      cells.SUM = {
        value: count ? rawSum : null,
        compare: complete ? scaledSum : null,
        text: count ? String(rawSum) : "?",
        sub: (e.edition === "7e" && count ? formatScaled(scaledSum) : "") + (complete ? "" : (count ? " " + count + "/8項目" : ""))
      };
      cells.AVG = {
        value: count ? rawSum / count : null,
        compare: complete ? scaledSum / 8 : null,
        text: count ? formatScaled(round(rawSum / count, 3)) : "?",
        sub: e.edition === "7e" && count ? formatScaled(round(scaledSum / count, 3)) : ""
      };
      cells.SUM.sub = cells.SUM.sub.trim();
      return { cells: cells };
    });

    // ★: 比較尺度で列ごとの最大値（2人以上の比較可能値があるときだけ）
    columns.forEach(function (col) {
      if (col.kind === "text") return;
      var vals = rows.map(function (r) { return r.cells[col.key].compare; }).filter(isNum);
      if (vals.length < 2) return;
      var max = Math.max.apply(null, vals);
      rows.forEach(function (r) {
        var c = r.cells[col.key];
        if (isNum(c.compare) && Math.abs(c.compare - max) < 1e-9) c.star = true;
      });
    });

    return { columns: columns, rows: rows };
  }

  // 幸運: パレットの「幸運」値 → 6版のみ POW×5 を算出（明示） → 不明
  function resolveLuck(character) {
    var skills = (character && character.skills) || [];
    for (var i = 0; i < skills.length; i++) {
      if (skills[i].name === "幸運" && isNum(skills[i].value)) return { value: skills[i].value, derived: false };
    }
    var pow = character && character.abilities ? toNum(character.abilities.POW) : null;
    if (character && character.edition === "6e" && pow !== null) return { value: pow * 5, derived: true };
    return { value: null, derived: false };
  }

  /* ---------- SAN / MP ---------- */

  function rulesOf(r) {
    var out = {};
    Object.keys(DEFAULT_RULES).forEach(function (k) { out[k] = r && r[k] !== undefined ? r[k] : DEFAULT_RULES[k]; });
    return out;
  }

  // 基準SANから不定の狂気ラインを出す（目安。確定はしない）
  function sanInfo(baseline, current, rules) {
    rules = rulesOf(rules);
    if (!isNum(baseline)) return null;
    var threshold = Math.ceil(baseline / rules.sanDivisor);
    var line = baseline - threshold;
    var lost = isNum(current) ? baseline - current : null;
    return {
      threshold: threshold,
      line: line,
      lost: lost,
      reached: isNum(current) && current <= line,
      remaining: isNum(current) ? current - line : null
    };
  }

  function isTempInsanityDrop(before, after, rules) {
    rules = rulesOf(rules);
    return isNum(before) && isNum(after) && before - after >= rules.tempInsanity;
  }

  function mpRatePerHour(edition, pow, rules) {
    rules = rulesOf(rules);
    if (edition === "7e") return rules.mp7PerHour;
    if (edition === "6e") return isNum(pow) ? pow / rules.mp6Divisor : null;
    return null;
  }

  // MP回復。端数は frac に保持し、整数になった分だけ反映する。
  function advanceMp(mp, mpMax, frac, rate, hours, rules) {
    rules = rulesOf(rules);
    frac = isNum(frac) ? frac : 0;
    if (!isNum(mp) || !isNum(rate) || !isNum(hours) || hours <= 0) return { mp: mp, frac: frac, gained: 0 };
    var total = frac + rate * hours;
    // 浮動小数の誤差（0.9999999 等）を吸収。端数そのものは丸めずに持ち越す。
    var gain = Math.floor(total + 1e-9);
    var rest = total - gain;
    if (Math.abs(rest) < 1e-9) rest = 0;
    var next = mp + gain;
    if (isNum(mpMax) && next >= mpMax) {
      next = Math.max(mp, mpMax);
      if (rules.discardFractionAtFull) rest = 0;
    }
    return { mp: next, frac: rest, gained: next - mp };
  }

  /* ---------- 技能 ---------- */

  function baseOf(name) {
    var i = name.indexOf("：");
    return i >= 0 ? name.slice(0, i) : name;
  }

  function rowKeyFor(name, edition) {
    if (edition === "6e" && RENAMED_6E_TO_7E[name]) return RENAMED_6E_TO_7E[name];
    return name;
  }

  function nativeNameFor(rowKey, edition) {
    if (edition === "6e" && RENAMED_7E_TO_6E[rowKey]) return RENAMED_7E_TO_6E[rowKey];
    return rowKey;
  }

  // 初期値: 能力値依存は式IDで計算、それ以外は共通パーサーの表。見つからなければ null（非対応）。
  function initialValue(name, edition, abilities, tables) {
    abilities = abilities || {};
    var dex = toNum(abilities.DEX), edu = toNum(abilities.EDU);
    var base = baseOf(name);
    if (base === "回避") {
      if (dex === null) return { value: null, unknown: true };
      return { value: edition === "7e" ? Math.floor(dex / 2) : dex * 2, formula: true };
    }
    if (base === "母国語") {
      if (edu === null) return { value: null, unknown: true };
      return { value: edition === "7e" ? edu : edu * 5, formula: true };
    }
    var table = tables && (edition === "7e" ? tables.INITIAL_7E : tables.INITIAL_6E);
    if (!table) return null;
    var keys = [name, base];
    if (base.indexOf("/") >= 0) keys.push(base.split("/")[0]);
    for (var i = 0; i < keys.length; i++) {
      if (Object.prototype.hasOwnProperty.call(table, keys[i])) return { value: table[keys[i]] };
    }
    return null;
  }

  function normalizeSearch(s) {
    s = String(s || "");
    if (s.normalize) s = s.normalize("NFKC");
    return s.toLowerCase().replace(/[\s　]+/g, "").replace(/[（(:：]/g, "：").replace(/[)）]/g, "");
  }

  function searchTokens(q) {
    return String(q || "").split(/[\s　,，、]+/).map(normalizeSearch).filter(Boolean);
  }

  /*
   * chars: [{ id, edition, abilities, skills:[{name,value,category}] }]
   * tables: { INITIAL_6E, INITIAL_7E, categorize? }
   * opts: { fill, rare, filter:'all'|'grown'|'high', sort:'category'|'name'|'max', query, category, tag, threshold, starIncludesFilled }
   */
  function buildSkillTable(chars, tables, opts) {
    opts = opts || {};
    var rowMap = {};
    var order = [];

    function ensureRow(key) {
      if (!rowMap[key]) { rowMap[key] = { key: key, label: key, alias6: null, category: null, cells: {}, firstSeen: order.length }; order.push(key); }
      return rowMap[key];
    }

    chars.forEach(function (c) {
      (c.skills || []).forEach(function (s) {
        if (!s || !s.name || DICE_SKILLS.indexOf(s.name) >= 0) return;
        var key = rowKeyFor(s.name, c.edition);
        var row = ensureRow(key);
        if (key !== s.name && c.edition === "6e") row.alias6 = s.name;
        if (!row.category && s.category && s.category !== "dice") row.category = s.category;
        if (!row.cells[c.id]) row.cells[c.id] = { value: isNum(s.value) ? s.value : null, explicit: true, token: s.valueToken || null };
      });
    });

    if (opts.rare && tables) {
      var eds = {};
      chars.forEach(function (c) { eds[c.edition] = true; });
      ["6e", "7e"].forEach(function (ed) {
        if (!eds[ed]) return;
        var t = ed === "7e" ? tables.INITIAL_7E : tables.INITIAL_6E;
        Object.keys(t || {}).forEach(function (name) {
          if (name === "他の言語") return; // 「ほかの言語」と重複
          var key = rowKeyFor(name, ed);
          var row = ensureRow(key);
          if (key !== name && ed === "6e") row.alias6 = name;
        });
      });
    }

    var rows = order.map(function (k) { return rowMap[k]; });

    rows.forEach(function (row) {
      if (!row.category) {
        var cat = null;
        if (tables && typeof tables.categorize === "function") {
          var ed = chars.some(function (c) { return c.edition === "7e"; }) ? "7e" : "6e";
          cat = tables.categorize(row.key, row.key, ed);
        }
        row.category = cat && cat !== "dice" ? cat : "other";
      }
      if (row.category === "dice") row.category = "other";

      chars.forEach(function (c) {
        var cell = row.cells[c.id];
        if (cell && cell.value !== null) {
          var ini = initialValue(nativeNameFor(row.key, c.edition), c.edition, c.abilities, tables);
          cell.initial = ini && isNum(ini.value) ? ini.value : null;
          return;
        }
        if (cell && cell.value === null) { cell.text = cell.token || "?"; cell.state = "unknown"; return; }
        var native = nativeNameFor(row.key, c.edition);
        var ini2 = initialValue(native, c.edition, c.abilities, tables);
        if (!ini2) { row.cells[c.id] = { value: null, state: "na", text: "—" }; return; }
        if (!isNum(ini2.value)) { row.cells[c.id] = { value: null, state: "unknown", text: "?" }; return; }
        row.cells[c.id] = { value: ini2.value, initial: ini2.value, filled: true, state: "filled", text: String(ini2.value) };
      });

      chars.forEach(function (c) {
        var cell = row.cells[c.id];
        if (cell.explicit && cell.value !== null) { cell.state = "explicit"; cell.text = String(cell.value); }
        if (cell.filled && !opts.fill) { cell.hidden = true; }
      });

      // 6版名称の注記
      row.note = row.alias6 ? "6版：" + row.alias6 : "";
    });

    var threshold = isNum(opts.threshold) ? opts.threshold : 70;
    var starFilled = opts.starIncludesFilled !== false;

    rows.forEach(function (row) {
      var vals = [];
      chars.forEach(function (c) {
        var cell = row.cells[c.id];
        if (cell.hidden || !isNum(cell.value)) return;
        if (cell.filled && !starFilled) return;
        vals.push(cell.value);
      });
      row.max = vals.length ? Math.max.apply(null, vals) : null;
      row.comparable = vals.length;
      chars.forEach(function (c) {
        var cell = row.cells[c.id];
        if (cell.hidden || !isNum(cell.value)) return;
        if (cell.filled && !starFilled) return;
        if (vals.length >= 2 && cell.value === row.max) cell.star = true;
        if (cell.value >= threshold) cell.high = true;
      });
      row.grown = chars.some(function (c) {
        var cell = row.cells[c.id];
        return cell.state === "explicit" && isNum(cell.initial) && cell.value > cell.initial || cell.state === "explicit" && cell.initial === null;
      });
      row.anyHigh = chars.some(function (c) { var cell = row.cells[c.id]; return !cell.hidden && isNum(cell.value) && cell.value >= threshold; });
      row.anyVisible = chars.some(function (c) { var cell = row.cells[c.id]; return !cell.hidden && cell.state !== "na"; });
    });

    var tokens = searchTokens(opts.query);
    var tagSkills = opts.tag && SKILL_TAGS[opts.tag] ? SKILL_TAGS[opts.tag] : null;

    rows = rows.filter(function (row) {
      if (!row.anyVisible && !opts.rare) return false;
      if (opts.filter === "grown" && !row.grown) return false;
      if (opts.filter === "high" && !row.anyHigh) return false;
      if (opts.category && row.category !== opts.category) return false;
      if (tagSkills) {
        var hit = tagSkills.some(function (t) { return row.key === t || baseOf(row.key) === t || row.alias6 === t; });
        if (!hit) return false;
      }
      if (tokens.length) {
        var hay = normalizeSearch(row.key + " " + (row.alias6 || ""));
        if (!tokens.some(function (t) { return hay.indexOf(t) >= 0; })) return false;
      }
      return true;
    });

    if (tagSkills) {
      rows.sort(function (a, b) { return tagIndex(a) - tagIndex(b); });
    } else if (opts.sort === "name") {
      rows.sort(function (a, b) { return a.key.localeCompare(b.key, "ja"); });
    } else if (opts.sort === "max") {
      rows.sort(function (a, b) { return (b.max === null ? -1 : b.max) - (a.max === null ? -1 : a.max) || a.firstSeen - b.firstSeen; });
    } else {
      rows.sort(function (a, b) {
        return CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.firstSeen - b.firstSeen;
      });
    }

    function tagIndex(row) {
      for (var i = 0; i < tagSkills.length; i++) {
        var t = tagSkills[i];
        if (row.key === t || baseOf(row.key) === t || row.alias6 === t) return i;
      }
      return 999;
    }

    return { rows: rows, threshold: threshold };
  }

  // bonus: 7版のみ。正＝ボーナスダイス数、負＝ペナルティダイス数（BCDice Cthulhu7th の CC(n)）
  function rollCommand(edition, value, label, bonus) {
    if (!isNum(value)) return "";
    var cmd = "CCB";
    if (edition === "7e") {
      bonus = Math.max(-2, Math.min(2, Math.trunc(Number(bonus) || 0)));
      cmd = bonus ? "CC(" + bonus + ")" : "CC";
    }
    return cmd + "<=" + value + " 【" + label + "】";
  }

  // 組合せロール：6版 CBRB(x,y)、7版 CBR(x,y)
  function comboCommand(edition, a, b, labelA, labelB) {
    if (!isNum(a) || !isNum(b)) return "";
    var cmd = edition === "7e" ? "CBR" : "CBRB";
    return cmd + "(" + a + "," + b + ") 【" + labelA + "＋" + labelB + "】";
  }

  // 抵抗表ロール（6版）：RESB(能動側-受動側)
  function resistCommand(active, passive, labelA, labelB) {
    if (!isNum(active) || !isNum(passive)) return "";
    var label = labelA && labelB ? labelA + " 対 " + labelB : (labelA || labelB || "抵抗");
    return "RESB(" + active + "-" + passive + ") 【" + label + "】";
  }

  /* ---------- 職業検索 ---------- */

  // 技能名の比較用キー。6版の旧名称は7版名に寄せ、括弧は「：」にそろえる
  function occSkillKey(name) {
    var n = String(name || "").trim();
    if (RENAMED_6E_TO_7E[n]) n = RENAMED_6E_TO_7E[n];
    return normalizeSearch(n);
  }

  // 検索語 token が技能名 skill に当たるか：完全一致、または「芸術」→「芸術：写真」のような小項目
  function skillHit(skill, token) {
    var k = occSkillKey(skill);
    var t = occSkillKey(token);
    if (!t) return false;
    return k === t || k.indexOf(t + "：") === 0;
  }

  function occupationOptions(job) {
    var out = [];
    (job.skillOptions || []).forEach(function (o) { (o.options || []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); });
    return out;
  }

  // wanted の各技能を、それを含む選択グループへ割り当てる（グループごとに choose 個まで）。バックトラック。
  function assignOptions(wanted, groups) {
    var used = groups.map(function () { return 0; });
    function go(i) {
      if (i >= wanted.length) return true;
      for (var g = 0; g < groups.length; g++) {
        var grp = groups[g];
        var cap = Math.max(1, Number(grp.choose) || 1);
        if (used[g] >= cap) continue;
        if (!(grp.options || []).some(function (x) { return skillHit(x, wanted[i]); })) continue;
        used[g]++;
        if (go(i + 1)) return true;
        used[g]--;
      }
      return false;
    }
    return go(0);
  }

  /*
   * jobs: occupations.json の配列
   * opts: { query, edition:'all'|'6e'|'7e', category, skills:[技能名], includeOptions }
   * 戻り値: [{ job, hits:{ 技能名: 'fixed'|'option' } }]（データの順）
   */
  function searchOccupations(jobs, opts) {
    opts = opts || {};
    var tokens = searchTokens(opts.query);
    var skills = (opts.skills || []).map(function (x) { return String(x || "").trim(); }).filter(Boolean);
    var out = [];
    (jobs || []).forEach(function (job) {
      if (opts.edition && opts.edition !== "all" && job.ruleType !== opts.edition) return;
      if (opts.source && (job.sourceShort || job.source) !== opts.source) return;
      if (opts.category && job.occupationCategory !== opts.category) return;
      var options = occupationOptions(job);
      if (tokens.length) {
        var tx = (opts.texts && opts.texts[job.id]) || {};
        var hay = normalizeSearch([job.name, job.occupationCategory, job.source, tx.description || job.description, tx.special || job.special, tx.note || job.note].concat(job.skills || [], options, job.keywords || []).join("|"));
        var hayKeys = (job.skills || []).concat(options).map(occSkillKey).join("|");
        if (!tokens.every(function (t) { return hay.indexOf(t) >= 0 || hayKeys.indexOf(occSkillKey(t)) >= 0; })) return;
      }
      var hits = {}, rest = [];
      for (var i = 0; i < skills.length; i++) {
        var sk = skills[i];
        if ((job.skills || []).some(function (x) { return skillHit(x, sk); })) hits[sk] = "fixed";
        else if (opts.includeOptions) rest.push(sk);
        else return;
      }
      // 選択式で当てる技能は、各グループの「choose 個まで」に収まる割り当てがあるときだけ通す
      if (rest.length) {
        if (!assignOptions(rest, job.skillOptions || [])) return;
        rest.forEach(function (sk) { hits[sk] = "option"; });
      }
      out.push({ job: job, hits: hits });
    });
    return out;
  }

  // 職業の技能1つが、検索した技能のどれかに当たるか
  function occSkillMatched(skill, wanted) {
    return (wanted || []).some(function (w) { return skillHit(skill, w); });
  }

  /*
   * 職業の詳細（v0.90）
   * 職業データ（探索者ヘルパー由来）には説明・特記・ポイントの式が無い。
   * 職業技能ポイントの式は 6版の基本ルール「EDU×20」を既定にし、それ以外は利用者のメモ（occNotes）から出す。
   */
  function occDefaultFormulas(job) {
    if (job && job.pointsFormula) return { points: String(job.pointsFormula), note: "職業データの登録値" };
    if (job && job.ruleType === "6e") return { points: "EDU×20", note: "6版の基本ルール" };
    if (job && job.ruleType === "7e") return { points: "", note: "7版は職業ごとに式が違うので、メモに書いてください" };
    return { points: "", note: "" };
  }

  function normalizeOccNote(n) {
    if (!n || typeof n !== "object") return null;
    var out = {};
    ["description", "traits", "formula"].forEach(function (k) { var v = String(n[k] == null ? "" : n[k]).trim(); if (v) out[k] = v.slice(0, 4000); });
    return Object.keys(out).length ? out : null;
  }

  // コピー用の職業テキスト（キャラ作成時の貼り付け用）
  var RULE_LABELS = { "6e": "6版", "7e": "7版", pulp: "パルプ" };

  // 「芸術／製作（専門分野を1つ選ぶ）」のように、専門分野を自分で決める固定技能か
  function occSpecialtySlot(skill) { return /（[^）]*(専門分野|任意の分野)[^）]*）/.test(String(skill || "")); }
  // 専門分野を書き込んだ技能名（「芸術／製作（写真）」）
  function occFillSpecialty(skill, value) {
    var v = String(value || "").trim();
    return v ? String(skill).replace(/（[^）]*(専門分野|任意の分野)[^）]*）/, "（" + v + "）") : String(skill);
  }

  /*
   * コピー用の職業テキスト（キャラ作成時の貼り付け用）
   * picks: { spec: { 技能のindex: 専門分野 }, groups: [[選んだ技能…], …] }（詳細パネルで選んだもの）
   * text: 読み込んだ説明（description・special）
   */
  function occupationText(job, note, picks, text) {
    note = note || {}; picks = picks || {}; text = text || {};
    var def = occDefaultFormulas(job);
    var lines = [];
    lines.push("職業：" + job.name + "（" + (RULE_LABELS[job.ruleType] || "") + (job.sourceShort || job.source ? "・" + (job.sourceShort || job.source) : "") + (job.page ? " " + job.page : "") + "）");
    var desc = note.description || text.description;
    if (desc) lines.push("説明：" + desc);
    var spec = picks.spec || {};
    lines.push("職業技能：" + (job.skills || []).map(function (sk, i) { return occFillSpecialty(sk, spec[i]); }).join("、"));
    (job.skillOptions || []).forEach(function (o, gi) {
      var chosen = ((picks.groups || [])[gi] || []).map(function (x) { return String(x || "").trim(); }).filter(Boolean);
      if (chosen.length) { lines.push("選択（" + o.label + "）：" + chosen.join("、")); return; }
      var list = (o.options || []).filter(function (x) { return x && x !== "任意の技能"; });
      lines.push("選択：" + o.label + (Number(o.choose) > 1 ? "から" + o.choose + "つ" : "") + (list.length ? "（" + list.join("、") + "）" : ""));
    });
    var formula = note.formula || def.points;
    if (formula) lines.push("職業技能ポイント：" + formula);
    if (job.credit) lines.push("信用：" + job.credit);
    var traits = [text.special, note.traits].filter(Boolean).join("\n");
    if (traits) lines.push("特記：" + traits);
    return lines.join("\n");
  }

  /* ---------- 技能の情報（data/skills.json） ---------- */

  // 技能名（「科学（生物学）」「射撃：拳銃」「芸術／製作（演劇）」「こぶし（パンチ）」など）から技能の情報を探す
  function skillLookup(skills, name) {
    var list = skills || [];
    var raw = String(name || "").trim();
    if (!raw) return null;
    var n = normalizeSearch(raw);
    function find(key) {
      return list.find(function (e) {
        return normalizeSearch(e.name) === key || (e.aliases || []).some(function (a) { return normalizeSearch(a) === key; });
      }) || null;
    }
    var hit = find(n);
    if (hit) return hit;
    // 6版の旧名称（博物学など）は別の項目があるのでそのまま、7版の「科学：薬学」は「薬学」ではなく「科学」に寄せる
    var base = raw.split(/[（(：:]/)[0].trim();
    if (/^芸術[／/]製作$/.test(base)) base = "芸術";
    if (base && base !== raw) return find(normalizeSearch(base));
    return null;
  }

  var SKILL_CATEGORY_LABELS = { explore: "探索", combat: "戦闘", action: "行動", social: "交渉", knowledge: "知識", other: "その他" };

  // 初期値の表示（「6版 25%・7版 20%」）
  function skillBaseText(e) {
    var b = (e && e.base) || {};
    var out = [];
    ["6e", "7e"].forEach(function (ed) {
      if (b[ed] === undefined || b[ed] === null) return;
      var v = b[ed];
      out.push(RULE_LABELS[ed] + " " + (typeof v === "number" ? v + "%" : v));
    });
    return out.join("・");
  }

  // コピー用の技能テキスト
  function skillText(e) {
    if (!e) return "";
    var lines = ["【技能】" + e.name + (skillBaseText(e) ? "（初期値：" + skillBaseText(e) + "）" : "")];
    if (e.description) lines.push(e.description);
    (e.notes || []).forEach(function (x) { lines.push("・" + x); });
    if (e.specializations && e.specializations.length) lines.push("専門分野の例：" + e.specializations.join("、"));
    if (e.source) lines.push("出典：" + e.source);
    return lines.join("\n");
  }

  function searchSkills(skills, opts) {
    opts = opts || {};
    var toks = searchTokens(opts.query);
    return (skills || []).filter(function (e) {
      if (opts.edition && opts.edition !== "all" && !(e.base && e.base[opts.edition] !== undefined)) return false;
      if (opts.category && e.category !== opts.category) return false;
      if (!toks.length) return true;
      var hay = normalizeSearch([e.name, e.description].concat(e.aliases || [], e.specializations || [], e.notes || []).join("|"));
      return toks.every(function (t) { return hay.indexOf(t) >= 0; });
    });
  }

  // 職業の説明ファイル（配列、または { items: [...] }）を { id: { description, special, alliesExample, note } } にする
  function parseOccTexts(raw) {
    var data = typeof raw === "string" ? JSON.parse(raw) : raw;
    var list = Array.isArray(data) ? data : data && (data.items || data.occupations);
    if (!Array.isArray(list)) throw new Error("職業の配列が見つかりません");
    var out = {}, n = 0;
    list.forEach(function (o) {
      if (!o || typeof o !== "object" || !o.id) return;
      var t = {};
      ["description", "special", "alliesExample", "note"].forEach(function (k) { var v = String(o[k] == null ? "" : o[k]).trim(); if (v) t[k] = v.slice(0, 4000); });
      if (Object.keys(t).length) { out[String(o.id)] = t; n++; }
    });
    if (!n) throw new Error("説明の入った職業がありません");
    return out;
  }

  /*
   * サプリ情報（v0.92）：特徴表（6版）・経験パッケージ（7版）・異才のエントリー（7版）。
   * ルールブック・サプリの本文は同梱しない。利用者が自分の言葉で要約して登録するか、JSON で読み込む。
   */
  var SUP_FORMAT = "trpg-web-tools:gm-session-monitor:supplements:v1";
  var SUP_KINDS = [
    { key: "trait", list: "traits", label: "特徴表", edition: "6版", roll: true,
      fields: [["code", "ダイス（1D6-1D10。例：3-5）"], ["name", "名前"], ["effect", "効果"], ["note", "備考"], ["tags", "タグ（、区切り）"], ["source", "出典"], ["memo", "メモ"]] },
    { key: "package", list: "packages", label: "経験パッケージ", edition: "7版",
      fields: [["name", "名前"], ["description", "説明"], ["effects", "効果・適用事項（1行に1つ）"], ["tags", "タグ（、区切り）"], ["source", "出典"], ["memo", "メモ"]] },
    { key: "talent", list: "talents", label: "異才のエントリー", edition: "7版", roll: true,
      fields: [["code", "ダイス（1D6-1D10。例：3-5）"], ["name", "名前"], ["effect", "効果"], ["tags", "タグ（、区切り）"], ["source", "出典"], ["memo", "メモ"]] },
    { key: "archetype", list: "archetypes", label: "アーキタイプ", edition: "パルプ",
      fields: [["name", "名前"], ["core", "主要能力値"], ["bonus", "ボーナス・ポイント"], ["skills", "ボーナス対象技能"], ["occupations", "職業の提案"], ["talents", "タレント"], ["traits", "特徴の提案"], ["special", "特殊条件"], ["effect", "説明"], ["tags", "タグ（、区切り）"], ["source", "出典"], ["memo", "メモ"]] },
    { key: "pulpTalent", list: "pulpTalents", label: "パルプ・タレント", edition: "パルプ",
      fields: [["category", "分類（肉体系・精神系・戦闘系・その他）"], ["roll", "1D10"], ["name", "名前"], ["effect", "効果"], ["tags", "タグ（、区切り）"], ["source", "出典"], ["memo", "メモ"]] }
  ];
  function supKindOf(key) { return SUP_KINDS.find(function (k) { return k.key === key || k.list === key; }) || SUP_KINDS[0]; }
  function emptySupplements() { var o = {}; SUP_KINDS.forEach(function (k) { o[k.list] = []; }); return o; }

  // 出目「1-01」「３－５」「1D6=3、1D10=5」「35」「110」を "3-5" / "1-10" にそろえる（1D6 と 1D10。読めなければ ""）
  function supCode(v) {
    var s = String(v == null ? "" : v);
    if (s.normalize) s = s.normalize("NFKC");
    s = s.replace(/1D6\s*=|1D10\s*=/gi, " ");
    var g = s.replace(/\D+/g, " ").trim().split(" ").filter(Boolean);
    var a, b;
    if (g.length === 2) { a = Number(g[0]); b = Number(g[1]); }
    else if (g.length === 1 && g[0].length === 2) { a = Number(g[0][0]); b = Number(g[0][1]); }
    else if (g.length === 1 && g[0].length === 3 && /10$/.test(g[0])) { a = Number(g[0][0]); b = 10; }
    else return "";
    return a >= 1 && a <= 6 && b >= 1 && b <= 10 ? a + "-" + b : "";
  }
  function supCodeOrder(c) { var m = /^(\d+)-(\d+)$/.exec(c || ""); return m ? Number(m[1]) * 100 + Number(m[2]) : 9999; }

  // 他のツールの書き出し形式（dice / dice1+dice10 / notes 配列 / tags 配列 / page）をこのツールの項目にそろえる
  function supAliases(o) {
    var r = Object.assign({}, o);
    if (r.code == null && r.dice1 != null && r.dice10 != null) r.code = r.dice1 + "-" + r.dice10;
    if (r.code == null && r.dice != null) r.code = r.dice;
    if (r.effects == null && r.notes != null) r.effects = r.notes;
    if (Array.isArray(r.effects)) r.effects = r.effects.join("\n");
    if (Array.isArray(r.tags)) r.tags = r.tags.join("、");
    if (r.page) r.source = (r.source ? r.source : "") + "（" + r.page + "）";
    // パルプのアーキタイプ（英語名の項目もそのまま読む）
    if (r.core == null) r.core = r.coreCharacteristic != null ? r.coreCharacteristic : r.coreCharacteristics;
    if (r.bonus == null) r.bonus = r.bonusSkillPoints != null ? r.bonusSkillPoints : r.bonusPoints;
    if (r.skills == null && r.suggestedSkills != null) r.skills = r.suggestedSkills;
    if (r.occupations == null && r.suggestedOccupations != null) r.occupations = r.suggestedOccupations;
    if (r.talents == null && r.talentCount != null) r.talents = r.talentCount;
    Object.keys(r).forEach(function (key) { if (Array.isArray(r[key])) r[key] = r[key].join("、"); });
    return r;
  }

  // 種類の書いていない配列が、特徴表・経験パッケージ・異才のエントリーのどれかを推測する
  function guessSupKind(arr) {
    var n = { trait: 0, package: 0, talent: 0, archetype: 0, pulpTalent: 0 };
    (arr || []).slice(0, 20).forEach(function (o) {
      if (!o || typeof o !== "object") return;
      if (o.core != null || o.coreCharacteristic != null || o.coreCharacteristics != null || o.bonusSkillPoints != null || o.suggestedOccupations != null || /アーキタイプ|archetype/i.test(String(o.kind || o.type || ""))) n.archetype++;
      else if (/^(身体|肉体|精神|戦闘|その他|physical|mental|combat|misc)/i.test(String(o.category || "")) || /パルプ|pulp/i.test(String(o.kind || o.type || o.source || ""))) n.pulpTalent++;
      else if (o.dice1 != null || o.dice10 != null || /異才/.test(String(o.source || ""))) n.talent++;
      else if (o.dice != null || o.code != null || o.effect != null) n.trait++;
      else if (o.description != null || o.notes != null || o.effects != null) n.package++;
    });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0];
  }

  function normalizeSupEntry(kind, o) {
    if (!o || typeof o !== "object") return null;
    o = supAliases(o);
    var k = supKindOf(kind);
    var out = { id: String(o.id || "") || uid("sup") };
    k.fields.forEach(function (f) { var v = String(o[f[0]] == null ? "" : o[f[0]]).trim(); if (v) out[f[0]] = v.slice(0, 4000); });
    if (k.roll && out.code) out.code = supCode(out.code) || out.code;
    if (!out.name) return null;
    if (o.updatedAt) out.updatedAt = String(o.updatedAt);
    return out;
  }

  var PULP_TALENT_ORDER = ["肉体", "身体", "精神", "戦闘", "その他"];
  function supSort(kind, items) {
    var k = supKindOf(kind);
    return (items || []).slice().sort(function (a, b) {
      if (k.roll) { var c = supCodeOrder(a.code) - supCodeOrder(b.code); if (c) return c; }
      if (k.key === "pulpTalent") {
        var ca = PULP_TALENT_ORDER.indexOf(String(a.category || "").replace(/系$/, "")), cb = PULP_TALENT_ORDER.indexOf(String(b.category || "").replace(/系$/, ""));
        if (ca !== cb) return (ca < 0 ? 99 : ca) - (cb < 0 ? 99 : cb);
        var ra = parseInt(a.roll, 10) || 99, rb = parseInt(b.roll, 10) || 99;
        if (ra !== rb) return ra - rb;
      }
      return String(a.name).localeCompare(String(b.name), "ja");
    });
  }

  function searchSupplements(kind, items, query) {
    var k = supKindOf(kind);
    var toks = searchTokens(query);
    return supSort(kind, (items || []).filter(function (it) {
      if (!toks.length) return true;
      var hay = normalizeSearch(k.fields.map(function (f) { return it[f[0]] || ""; }).join(" "));
      return toks.every(function (t) { return hay.indexOf(t) >= 0; });
    }));
  }

  // コピー用テキスト（キャラ作成・卓での貼り付け用）
  function supText(kind, it) {
    var k = supKindOf(kind);
    var head = "【" + k.label + "】" + (k.roll && it.code ? it.code + " " : "") + it.name;
    var lines = [head];
    k.fields.forEach(function (f) {
      if (f[0] === "name" || f[0] === "code" || f[0] === "memo" || f[0] === "tags" || !it[f[0]]) return;
      if (f[0] === "effects") { lines.push("効果・適用事項："); String(it.effects).split(/\r?\n/).filter(Boolean).forEach(function (l) { lines.push("・" + l.replace(/^[-・]\s*/, "")); }); return; }
      lines.push(f[1].replace(/（.*）$/, "") + "：" + it[f[0]]);
    });
    return lines.join("\n");
  }

  function supExport(sup, nowIsoStr) {
    var o = { format: SUP_FORMAT, exportedAt: nowIsoStr || null };
    SUP_KINDS.forEach(function (k) { o[k.list] = sup[k.list] || []; });
    return JSON.stringify(o, null, 2);
  }

  function parseSupImport(text) {
    var data = JSON.parse(text);
    if (!data || typeof data !== "object") throw new Error("JSON の形が違います");
    if (Array.isArray(data)) { var w = {}; w[supKindOf(guessSupKind(data)).list] = data; data = w; }
    else if (!data.traits && Array.isArray(data.features)) data = Object.assign({}, data, { traits: data.features });
    if (!data.pulpTalents && Array.isArray(data.pulp_talents)) data = Object.assign({}, data, { pulpTalents: data.pulp_talents });
    if (data.format && data.format !== SUP_FORMAT) throw new Error("サプリ情報の書き出しファイルではありません（" + data.format + "）");
    var out = emptySupplements(), skipped = 0, any = false;
    SUP_KINDS.forEach(function (k) {
      if (!Array.isArray(data[k.list])) return;
      any = true;
      data[k.list].forEach(function (o) { var n = normalizeSupEntry(k.key, o); if (n) out[k.list].push(n); else skipped++; });
    });
    if (!any) throw new Error("traits / packages / talents / archetypes / pulpTalents が見つかりません");
    out.skipped = skipped;
    return out;
  }

  // 入力欄の書き方を示す架空の例（実在のルールブックの内容ではない）
  var SUP_SAMPLE = {
    traits: [{ id: "sample-trait", code: "1-1", name: "夜更かし上手（サンプル）", effect: "徹夜しても翌日の判定にペナルティがない。", tags: "サンプル", source: "このツールの入力例（架空） p.1", memo: "書き方の例です。消してかまいません。" }],
    packages: [{ id: "sample-package", name: "元・探偵助手（サンプル）", description: "探偵事務所で助手をしていた。", effects: "年齢：20歳以上\n正気度：1D6 減少\n追加技能ポイント：目星・追跡・心理学に 40", tags: "サンプル", source: "このツールの入力例（架空） p.1" }],
    talents: [{ id: "sample-talent", code: "1-1", name: "地図読み（サンプル）", effect: "迷ったときに一度だけ正しい道を選べる。", tags: "サンプル", source: "このツールの入力例（架空） p.1" }],
    archetypes: [{ id: "sample-archetype", name: "夜の配達人（サンプル）", core: "DEX", bonus: "100", skills: "運転、隠密、ナビゲート", talents: "2つ", occupations: "運転手、郵便局員", effect: "夜道ではぐれた仲間を一度だけ見つけ出せる。", tags: "サンプル", source: "このツールの入力例（架空） p.1" }],
    pulpTalents: [{ id: "sample-pulp-talent", category: "その他", name: "早起き（サンプル）", effect: "朝いちばんの判定にボーナス・ダイス1個。", tags: "サンプル", source: "このツールの入力例（架空） p.1" }]
  };

  /* ---------- 卓後ログの解析（名前の対応・出目の集計） ---------- */

  // ログ上の名前と探索者名を比べるキー：空白を除き、末尾の（…）を外す
  function logNameKey(name) {
    var s = String(name || "");
    if (s.normalize) s = s.normalize("NFKC");
    s = s.replace(/[\s　]+/g, "");
    var base = s.replace(/[(（][^()（）]*[)）]$/, "");
    return base || s;
  }

  // logNames: ログに出た名前。pcs: [{ id, name }]。完全一致 → 片方が片方を含む（2文字以上・1人だけ）の順で対応づける
  function matchLogNames(logNames, pcs) {
    var out = {};
    var keys = (pcs || []).map(function (p) { return { id: p.id, key: logNameKey(p.name) }; }).filter(function (p) { return p.key; });
    (logNames || []).forEach(function (n) {
      var k = logNameKey(n);
      if (!k) return;
      var exact = keys.filter(function (p) { return p.key === k; });
      if (exact.length === 1) { out[n] = exact[0].id; return; }
      if (exact.length > 1) return;
      var part = keys.filter(function (p) {
        var a = p.key, b = k;
        return Math.min(a.length, b.length) >= 2 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0);
      });
      if (part.length === 1) out[n] = part[0].id;
    });
    return out;
  }

  // ダイス解析の分類（Critical/Success/Fail/Fumble/Normal）をキャラごとに数える。クリティカルは成功、ファンブルは失敗にも数える（ダイス解析と同じ）
  function diceStats(rolls, labels) {
    var out = {}, order = [];
    (rolls || []).forEach(function (r, i) {
      var name = r.character || "不明";
      if (!out[name]) { out[name] = { character: name, count: 0, sum: 0, critical: 0, fumble: 0, success: 0, fail: 0, normal: 0 }; order.push(name); }
      var o = out[name];
      var v = Number(r.value);
      o.count++;
      if (isFinite(v)) o.sum += v;
      var l = labels ? labels[i] : r.outcome;
      if (l === "Critical") { o.critical++; o.success++; }
      else if (l === "Fumble") { o.fumble++; o.fail++; }
      else if (l === "Success") o.success++;
      else if (l === "Fail") o.fail++;
      else o.normal++;
    });
    return order.map(function (n) {
      var o = out[n];
      var judged = o.success + o.fail;
      o.avg = o.count ? round(o.sum / o.count, 1) : null;
      o.successRate = judged ? round(o.success / judged * 100, 1) : null;
      return o;
    });
  }

  /* ---------- テーマカラー検索 ---------- */

  function parseHex(h) {
    var s = String(h || "").trim().replace(/^#/, "").toLowerCase();
    if (/^[0-9a-f]{3}$/.test(s)) s = s.replace(/./g, function (c) { return c + c; });
    if (!/^[0-9a-f]{6}$/.test(s)) return null;
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16), hex: "#" + s };
  }

  function rgbToHsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: h, s: s, l: l };
  }

  function rgbToLab(c) {
    function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    var r = lin(c.r), g = lin(c.g), b = lin(c.b);
    var x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    var y = (r * 0.2126 + g * 0.7152 + b * 0.0722);
    var z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
    var fx = f(x), fy = f(y), fz = f(z);
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }

  // 色の差（CIE76）。目で見た近さの目安
  function deltaE(a, b) {
    return Math.sqrt(Math.pow(a.L - b.L, 2) + Math.pow(a.a - b.a, 2) + Math.pow(a.b - b.b, 2));
  }

  // 相対輝度とコントラスト比（WCAG）
  function luminance(c) {
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }
  function contrastRatio(a, b) {
    var x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  var COLOR_FAMILIES = [
    { key: "red", label: "赤" }, { key: "orange", label: "橙" }, { key: "brown", label: "茶" }, { key: "yellow", label: "黄" },
    { key: "yellowgreen", label: "黄緑" }, { key: "green", label: "緑" }, { key: "cyan", label: "青緑" }, { key: "blue", label: "青" },
    { key: "purple", label: "紫" }, { key: "pink", label: "桃" }, { key: "white", label: "白" }, { key: "gray", label: "灰" }, { key: "black", label: "黒" }
  ];

  // おおまかな色の系統（検索の絞り込み用の独自分類）
  function colorFamily(c) {
    var hsl = rgbToHsl(c);
    var h = hsl.h, s = hsl.s, l = hsl.l;
    if (l <= 0.12) return "black";
    if (s < 0.12 || (l > 0.9 && s < 0.3)) return l >= 0.85 ? "white" : (l <= 0.2 ? "black" : "gray");
    if ((h < 45 || h >= 345) && l < 0.42 && s < 0.75) return "brown";
    if (h >= 15 && h < 45 && (l < 0.4 || (l < 0.5 && s < 0.6))) return "brown";
    if (h >= 290 || h < 15) {
      if (h >= 290 && h < 320 && l < 0.6) return "purple";
      if (l >= 0.65 || (h >= 320 && h < 345)) return "pink";
      return "red";
    }
    if (h < 40) return "orange";
    if (h < 65) return "yellow";
    if (h < 95) return "yellowgreen";
    if (h < 160) return "green";
    if (h < 195) return "cyan";
    if (h < 255) return "blue";
    return "purple";
  }

  function kanaFold(s) {
    s = String(s || "");
    if (s.normalize) s = s.normalize("NFKC");
    return s.toLowerCase().replace(/[ァ-ヶ]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x60); })
      .replace(/[\s　\-‐・'’()（）]/g, "");
  }

  /*
   * rows: [{ name, sub, hex, lang:'ja'|'en', src }]
   * opts: { query, lang:'all'|'ja'|'en', family }
   * 色コード（#abc / #aabbcc / abcdef）を入れると、近い色順に並べる（dist つき）
   */
  function searchColors(rows, opts) {
    opts = opts || {};
    var q = String(opts.query || "").trim();
    var target = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(q) ? parseHex(q) : null;
    var tokens = target ? [] : q.split(/[\s　,，、]+/).map(kanaFold).filter(Boolean);
    var tLab = target ? rgbToLab(target) : null;
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (opts.lang && opts.lang !== "all" && r.lang !== opts.lang) continue;
      var c = r._rgb || (r._rgb = parseHex(r.hex));
      if (!c) continue;
      if (opts.family && (r._fam || (r._fam = colorFamily(c))) !== opts.family) continue;
      var score = 0;
      if (tokens.length) {
        var key = r._key || (r._key = kanaFold(r.name));
        var hay = r._hay || (r._hay = key + "|" + kanaFold(r.sub));
        var ok = true;
        for (var k = 0; k < tokens.length; k++) if (hay.indexOf(tokens[k]) < 0) { ok = false; break; }
        if (!ok) continue;
        var t0 = tokens[0];
        score = key === t0 ? 0 : key.indexOf(t0) === 0 ? 1 : key.indexOf(t0) >= 0 ? 2 : 3;
      }
      var item = { row: r, score: score, i: i };
      if (tLab) item.dist = deltaE(tLab, r._lab || (r._lab = rgbToLab(c)));
      out.push(item);
    }
    if (tLab) out.sort(function (a, b) { return a.dist - b.dist || a.i - b.i; });
    else if (tokens.length) out.sort(function (a, b) { return a.score - b.score || (a.row.lang === b.row.lang ? 0 : a.row.lang === "ja" ? -1 : 1) || a.row.name.length - b.row.name.length || a.i - b.i; });
    return out;
  }

  /* ---------- 配色ジェネレーター ---------- */

  // OKLCH（知覚的に均等な色空間）→ sRGB。範囲外は彩度を下げて収める
  function oklchToRgb(L, C, h) {
    function conv(c) {
      var a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
      var l_ = L + 0.3963377774 * a + 0.2158037573 * b;
      var m_ = L - 0.1055613458 * a - 0.0638541728 * b;
      var s_ = L - 0.0894841775 * a - 1.2914855480 * b;
      var l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
      return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    }
    function inGamut(v) { return v.every(function (x) { return x >= -0.0005 && x <= 1.0005; }); }
    var lin = conv(C);
    if (!inGamut(lin)) {
      var lo = 0, hi = C;
      for (var i = 0; i < 20; i++) { var mid = (lo + hi) / 2; if (inGamut(conv(mid))) lo = mid; else hi = mid; }
      lin = conv(lo);
    }
    var out = lin.map(function (x) {
      x = Math.min(1, Math.max(0, x));
      return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
    });
    var hex = "#" + out.map(function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("");
    return { r: out[0], g: out[1], b: out[2], hex: hex };
  }

  function rgbToOklch(c) {
    function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    var r = lin(c.r), g = lin(c.g), b = lin(c.b);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    var L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    var A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    var B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    var h = Math.atan2(B, A) * 180 / Math.PI;
    return { L: L, C: Math.sqrt(A * A + B * B), h: h < 0 ? h + 360 : h };
  }

  /*
   * テーマ：hue は基準色相の範囲、harmony は色相の組み方の候補、L/C は明るさ・鮮やかさの範囲。
   * roles を書いたテーマは、色ごとの役割（明るさ・鮮やかさ・色相のずらし）を順に使う。
   */
  var HARMONIES = {
    analogous: { label: "類似色", offsets: [0, 25, -25, 50, -50, 12, -12] },
    mono: { label: "同系色", offsets: [0, 6, -6, 10, -10, 3, -3] },
    complementary: { label: "補色", offsets: [0, 180, 15, 195, -15, 165, 0] },
    split: { label: "分裂補色", offsets: [0, 150, 210, 20, 170, 190, -20] },
    triad: { label: "トライアド", offsets: [0, 120, 240, 15, 135, 255, -15] },
    tetrad: { label: "テトラード", offsets: [0, 90, 180, 270, 20, 110, 200] }
  };

  var PALETTE_THEMES = [
    { key: "deepsea", group: "horror", label: "深海の囁き", note: "インスマスの海。暗い青緑に、ぬめる緑の差し色", hue: [175, 230], harmony: ["analogous", "mono"], L: [0.18, 0.72], C: [0.03, 0.11], accent: { dh: -70, C: 0.13, L: 0.68 } },
    { key: "library", group: "place", label: "古書と蝋燭", note: "羊皮紙・革表紙・インクと蝋燭の灯", hue: [40, 75], hueClamp: [25, 100], harmony: ["analogous"], L: [0.24, 0.93], C: [0.025, 0.1], accent: { dh: -35, C: 0.12, L: 0.5 } },
    { key: "fog", group: "place", label: "霧の港町", note: "ガス灯と霧、濡れた石畳の灰青", hue: [200, 250], harmony: ["mono", "analogous"], L: [0.3, 0.92], C: [0.008, 0.045], accent: { dh: -150, C: 0.1, L: 0.72 } },
    { key: "bloodmoon", group: "horror", label: "血と月夜", note: "深い赤と夜の藍、月明かりの白", roles: [{ L: 0.3, C: 0.12, h: 22 }, { L: 0.5, C: 0.19, h: 25 }, { L: 0.22, C: 0.06, h: 265 }, { L: 0.91, C: 0.03, h: 90 }, { L: 0.13, C: 0.02, h: 280 }, { L: 0.66, C: 0.1, h: 35 }, { L: 0.42, C: 0.08, h: 258 }], jitter: { L: 0.04, C: 0.02, h: 8 } },
    { key: "cosmic", group: "horror", label: "宇宙的恐怖", note: "星の彼方の紫、名状しがたい蛍光", roles: [{ L: 0.16, C: 0.05, h: 295 }, { L: 0.4, C: 0.17, h: 300 }, { L: 0.7, C: 0.15, h: 312 }, { L: 0.84, C: 0.15, h: 165 }, { L: 0.55, C: 0.14, h: 272 }, { L: 0.92, C: 0.04, h: 300 }, { L: 0.3, C: 0.09, h: 250 }], jitter: { L: 0.05, C: 0.025, h: 14 } },
    { key: "artdeco", group: "era", label: "1920年代アールデコ", note: "黒・金・クリームに、エメラルドとバーガンディ", roles: [{ L: 0.17, C: 0.01, dh: 0 }, { L: 0.74, C: 0.12, h: 85 }, { L: 0.94, C: 0.03, h: 90 }, { L: 0.45, C: 0.1, h: 165 }, { L: 0.38, C: 0.12, h: 15 }, { L: 0.6, C: 0.06, h: 60 }, { L: 0.28, C: 0.05, h: 240 }], jitter: { L: 0.04, C: 0.02, h: 10 } },
    { key: "wamodern", group: "wa", label: "和モダン", note: "藍・朱・抹茶・生成りのくすんだ伝統色", roles: [{ L: 0.33, C: 0.08, h: 255 }, { L: 0.62, C: 0.16, h: 35 }, { L: 0.68, C: 0.1, h: 120 }, { L: 0.94, C: 0.02, h: 85 }, { L: 0.25, C: 0.02, h: 50 }, { L: 0.78, C: 0.08, h: 350 }, { L: 0.55, C: 0.07, h: 200 }], jitter: { L: 0.05, C: 0.025, h: 14 } },
    { key: "sakura", soft: true, group: "nature", label: "桜と若葉", note: "春の淡い桃色と新緑", hue: [340, 360], harmony: ["complementary", "split"], L: [0.7, 0.95], C: [0.03, 0.11] },
    { key: "autumn", group: "nature", label: "紅葉", note: "朱・山吹・焦茶の秋色", hue: [25, 60], hueClamp: [18, 95], harmony: ["analogous"], L: [0.32, 0.82], C: [0.07, 0.16] },
    { key: "nordic", group: "style", label: "北欧ミニマル", note: "白木と石の無彩色に、くすんだ差し色ひとつ", hue: [30, 90], harmony: ["mono"], L: [0.3, 0.96], C: [0.004, 0.03], accent: { dh: 160, C: 0.07, L: 0.6 } },
    { key: "pastel", soft: true, group: "style", label: "パステル", note: "やわらかく明るい色の組み合わせ", hue: [0, 360], harmony: ["triad", "tetrad", "analogous"], L: [0.83, 0.95], C: [0.04, 0.09] },
    { key: "neon", group: "style", label: "ネオン・サイバー", note: "暗闇に光る蛍光色", hue: [0, 360], harmony: ["triad", "split", "complementary"], L: [0.62, 0.86], C: [0.16, 0.26], base: { L: 0.16, C: 0.04 } },
    { key: "forest", group: "nature", label: "森とハーブ", note: "苔・葉・樹皮の緑と茶", hue: [115, 160], hueClamp: [95, 180], harmony: ["analogous"], L: [0.25, 0.85], C: [0.04, 0.12], accent: { dh: -85, C: 0.08, L: 0.45 } },
    { key: "desert", group: "place", label: "砂漠の遺跡", note: "砂・テラコッタ・黄土に、乾いた空色", hue: [40, 70], hueClamp: [30, 95], harmony: ["analogous"], L: [0.42, 0.9], C: [0.05, 0.12], accent: { dh: 170, C: 0.08, L: 0.72 } },
    { key: "pop", group: "style", label: "ビビッド・ポップ", note: "鮮やかで元気な補色の組み合わせ", hue: [0, 360], harmony: ["complementary", "triad", "tetrad"], L: [0.55, 0.85], C: [0.14, 0.22] },
    { key: "mono", group: "style", label: "モノトーン", note: "ひとつの色相の濃淡", hue: [0, 360], harmony: ["mono"], L: [0.18, 0.95], C: [0.02, 0.12] }
  ];

  // テーマの分類（セレクトの見出し。「○○からおまかせ」もこの単位）
  var PALETTE_GROUPS = [
    { key: "horror", label: "クトゥルフ・ホラー" },
    { key: "place", label: "場所・風景" },
    { key: "era", label: "時代・様式" },
    { key: "nature", label: "季節・自然" },
    { key: "wa", label: "和の色" },
    { key: "material", label: "素材・食べ物・宝石" },
    { key: "style", label: "スタイル" }
  ];

  /*
   * 役割で決める追加テーマ。roles は「明るさL 鮮やかさC 色相h」を ; で区切って並べる（OKLCH）。
   * jitter.h を大きくしたテーマ（デュオトーンなど）は、色相ごと毎回ずらして別の色の組にする。
   */
  var J_STD = { L: 0.04, C: 0.02, h: 10 };
  // 淡い色だけで組むテーマ（ベース色・明暗差のルールをかけない）
  var SOFT_THEMES = ["candy", "rococo", "wedding", "belleepoque"];
  [
    // クトゥルフ・ホラー
    ["rlyeh", "horror", "ルルイエ浮上", "沈んだ都の緑青と、海底の闇", ".18 .04 200; .38 .08 180; .58 .11 160; .78 .09 140; .9 .03 120; .3 .06 230"],
    ["shoggoth", "horror", "ショゴスの粘体", "玉虫色に光る黒い原形質", ".15 .02 280; .35 .09 150; .55 .14 320; .75 .12 190; .88 .08 100; .25 .05 230", { L: 0.05, C: 0.03, h: 25 }],
    ["yellowking", "horror", "黄衣の王", "色褪せた黄の衣と、カルコサの黒い星", ".82 .14 95; .62 .12 85; .2 .03 280; .45 .05 70; .93 .04 95; .35 .07 300"],
    ["dreamlands", "horror", "ドリームランド", "夢の国の薄紫の空と、月の木の金", ".75 .09 300; .55 .12 285; .85 .1 85; .4 .08 260; .93 .04 320; .62 .09 190"],
    ["nyarla", "horror", "這い寄る混沌", "黒い男の影と、ファラオの金、灼けた赤", ".14 .02 60; .38 .04 50; .74 .13 85; .55 .1 300; .9 .05 85; .3 .1 25"],
    ["tindalos", "horror", "ティンダロスの猟犬", "鋭角の時間、青黒い膿と冷たい光", ".15 .03 240; .32 .07 220; .55 .1 200; .82 .12 170; .45 .06 130; .92 .03 200"],
    ["outerColour", "horror", "宇宙からの色", "灰色に枯れる農場と、名状しがたい色", ".55 .01 100; .4 .02 120; .75 .02 90; .8 .17 330; .65 .18 150; .28 .02 80", { L: 0.04, C: 0.02, h: 30 }],
    ["migo", "horror", "ミ＝ゴの研究所", "冷たい金属と、脳髄缶の青白い光", ".25 .02 250; .5 .03 240; .78 .09 200; .9 .07 180; .62 .12 150; .38 .08 280"],
    ["ritual", "horror", "邪教の儀式", "松明の炎、祭壇の黒、生贄の赤", ".18 .02 30; .45 .17 28; .7 .16 60; .85 .13 85; .32 .07 300; .58 .06 45"],
    ["cult", "horror", "白い教団", "清潔すぎる白と信者の灰、金の紋章", ".96 .01 90; .85 .02 80; .7 .02 250; .5 .01 250; .78 .12 85; .3 .02 260"],
    ["asylum", "horror", "精神病院", "剥がれた白壁、薬品の緑、錆の茶", ".9 .01 100; .72 .05 150; .5 .07 160; .45 .08 50; .28 .02 90; .62 .02 230"],
    ["madness", "horror", "正気度の喪失", "ぐにゃりと歪む極彩色", ".65 .2 0; .8 .17 120; .55 .18 270; .88 .14 90; .4 .14 330; .7 .13 200", { L: 0.05, C: 0.02, h: 60 }],
    ["haunted", "horror", "幽霊屋敷", "埃の灰色、くすんだ壁紙、蝋燭の黄", ".22 .02 300; .45 .04 340; .65 .03 30; .85 .1 90; .92 .02 100; .35 .05 200"],
    ["crimescene", "horror", "殺人現場", "黒ずんだ血痕、警察灯の青、規制線の黄", ".2 .01 0; .38 .13 20; .55 .14 255; .85 .16 95; .9 .01 0; .6 .03 60"],
    ["swamp", "horror", "腐った沼", "淀んだ水、腐葉土、毒々しい黄緑", ".2 .03 120; .4 .06 110; .6 .12 125; .78 .15 115; .5 .05 70; .3 .04 160"],
    ["catacomb", "horror", "地下墓地", "骨の白、湿った石、ひと筋の苔", ".9 .03 90; .72 .03 80; .5 .02 70; .3 .02 60; .55 .06 130; .17 .01 40"],
    ["grimoire", "horror", "禁断の書", "人皮の装丁と褪せたインク、血の朱", ".7 .06 55; .45 .07 45; .25 .04 40; .88 .04 85; .5 .15 28; .35 .03 260"],
    ["ghoul", "horror", "グールの墓所", "墓場の夜、土気色の肌、白い骨", ".3 .03 140; .55 .05 120; .72 .05 100; .2 .02 100; .9 .03 90; .45 .06 60"],
    ["abyss", "horror", "深淵", "光の届かない底と、ひとすじの燐光", ".1 .02 260; .18 .04 250; .28 .06 240; .4 .07 230; .82 .13 190; .6 .1 200"],
    // 場所・風景
    ["arkham", "place", "アーカムの街", "煉瓦・灰色の石・古びた緑の看板", ".45 .1 35; .6 .02 250; .35 .06 155; .8 .03 80; .25 .02 260; .65 .08 60"],
    ["miskatonic", "place", "ミスカトニック大学", "えんじの校旗、蔦、古い石壁", ".35 .13 15; .5 .1 135; .75 .03 85; .25 .03 40; .9 .03 90; .6 .06 60"],
    ["newyork", "place", "1920年代ニューヨーク", "摩天楼の灰、タクシーの黄、夜の灯", ".3 .02 260; .55 .02 250; .85 .17 95; .75 .12 70; .15 .02 270; .92 .02 90"],
    ["london", "place", "ロンドンの街角", "赤いバス、灰色の空、公園の緑", ".5 .19 27; .35 .03 250; .7 .02 240; .25 .07 155; .88 .04 90; .6 .08 70"],
    ["paris", "place", "雨のパリ", "濡れた屋根の灰青、カフェの臙脂、街灯", ".55 .04 245; .35 .05 250; .4 .11 15; .82 .1 85; .9 .02 80; .7 .04 300"],
    ["venice", "place", "ヴェネツィアの夕暮れ", "運河の緑青、古い桃色の壁、夕陽", ".55 .07 190; .75 .08 30; .7 .13 55; .9 .04 80; .35 .06 220; .6 .1 10"],
    ["tokyonight", "place", "東京の夜", "ネオンの紫と青、雨のアスファルト", ".18 .03 270; .55 .2 320; .65 .15 240; .82 .13 200; .35 .05 280; .9 .06 330"],
    ["kyoto", "place", "京都の寺", "朱の鳥居、苔、黒漆、白壁", ".58 .18 33; .5 .09 135; .18 .02 40; .93 .02 90; .72 .08 85; .4 .04 60"],
    ["antarctic", "place", "南極の山脈", "氷河の青白と、狂気の山脈の黒い岩", ".95 .02 220; .82 .05 225; .65 .07 235; .4 .04 250; .2 .02 260; .75 .1 195"],
    ["tropical", "place", "南洋の島", "ターコイズの海、ヤシ、ハイビスカス", ".75 .13 195; .55 .14 150; .65 .2 15; .9 .1 95; .45 .11 230; .95 .03 90"],
    ["jungle", "place", "密林の遺跡", "深い緑、苔むした石、隠れた金", ".3 .09 150; .5 .13 140; .7 .1 125; .55 .04 100; .78 .13 85; .22 .05 160"],
    ["cabin", "place", "山小屋", "松の緑、丸太の茶、雪、夕焼け", ".35 .07 160; .45 .08 55; .94 .01 230; .65 .13 45; .25 .03 50; .7 .05 240"],
    ["seaside", "place", "夏の海辺", "空色・砂・白波・珊瑚", ".78 .1 225; .88 .06 85; .96 .01 220; .72 .13 30; .55 .12 240; .65 .09 195"],
    ["village", "place", "閉ざされた村", "藁葺き、くすんだ田、古い社の朱", ".7 .07 85; .55 .08 115; .5 .14 35; .3 .03 60; .85 .04 90; .42 .04 150"],
    ["hospital", "place", "夜の病院", "非常灯の緑、蛍光灯の白、ステンレス", ".95 .01 200; .7 .02 220; .55 .13 155; .3 .02 220; .85 .05 180; .45 .12 25"],
    ["station", "place", "廃駅", "タイルの白、錆、消えかけの蛍光灯", ".88 .02 180; .45 .09 45; .3 .02 200; .62 .04 150; .8 .12 100; .2 .01 90"],
    ["lighthouse", "place", "灯台と荒海", "灯台の赤と白、荒れた海の灰青", ".55 .17 27; .95 .01 90; .45 .05 230; .65 .04 220; .25 .04 240; .85 .1 90"],
    ["spacestation", "place", "宇宙ステーション", "宇宙の紺、パネルの白、警告の橙", ".15 .05 270; .92 .01 250; .7 .02 250; .68 .17 50; .5 .12 240; .4 .03 260"],
    // 時代・様式
    ["victorian", "era", "ヴィクトリアン", "臙脂・深緑・真鍮と黒", ".3 .1 15; .3 .07 160; .7 .11 80; .17 .01 0; .88 .03 80; .5 .07 340"],
    ["belleepoque", "era", "ベル・エポック", "淡い若草と藤、金の装飾", ".85 .07 130; .75 .07 300; .78 .1 85; .6 .07 160; .93 .03 90; .45 .06 330"],
    ["artnouveau", "era", "アール・ヌーヴォー", "植物の曲線、オリーブ・からし・くすみ桃", ".55 .08 120; .75 .11 95; .72 .06 30; .38 .05 150; .9 .04 90; .48 .06 50"],
    ["taisho", "era", "大正浪漫", "矢絣の紫、えんじ、レトロな若草", ".4 .12 315; .4 .13 10; .8 .1 125; .93 .03 85; .65 .1 350; .3 .05 260"],
    ["showa", "era", "昭和レトロ", "喫茶店の橙、クリーム、チョコ色、くすんだ水色", ".7 .15 55; .92 .05 95; .32 .05 50; .75 .07 210; .55 .14 30; .82 .1 90"],
    ["noir", "era", "フィルム・ノワール", "モノクロに、口紅の赤ひとつ", ".12 0 0; .32 0 0; .55 0 0; .78 0 0; .94 0 0; .5 .19 25"],
    ["sepia", "era", "セピア写真", "古い写真の茶と、褪せた白", ".25 .03 60; .42 .05 60; .6 .06 65; .78 .05 70; .92 .03 80; .5 .03 55"],
    ["diner50s", "era", "1950年代ダイナー", "ミントとチェリー、白黒のタイル", ".86 .08 170; .55 .2 20; .95 .01 0; .15 0 0; .85 .13 95; .72 .1 200"],
    ["psyche60s", "era", "1960年代サイケ", "うねる極彩色のポスター", ".65 .2 340; .75 .16 55; .85 .17 110; .55 .17 290; .7 .14 190; .4 .15 320"],
    ["retro70s", "era", "1970年代レトロ", "ブラウン・オレンジ・マスタード・アボカド", ".35 .07 50; .65 .15 50; .78 .14 85; .55 .1 120; .88 .05 85; .48 .12 35"],
    ["memphis80s", "era", "1980年代メンフィス", "ショッキングピンク・ターコイズ・黄の幾何学", ".65 .22 350; .78 .13 195; .9 .16 100; .15 0 0; .95 0 0; .55 .18 285"],
    ["y2k", "era", "Y2K", "メタリックな銀と、透けるキャンディ色", ".85 .02 250; .72 .12 300; .82 .12 200; .9 .08 340; .55 .02 250; .7 .15 150"],
    ["baroque", "era", "バロック", "深紅のベルベット、金、濃い影", ".28 .13 15; .15 .03 30; .72 .13 80; .45 .08 50; .9 .05 85; .35 .06 300"],
    ["rococo", "era", "ロココ", "淡い桃色・水色・金のクリーム", ".88 .05 0; .88 .05 220; .82 .1 85; .95 .02 90; .75 .07 150; .7 .08 340"],
    ["manuscript", "era", "中世の写本", "ラピスラズリの青、朱、金箔と羊皮紙", ".4 .15 265; .55 .18 30; .75 .13 85; .9 .04 85; .45 .09 145; .22 .03 50"],
    ["gothic", "era", "ゴシック", "黒・ワインレッド・くすんだ紫・銀", ".15 .02 320; .3 .12 10; .4 .08 310; .75 .01 260; .55 .05 330; .9 .01 0"],
    ["steampunk", "era", "スチームパンク", "真鍮・銅・革・煤", ".7 .12 80; .55 .12 50; .4 .07 55; .2 .01 60; .85 .06 85; .5 .05 190"],
    ["egypt", "era", "古代エジプト", "ラピス・金・赤土・ナイルの緑", ".4 .15 265; .76 .14 85; .55 .13 40; .55 .1 165; .92 .04 85; .2 .02 60"],
    ["greece", "era", "古代ギリシャ", "大理石の白、エーゲ海の青、オリーブ", ".95 .01 90; .5 .14 255; .7 .1 230; .55 .08 120; .4 .1 30; .8 .03 80"],
    ["bauhaus", "era", "バウハウス", "赤・青・黄の原色と黒", ".55 .2 28; .45 .17 260; .85 .17 95; .15 0 0; .94 .01 90; .65 0 0"],
    // 季節・自然
    ["freshgreen", "nature", "初夏の新緑", "若葉・青空・白い雲", ".8 .14 130; .6 .13 140; .75 .1 230; .95 .01 220; .45 .1 150; .88 .1 110"],
    ["sunflower", "nature", "真夏の向日葵", "向日葵の黄、濃い緑、青空", ".85 .17 95; .45 .12 145; .65 .14 240; .4 .08 60; .93 .05 100; .7 .17 60"],
    ["hydrangea", "nature", "梅雨の紫陽花", "紫陽花の青紫と、雨の灰緑", ".6 .12 280; .7 .1 250; .78 .08 330; .5 .05 160; .85 .02 220; .4 .07 270"],
    ["wintermorning", "nature", "冬の朝", "雪・氷・冬枯れの木", ".97 .01 230; .85 .03 230; .7 .04 240; .45 .02 60; .25 .02 260; .78 .06 200"],
    ["holynight", "nature", "聖夜", "ヒイラギの緑と赤、金、雪", ".4 .1 155; .5 .18 25; .78 .13 85; .95 .01 90; .25 .05 160; .35 .12 20"],
    ["halloween", "nature", "ハロウィン", "かぼちゃの橙、魔女の紫、夜の黒", ".7 .18 55; .35 .14 305; .15 .01 0; .85 .15 110; .5 .15 45; .55 .12 300"],
    ["sunset", "nature", "夕焼け", "茜・橙・紫の空と残光", ".65 .19 35; .75 .16 60; .5 .13 340; .38 .1 300; .87 .1 80; .25 .06 280"],
    ["daybreak", "nature", "夜明け", "藍から薄桃、金色の日の出", ".3 .08 270; .55 .07 280; .8 .07 0; .88 .1 70; .95 .04 90; .7 .07 230"],
    ["aurora", "nature", "オーロラ", "夜空にゆらめく緑と紫の光", ".15 .04 260; .82 .17 155; .6 .15 175; .55 .16 310; .35 .1 280; .9 .1 165"],
    ["openocean", "nature", "外洋", "深い紺から波頭の白まで", ".2 .07 255; .38 .12 250; .55 .12 235; .72 .1 215; .9 .04 200; .62 .1 190"],
    ["coralreef", "nature", "珊瑚礁", "珊瑚の桃、熱帯魚の黄、海の青", ".72 .14 30; .85 .14 95; .6 .15 230; .8 .1 190; .5 .17 20; .93 .04 80"],
    ["lavender", "nature", "ラベンダー畑", "紫の花畑、黄緑の葉、夕方の空", ".65 .13 300; .78 .08 295; .5 .14 290; .75 .11 125; .88 .05 70; .4 .06 290"],
    ["citrus", "nature", "柑橘", "レモン・オレンジ・ライムの葉", ".9 .17 105; .75 .17 60; .7 .16 130; .5 .13 145; .96 .04 100; .62 .19 45"],
    ["storm", "nature", "嵐の前", "鉛色の雲、稲光の黄白、暗い緑", ".35 .03 250; .5 .03 245; .2 .03 260; .92 .1 100; .4 .05 160; .65 .03 240"],
    ["mossgarden", "nature", "苔庭", "苔・石・木漏れ日", ".45 .09 130; .6 .1 125; .32 .06 140; .7 .02 80; .85 .1 105; .25 .02 60"],
    ["volcano", "nature", "火山", "溶岩の赤橙、黒い岩、硫黄の黄", ".15 .01 30; .5 .2 30; .7 .19 50; .88 .15 100; .32 .04 30; .4 .15 25"],
    ["starrysky", "nature", "星空", "濃紺の夜空と星の瞬き", ".15 .05 270; .25 .08 270; .38 .1 275; .92 .03 90; .82 .1 90; .6 .08 250"],
    // 和の色
    ["heian", "wa", "平安の襲", "紅梅・萌黄・蘇芳の重ね", ".7 .11 0; .78 .14 130; .45 .12 0; .9 .04 85; .55 .1 300; .35 .07 10"],
    ["edo", "wa", "江戸の粋", "藍・鼠・茶の「四十八茶百鼠」", ".3 .07 255; .55 .02 250; .45 .06 55; .7 .03 80; .2 .02 260; .85 .03 85"],
    ["furisode", "wa", "振袖", "朱・金・黒・白の晴れ着", ".58 .19 30; .77 .13 85; .15 .01 0; .95 .01 90; .65 .12 350; .45 .1 255"],
    ["aizome", "wa", "藍染", "濃淡の藍と、生成り", ".2 .06 265; .32 .09 260; .45 .1 255; .6 .08 250; .75 .05 245; .93 .02 85"],
    ["wagashi", "wa", "抹茶と和菓子", "抹茶・小豆・白餡・桜", ".65 .12 125; .45 .09 130; .35 .07 15; .94 .02 85; .82 .07 0; .75 .07 100"],
    ["zen", "wa", "禅寺", "墨・砂紋・苔・古木", ".18 .01 60; .9 .02 85; .55 .08 130; .45 .04 60; .72 .03 80; .32 .02 90"],
    ["jinja", "wa", "神社", "朱塗り・白木・榊の緑", ".58 .18 33; .88 .05 80; .45 .1 145; .3 .03 40; .95 .01 90; .7 .08 120"],
    ["ukiyoe", "wa", "浮世絵", "ベロ藍、紅、黄土、生成り", ".4 .12 255; .6 .16 20; .7 .11 75; .9 .04 85; .25 .05 240; .55 .07 180"],
    ["wabisabi", "wa", "侘び寂び", "土・灰・枯れ草の静けさ", ".5 .03 60; .65 .04 70; .35 .03 50; .8 .03 85; .58 .04 110; .25 .02 50"],
    // 素材・食べ物・宝石
    ["jewelbox", "material", "宝石箱", "ルビー・サファイア・エメラルド・金", ".45 .19 15; .4 .17 265; .5 .14 160; .78 .14 85; .55 .16 310; .15 .02 280"],
    ["blackgold", "material", "金と黒", "黒地に金の濃淡", ".14 .01 60; .55 .1 75; .72 .13 80; .85 .12 90; .3 .04 70; .93 .05 95"],
    ["silverware", "material", "銀器", "銀・鋼・白", ".4 .01 250; .6 .01 250; .78 .01 250; .9 .01 250; .25 .01 260; .7 .04 220"],
    ["verdigris", "material", "銅と緑青", "銅の赤茶と、緑青のさび", ".55 .12 45; .4 .09 40; .7 .1 55; .65 .08 180; .5 .07 175; .85 .05 70"],
    ["marble", "material", "大理石", "白と灰の大理石に、金の筋", ".95 .005 90; .85 .01 90; .7 .01 250; .5 .01 250; .75 .11 85; .3 .01 250"],
    ["leather", "material", "革と木", "サドルレザー・オーク・真鍮", ".45 .09 50; .3 .05 45; .6 .09 60; .75 .11 80; .88 .04 80; .2 .02 40"],
    ["coffee", "material", "珈琲", "エスプレッソ・ラテ・ミルク", ".2 .03 50; .35 .05 55; .55 .06 60; .72 .05 65; .9 .03 80; .45 .1 40"],
    ["wine", "material", "ワイン", "ボルドー・ロゼ・葡萄の葉・コルク", ".3 .12 5; .45 .14 0; .75 .09 10; .5 .09 130; .7 .07 70; .2 .05 350"],
    ["chocolate", "material", "チョコレート", "ビター・ミルク・苺・ピスタチオ", ".25 .04 40; .45 .07 50; .75 .1 10; .75 .1 130; .9 .04 80; .6 .06 55"],
    ["candy", "material", "キャンディ", "苺・ミント・レモンの砂糖菓子", ".8 .12 0; .87 .09 165; .92 .1 105; .78 .1 300; .85 .08 230; .95 .02 90"],
    ["teatime", "material", "紅茶の時間", "紅茶・ミルク・薔薇・磁器の青", ".5 .1 45; .85 .05 80; .7 .1 5; .55 .1 250; .95 .01 90; .35 .06 40"],
    ["fruitbasket", "material", "果物籠", "苺・オレンジ・バナナ・キウイ・葡萄", ".55 .2 25; .72 .17 55; .9 .15 100; .7 .15 135; .45 .13 310; .35 .1 140"],
    // スタイル
    ["earth", "style", "アースカラー", "土・砂・オリーブ・テラコッタ", ".4 .05 60; .6 .1 50; .55 .07 115; .8 .05 80; .3 .04 50; .7 .06 90"],
    ["muted", "style", "くすみカラー", "灰を混ぜた落ち着いた色", ".65 .05 20; .7 .05 160; .6 .05 260; .78 .05 80; .5 .04 320; .85 .02 90", { L: 0.04, C: 0.015, h: 40 }],
    ["business", "style", "ビジネス", "紺・灰・白に、信頼の青と差し色", ".3 .08 260; .55 .14 255; .7 .01 250; .95 .005 250; .45 .02 250; .75 .13 70"],
    ["minimal", "style", "ミニマル", "白と黒と、ひとつだけの色", ".97 .005 90; .15 .005 260; .55 .005 260; .8 .005 260; .62 .18 30; .35 .005 260", { L: 0.03, C: 0.01, h: 180 }],
    ["duotone", "style", "デュオトーン", "補色の2色相の濃淡だけで組む", ".25 .1 0; .45 .14 0; .7 .11 0; .35 .1 180; .6 .12 180; .88 .05 180", { L: 0.04, C: 0.02, h: 180 }],
    ["contrast", "style", "ハイコントラスト", "黒と白に、鮮やかな二色", ".1 0 0; .97 0 0; .6 .2 30; .7 .15 210; .4 .01 0; .8 .01 0", { L: 0.03, C: 0.02, h: 180 }],
    ["retrogame", "style", "レトロゲーム", "ブラウン管の8ビット原色", ".2 .05 280; .62 .2 25; .72 .17 145; .55 .17 260; .88 .16 100; .95 .01 90"],
    ["vaporwave", "style", "ヴェイパーウェイヴ", "桃色・水色・紫の夢", ".75 .15 340; .85 .1 200; .55 .17 300; .9 .08 90; .35 .12 290; .8 .12 160"],
    ["glitch", "style", "グリッチ", "黒い画面に走る緑・マゼンタ・シアン", ".15 .02 280; .85 .19 140; .62 .25 340; .7 .15 220; .9 .15 105; .4 .1 290"],
    ["crayon", "style", "子ども部屋", "クレヨンの明るい原色", ".65 .2 30; .85 .17 100; .65 .17 145; .6 .15 255; .72 .15 330; .78 .14 60"],
    ["wedding", "style", "ウェディング", "白・シャンパン・ブラッシュピンク・セージ", ".97 .01 90; .88 .05 80; .85 .05 10; .75 .05 140; .7 .08 85; .6 .03 260"]
  ].forEach(function (d) {
    PALETTE_THEMES.push({
      key: d[0], group: d[1], label: d[2], note: d[3],
      roles: d[4].split(";").map(function (r) { var v = r.trim().split(/\s+/).map(Number); return { L: v[0], C: v[1], h: v[2] }; }),
      jitter: d[5] || J_STD,
      soft: SOFT_THEMES.indexOf(d[0]) >= 0
    });
  });

  // 0〜1 の乱数を返す関数（テスト用に差し替え可）から、再現できる配色を作る
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /*
   * 配色の組み立てルール（配色ガイドでよく言われる原則を、どのテーマにも後からかける）
   * 1. 鮮やかな色は3〜4色の配色で1色、5色以上で2色まで（60-30-10：大半は落ち着いた色、強い色は少し）
   *    ※ 鮮やかな色が3色以上あるテーマ（ポップ・ネオン等）は「鮮やか系」として除外
   * 2. 暗いか明るい「ベース」を必ず1色入れる（背景・文字に使える無彩色寄りの色）
   * 3. いちばん暗い色といちばん明るい色の明るさの差を 0.5 以上にする（文字が読める差）
   * soft: true のテーマ（パステル・桜など）は 2・3 をかけない
   */
  function applyDesignRules(specs, theme, rnd) {
    if (theme.rules === false || specs.length < 3) return;
    var vivid = specs.filter(function (s) { return s.C >= 0.15; }).length >= 3;
    var idx = specs.map(function (s, i) { return i; });
    if (!vivid) {
      var byC = idx.slice().sort(function (a, b) { return specs[b].C - specs[a].C; });
      var keep = specs.length >= 5 ? 2 : 1;
      byC.slice(keep).forEach(function (i) { if (specs[i].C > 0.13) specs[i].C = 0.08 + rnd() * 0.04; });
    }
    if (theme.soft) return;
    var hasAnchor = specs.some(function (s) { return (s.L <= 0.3 || s.L >= 0.9) && (vivid || s.C <= 0.05); });
    if (!hasAnchor) {
      // いちばん地味な色をベースにする（アクセント＝いちばん鮮やかな色には触らない）
      var acc = idx.slice().sort(function (a, b) { return specs[b].C - specs[a].C; })[0];
      var cand = idx.filter(function (i) { return i !== acc; }).sort(function (a, b) { return specs[a].C - specs[b].C; })[0];
      var sp = specs[cand];
      sp.L = sp.L < 0.6 ? 0.17 + rnd() * 0.08 : 0.92 + rnd() * 0.04;
      if (!vivid) sp.C = Math.min(sp.C, 0.035);
    }
    var lo = idx.slice().sort(function (a, b) { return specs[a].L - specs[b].L; });
    var minI = lo[0], maxI = lo[lo.length - 1];
    var gap = specs[maxI].L - specs[minI].L;
    if (gap < 0.5) {
      var need = 0.5 - gap;
      var down = Math.min(need / 2 + Math.max(0, specs[maxI].L + need / 2 - 0.97), specs[minI].L - 0.12);
      specs[minI].L -= down;
      specs[maxI].L = Math.min(0.97, specs[maxI].L + (need - down));
    }
  }

  // 配色の各色の役割（ベース／メイン／サブ／アクセント）。並び順は変えず、表示用のラベルだけ返す
  function paletteRoles(colors) {
    var n = colors.length, out = colors.map(function () { return "サブ"; });
    if (!n) return out;
    var idx = colors.map(function (c, i) { return i; });
    var acc = idx.slice().sort(function (a, b) { return colors[b].C - colors[a].C; })[0];
    if (colors[acc].C >= 0.08) out[acc] = "アクセント"; else acc = -1;
    var base = idx.filter(function (i) { return i !== acc; }).sort(function (a, b) {
      function score(c) { return c.C * 4 + Math.min(Math.abs(c.L - 0.15), Math.abs(c.L - 0.95)); }
      return score(colors[a]) - score(colors[b]);
    })[0];
    out[base] = "ベース";
    var rest = idx.filter(function (i) { return i !== acc && i !== base; }).sort(function (a, b) { return colors[b].C - colors[a].C; });
    if (rest.length) out[rest[0]] = "メイン";
    return out;
  }

  /* ---------- 厳選配色（COLOURlovers 上位パレット、CC BY-NC-SA 3.0） ---------- */

  var CURATED_MOODS = [
    { key: "dark", label: "暗い・重い" },
    { key: "light", label: "明るい・淡い" },
    { key: "vivid", label: "鮮やか" },
    { key: "muted", label: "くすみ・落ち着き" },
    { key: "warm", label: "暖色" },
    { key: "cool", label: "寒色" }
  ];

  // 5色の統計からムードを付ける（複数つくこともある）
  function curatedMoods(hexes) {
    var cs = hexes.map(function (h) { return rgbToOklch(parseHex(h)); });
    var meanL = cs.reduce(function (a, c) { return a + c.L; }, 0) / cs.length;
    var maxC = Math.max.apply(null, cs.map(function (c) { return c.C; }));
    var strong = cs.filter(function (c) { return c.C > 0.15; }).length;
    var sumC = 0, warm = 0, cool = 0;
    cs.forEach(function (c) {
      if (c.C < 0.03) return;
      sumC += c.C;
      if (c.h < 100 || c.h >= 345) warm += c.C; else if (c.h >= 140 && c.h < 310) cool += c.C;
    });
    var tags = [];
    if (meanL < 0.5) tags.push("dark");
    if (meanL > 0.76) tags.push("light");
    if (strong >= 2) tags.push("vivid");
    if (maxC < 0.1) tags.push("muted");
    if (sumC > 0.12 && warm / sumC > 0.7) tags.push("warm");
    if (sumC > 0.1 && cool / sumC > 0.6) tags.push("cool");
    return tags;
  }

  /*
   * opts: { palettes: [[hex×5]...], mood: ""|"dark"..., count, locked, seed }
   * 元の5色はそのまま使う。3〜4色なら似ている色から外し、6〜7色なら明るさの差がいちばん大きい2色の中間色を足す。
   */
  function generateCuratedPalette(opts) {
    var seed = opts.seed != null ? opts.seed >>> 0 : Math.floor(Math.random() * 4294967296);
    var rnd = mulberry32(seed);
    var count = Math.max(3, Math.min(7, opts.count || 5));
    var all = opts.palettes || [];
    var pool = [];
    for (var i = 0; i < all.length; i++) if (!opts.mood || curatedMoods(all[i]).indexOf(opts.mood) >= 0) pool.push(i);
    if (!pool.length) for (var a = 0; a < all.length; a++) pool.push(a);
    var index = pool[Math.floor(rnd() * pool.length)];
    var list = all[index].map(function (h) { var c = parseHex(h); var o = rgbToOklch(c); return { hex: c.hex, r: c.r, g: c.g, b: c.b, L: o.L, C: o.C, h: o.h, locked: false }; });
    function labOf(c) { return c._lab || (c._lab = rgbToLab(c)); }
    while (list.length > count) {
      var worst = 0, wd = Infinity;
      list.forEach(function (c, k) {
        var md = Infinity;
        list.forEach(function (d, m) { if (m !== k) md = Math.min(md, deltaE(labOf(c), labOf(d))); });
        if (md < wd) { wd = md; worst = k; }
      });
      list.splice(worst, 1);
    }
    while (list.length < count) {
      // 足す色：明るい色がなければ淡い色、暗い色がなければ濃い色（いちばん鮮やかな色の色相）、両方あれば中間色
      var vividC = list.slice().sort(function (x, y) { return y.C - x.C; })[0];
      var hasLight = list.some(function (c) { return c.L > 0.88; }), hasDark = list.some(function (c) { return c.L < 0.25; });
      if (!hasLight || !hasDark) {
        var tint = hasLight ? oklchToRgb(0.2, Math.min(0.04, vividC.C), vividC.h) : oklchToRgb(0.94, Math.min(0.03, vividC.C), vividC.h);
        var to = rgbToOklch(tint);
        list.push({ hex: tint.hex, r: tint.r, g: tint.g, b: tint.b, L: to.L, C: to.C, h: to.h, locked: false });
        continue;
      }
      var byL = list.slice().sort(function (x, y) { return x.L - y.L; });
      var gi = 0, gap = -1;
      for (var g = 0; g < byL.length - 1; g++) if (byL[g + 1].L - byL[g].L > gap) { gap = byL[g + 1].L - byL[g].L; gi = g; }
      var lo = byL[gi], hi = byL[gi + 1];
      var dh = ((hi.h - lo.h + 540) % 360) - 180;
      var mid = oklchToRgb((lo.L + hi.L) / 2, (lo.C + hi.C) / 2, lo.C < 0.02 ? hi.h : hi.C < 0.02 ? lo.h : lo.h + dh / 2);
      var mo = rgbToOklch(mid);
      list.push({ hex: mid.hex, r: mid.r, g: mid.g, b: mid.b, L: mo.L, C: mo.C, h: mo.h, locked: false });
    }
    var locked = opts.locked || [];
    var colors = new Array(count), rest = list.slice();
    for (var q = 0; q < count; q++) {
      var lc = locked[q] ? parseHex(locked[q]) : null;
      if (lc) { var lo2 = rgbToOklch(lc); colors[q] = { hex: lc.hex, r: lc.r, g: lc.g, b: lc.b, L: lo2.L, C: lo2.C, h: lo2.h, locked: true }; }
    }
    for (var w = 0; w < count; w++) {
      if (colors[w]) continue;
      colors[w] = rest.shift();
    }
    colors.forEach(function (c) { delete c._lab; });
    var moodLabel = "";
    CURATED_MOODS.forEach(function (m) { if (m.key === opts.mood) moodLabel = "・" + m.label; });
    return {
      theme: { key: "curated", label: "厳選配色" + moodLabel, note: "COLOURlovers 上位 No." + (index + 1) + "（CC BY-NC-SA 3.0）" },
      harmony: null, seed: seed, colors: colors, curatedIndex: index
    };
  }

  /*
   * opts: { theme: key|""（おまかせ）, count: 3〜7, locked: [hex|null...], seed }
   * 戻り値：{ theme, harmony, seed, colors:[{hex,r,g,b,L,C,h,locked}] }（明るさ順ではなく役割順）
   */
  function generatePalette(opts) {
    opts = opts || {};
    var seed = opts.seed != null ? opts.seed >>> 0 : Math.floor(Math.random() * 4294967296);
    var rnd = mulberry32(seed);
    function between(r) { return r[0] + (r[1] - r[0]) * rnd(); }
    var count = Math.max(3, Math.min(7, opts.count || 5));
    var theme = null;
    for (var i = 0; i < PALETTE_THEMES.length; i++) if (PALETTE_THEMES[i].key === opts.theme) theme = PALETTE_THEMES[i];
    if (!theme) {
      // "group:horror" のように分類を指定すると、その分類の中からおまかせ
      var g = /^group:(.+)$/.exec(opts.theme || "");
      var pool = g ? PALETTE_THEMES.filter(function (t) { return t.group === g[1]; }) : [];
      if (!pool.length) pool = PALETTE_THEMES;
      theme = pool[Math.floor(rnd() * pool.length)];
    }
    var locked = opts.locked || [];
    var specs = [], harmony = null;

    if (theme.roles) {
      // 役割の並びを少し入れ替えて、毎回同じ順にならないようにする
      var roles = theme.roles.slice(0, Math.max(count, 5));
      for (var k = roles.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)); var tmp = roles[k]; roles[k] = roles[j]; roles[j] = tmp; }
      var jt = theme.jitter || { L: 0, C: 0, h: 0 };
      var shift = (rnd() - 0.5) * 2 * jt.h;
      for (var q = 0; q < count; q++) {
        var ro = roles[q % roles.length];
        specs.push({ L: ro.L + (rnd() - 0.5) * 2 * jt.L, C: Math.max(0, ro.C + (rnd() - 0.5) * 2 * jt.C), h: (ro.h != null ? ro.h : 0) + shift });
      }
    } else {
      harmony = theme.harmony[Math.floor(rnd() * theme.harmony.length)];
      var h0 = between(theme.hue);
      var offs = HARMONIES[harmony].offsets;
      // 明るさを範囲内に散らして、暗い〜明るいが揃うようにする
      var Ls = [];
      for (var n = 0; n < count; n++) Ls.push(theme.L[0] + (theme.L[1] - theme.L[0]) * ((n + 0.15 + rnd() * 0.7) / count));
      for (var z = Ls.length - 1; z > 0; z--) { var y = Math.floor(rnd() * (z + 1)); var t2 = Ls[z]; Ls[z] = Ls[y]; Ls[y] = t2; }
      for (var p = 0; p < count; p++) {
        var hp = h0 + offs[p % offs.length] + (rnd() - 0.5) * 10;
        // 色相の幅が決まっているテーマ（紅葉など）は、範囲の外へ出た分を折り返して内側に収める
        if (theme.hueClamp) { var hc = theme.hueClamp; if (hp < hc[0]) hp = Math.min(hc[1], 2 * hc[0] - hp); if (hp > hc[1]) hp = Math.max(hc[0], 2 * hc[1] - hp); }
        specs.push({ L: Ls[p], C: between(theme.C), h: hp });
      }
      if (theme.accent && count >= 4) specs[count - 1] = { L: theme.accent.L + (rnd() - 0.5) * 0.1, C: theme.accent.C, h: h0 + theme.accent.dh + (rnd() - 0.5) * 20 };
      if (theme.base) specs[0] = { L: theme.base.L + rnd() * 0.06, C: theme.base.C, h: h0 + 180 };
    }

    applyDesignRules(specs, theme, rnd);

    function make(s) {
      var hh = ((s.h % 360) + 360) % 360;
      var rgb = oklchToRgb(Math.max(0.05, Math.min(0.98, s.L)), s.C, hh);
      var ok = rgbToOklch(rgb);
      return { hex: rgb.hex, r: rgb.r, g: rgb.g, b: rgb.b, L: ok.L, C: ok.C, h: ok.h, locked: false };
    }
    var colors = specs.map(function (s, idx) {
      var lockHex = locked[idx];
      var c = lockHex ? parseHex(lockHex) : null;
      if (c) { var o = rgbToOklch(c); return { hex: c.hex, r: c.r, g: c.g, b: c.b, L: o.L, C: o.C, h: o.h, locked: true }; }
      return null;
    });
    // 似すぎた色（色差 ΔE が小さい）が並ばないよう、明るさをずらして作り直す
    for (var u = 0; u < colors.length; u++) {
      if (colors[u]) continue;
      var sp = specs[u], cand = make(sp);
      for (var tries = 0; tries < 8; tries++) {
        var lab = rgbToLab(cand), close = false;
        for (var v = 0; v < colors.length; v++) if (colors[v] && deltaE(lab, rgbToLab(colors[v])) < 14) { close = true; break; }
        if (!close) break;
        var lr = theme.L || [0.12, 0.96];
        var step = (0.06 + rnd() * 0.05) * (tries % 2 ? -1 : 1) * (1 + (tries >> 1));
        var nl = specs[u].L + step;
        if (nl < lr[0] || nl > lr[1]) nl = specs[u].L - step;
        sp = { L: Math.max(lr[0], Math.min(lr[1], nl)), C: sp.C, h: sp.h + (rnd() - 0.5) * 30 };
        cand = make(sp);
      }
      colors[u] = cand;
    }
    return { theme: theme, harmony: harmony, seed: seed, colors: colors };
  }

  // 配色の各色に、色名辞典でいちばん近い名前を付ける（lang で和名・英名を選ぶ）
  // 配色の名前には出したくない英名（XKCD などに含まれる下品な名前）
  var UNSAVORY_NAME = /poo|puke|vomit|barf|snot|piss|shit|booger|diarr|bile|pee\b|fart|sick|ugly|gross|dirt|mud|sewage|scum|vomit/i;

  function nearestColorName(rows, c, lang) {
    var lab = rgbToLab(c), best = null, bd = Infinity;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (lang && r.lang !== lang) continue;
      if (r.lang === "en" && UNSAVORY_NAME.test(r.name)) continue;
      var rc = r._rgb || (r._rgb = parseHex(r.hex));
      if (!rc) continue;
      var d = deltaE(lab, r._lab || (r._lab = rgbToLab(rc)));
      if (d < bd) { bd = d; best = r; }
    }
    return best ? { row: best, dist: bd } : null;
  }

  /* ---------- コマ出力 ---------- */

  var KOMA_STATUS_KEYS = [
    { field: "hp", re: /^(HP|耐久力)$/i },
    { field: "mp", re: /^(MP|マジック・?ポイント)$/i },
    { field: "san", re: /^(SAN|正気度)$/i },
    { field: "luck", re: /^(幸運|LUCK)$/i }
  ];

  function komaField(label) {
    var l = String(label || "").trim();
    for (var i = 0; i < KOMA_STATUS_KEYS.length; i++) if (KOMA_STATUS_KEYS[i].re.test(l)) return KOMA_STATUS_KEYS[i].field;
    return null;
  }

  // こま形式JSONの文字列なら（kind=character）その中身を返す
  function parseKoma(raw) {
    var o;
    try { o = JSON.parse(String(raw || "").trim()); } catch (e) { return null; }
    if (Array.isArray(o) && o.length === 1) o = o[0];
    if (!o || typeof o !== "object" || o.kind !== "character" || !o.data || typeof o.data !== "object") return null;
    return o;
  }

  // 手入力キャラなど原本が無いときの最小コマ
  function komaFromStored(c) {
    var ab = (c && c.abilities) || {};
    var d = (c && c.derived) || {};
    var status = [];
    [["HP", "HP"], ["MP", "MP"], ["SAN", "SAN"]].forEach(function (k) {
      var e = d[k[0]];
      var v = e && toNum(e.value);
      if (isNum(v)) status.push({ label: k[1], value: v, max: isNum(toNum(e.max)) ? toNum(e.max) : v });
    });
    var params = [];
    ABILITY_KEYS.forEach(function (k) { if (isNum(toNum(ab[k]))) params.push({ label: k, value: String(toNum(ab[k])) }); });
    var lines = [];
    var san = d.SAN && toNum(d.SAN.value);
    lines.push((c.edition === "7e" ? "CC" : "CCB") + "<={SAN} 【正気度ロール】");
    (c.skills || []).forEach(function (s) {
      var v = toNum(s.value);
      if (isNum(v)) lines.push(rollCommand(c.edition, v, s.name));
    });
    if (!isNum(san)) lines.shift();
    return {
      kind: "character",
      data: {
        name: (c && c.name) || "",
        initiative: isNum(toNum(ab.DEX)) ? toNum(ab.DEX) : 0,
        externalUrl: (c && c.sourceUrl) || null,
        status: status,
        params: params,
        commands: lines.join("\n"),
        memo: c && c.occupation ? "職業: " + c.occupation : ""
      }
    };
  }

  // base（こま形式）に現在値を反映した複製を返す。state/max は参加者の値（hp/mp/san/luck）。
  function applyKomaState(base, state, max, opts) {
    var out = JSON.parse(JSON.stringify(base));
    var data = out.data = out.data || {};
    opts = opts || {};
    if (opts.name) data.name = opts.name;
    if (opts.current === false) return out;
    var seen = {};
    data.status = (Array.isArray(data.status) ? data.status : []).map(function (st) {
      var f = komaField(st && st.label);
      if (!f || !state || !isNum(state[f])) return st;
      seen[f] = true;
      var e = Object.assign({}, st, { value: state[f] });
      if (max && isNum(max[f])) e.max = max[f];
      return e;
    });
    ["hp", "mp", "san"].forEach(function (f) {
      if (seen[f] || !state || !isNum(state[f])) return;
      data.status.push({ label: f.toUpperCase(), value: state[f], max: max && isNum(max[f]) ? max[f] : state[f] });
    });
    return out;
  }

  /* ---------- 呪文・神話生物（利用者が自分で登録するデータ） ---------- */
  /*
   * ルールブックの本文・数値はツールに入れない。GMが手元の資料から自分で登録し、ブラウザ内とJSONバックアップだけに保存する。
   * 能力値は「3D6×5」「(2D6+6)*5」「80」のような式で持ち、平均とロールを切り替えられる。
   */
  var LIB_STATS = ["STR", "CON", "SIZ", "DEX", "INT", "POW", "APP", "EDU"];
  var LIBRARY_FORMAT = "trpg-web-tools:gm-session-monitor:library:v1";

  // ダイス式を数値の区間・平均・ロールにする。対応：NdM、整数、+ - × * / ÷、括弧。失敗したら null
  function parseDiceFormula(src) {
    var s = String(src == null ? "" : src);
    if (s.normalize) s = s.normalize("NFKC");
    s = s.replace(/\s+/g, "").replace(/[×xX*]/g, "*").replace(/[÷]/g, "/").replace(/[dＤ]/gi, "D");
    if (!s || s.length > 60) return null;
    var pos = 0;
    function peek() { return s.charAt(pos); }
    function num() { var m = /^\d+/.exec(s.slice(pos)); if (!m) return null; pos += m[0].length; return Number(m[0]); }
    function atom() {
      if (peek() === "(") { pos++; var e = expr(); if (!e || peek() !== ")") return null; pos++; return e; }
      var n = num();
      if (peek() === "D") {
        pos++;
        var sides = num();
        var count = n === null ? 1 : n;
        if (!sides || count < 1 || count > 100 || sides > 1000) return null;
        return { min: count, max: count * sides, avg: count * (sides + 1) / 2, roll: function (r) { var t = 0; for (var i = 0; i < count; i++) t += 1 + Math.floor(r() * sides); return t; } };
      }
      if (n === null) return null;
      return { min: n, max: n, avg: n, roll: function () { return n; } };
    }
    function unary() { if (peek() === "-") { pos++; var a = atom(); if (!a) return null; return { min: -a.max, max: -a.min, avg: -a.avg, roll: function (r) { return -a.roll(r); } }; } return atom(); }
    function term() {
      var a = unary(); if (!a) return null;
      while (peek() === "*" || peek() === "/") {
        var op = s.charAt(pos++), b = unary(); if (!b) return null;
        a = (function (x, y, o) {
          if (o === "*") { var c = [x.min * y.min, x.min * y.max, x.max * y.min, x.max * y.max]; return { min: Math.min.apply(null, c), max: Math.max.apply(null, c), avg: x.avg * y.avg, roll: function (r) { return x.roll(r) * y.roll(r); } }; }
          if (y.min <= 0) return null;
          return { min: Math.floor(x.min / y.max), max: Math.floor(x.max / y.min), avg: x.avg / y.avg, roll: function (r) { return Math.floor(x.roll(r) / y.roll(r)); } };
        })(a, b, op);
        if (!a) return null;
      }
      return a;
    }
    function expr() {
      var a = term(); if (!a) return null;
      while (peek() === "+" || peek() === "-") {
        var op = s.charAt(pos++), b = term(); if (!b) return null;
        a = (function (x, y, o) {
          if (o === "+") return { min: x.min + y.min, max: x.max + y.max, avg: x.avg + y.avg, roll: function (r) { return x.roll(r) + y.roll(r); } };
          return { min: x.min - y.max, max: x.max - y.min, avg: x.avg - y.avg, roll: function (r) { return x.roll(r) - y.roll(r); } };
        })(a, b, op);
      }
      return a;
    }
    var out = expr();
    if (!out || pos !== s.length) return null;
    out.text = s.replace(/\*/g, "×");
    out.fixed = out.min === out.max;
    return out;
  }

  // ダメージボーナス・ビルド（6版は STR+SIZ の3〜18基準、7版は ×5 基準）
  function damageBonus(str, siz, edition) {
    if (!isNum(str) || !isNum(siz)) return null;
    var t = str + siz;
    if (edition === "7e") {
      if (t <= 64) return { db: "-2", build: -2 };
      if (t <= 84) return { db: "-1", build: -1 };
      if (t <= 124) return { db: "0", build: 0 };
      if (t <= 164) return { db: "+1D4", build: 1 };
      if (t <= 204) return { db: "+1D6", build: 2 };
      var k = Math.floor((t - 205) / 80);
      return { db: "+" + (k + 2) + "D6", build: k + 3 };
    }
    if (t <= 12) return { db: "-1D6", build: null };
    if (t <= 16) return { db: "-1D4", build: null };
    if (t <= 24) return { db: "0", build: null };
    if (t <= 32) return { db: "+1D4", build: null };
    if (t <= 40) return { db: "+1D6", build: null };
    return { db: "+" + (Math.floor((t - 41) / 16) + 2) + "D6", build: null };
  }

  /*
   * 探索者の MOV とビルド（7版の表で出す）。6版の能力値は7版の5分の1なので ×5 して表に当てる。
   * MOV：STR・DEX の両方が SIZ 未満なら7、両方が SIZ より大きければ9、それ以外（どちらかが SIZ 以上・3つ同じ）は8。
   * 版が不明なら、STR・SIZ がどちらも 18 以下のとき6版の値とみなす。
   */
  function investigatorMoveBuild(abilities, edition) {
    var a = abilities || {};
    var str = toNum(a.STR), siz = toNum(a.SIZ), dex = toNum(a.DEX);
    var six = edition === "6e" || (edition !== "7e" && isNum(str) && isNum(siz) && str <= 18 && siz <= 18);
    var k = six ? 5 : 1;
    var db = isNum(str) && isNum(siz) ? damageBonus(str * k, siz * k, "7e") : null;
    var mov = null;
    if (isNum(str) && isNum(dex) && isNum(siz)) mov = str < siz && dex < siz ? 7 : str > siz && dex > siz ? 9 : 8;
    return { mov: mov, build: db ? db.build : null };
  }

  /*
   * creature の能力値を mode（"avg" 平均 / "roll" ロール）で数値にし、HP・MP・DB・ビルドを出す。
   * 個別に書いた HP / MP / DB / ビルド があればそちらを使う（式ならその平均・ロール）。
   */
  function creatureStats(cr, mode, rnd) {
    rnd = rnd || Math.random;
    var ed = cr.edition === "7e" ? "7e" : "6e";
    var out = { values: {}, ranges: {}, derived: {} };
    function evalF(f) {
      var p = parseDiceFormula(f);
      if (!p) return null;
      return { value: mode === "roll" ? p.roll(rnd) : Math.round(p.avg), min: p.min, max: p.max, fixed: p.fixed };
    }
    LIB_STATS.forEach(function (k) {
      var raw = cr.stats && cr.stats[k];
      if (raw === undefined || raw === null || String(raw).trim() === "") return;
      var e = evalF(raw);
      if (!e) return;
      out.values[k] = e.value;
      out.ranges[k] = e.fixed ? String(e.min) : e.min + "〜" + e.max;
    });
    var v = out.values;
    function given(f) { if (f === undefined || f === null || String(f).trim() === "") return null; var e = evalF(f); return e ? e.value : String(f).trim(); }
    var hp = given(cr.hp), mp = given(cr.mp);
    if (hp === null && isNum(v.CON) && isNum(v.SIZ)) hp = ed === "7e" ? Math.floor((v.CON + v.SIZ) / 10) : Math.ceil((v.CON + v.SIZ) / 2);
    if (mp === null && isNum(v.POW)) mp = ed === "7e" ? Math.floor(v.POW / 5) : v.POW;
    var dbAuto = damageBonus(v.STR, v.SIZ, ed);
    out.derived.HP = hp;
    out.derived.MP = mp;
    out.derived.DB = cr.db && String(cr.db).trim() ? String(cr.db).trim() : dbAuto ? dbAuto.db : null;
    out.derived.Build = cr.build && String(cr.build).trim() ? String(cr.build).trim() : dbAuto && dbAuto.build !== null ? dbAuto.build : null;
    return out;
  }

  // 「触手 50% 1D6+DB」「噛みつき 40 1D8 つかみ」→ { name, chance, damage, note }
  function parseAttackLine(line) {
    var s = String(line || "").trim();
    if (s.normalize) s = s.normalize("NFKC");
    if (!s) return null;
    var m = /^(.+?)\s+(\d{1,3})\s*%?(?:\s+(\S+))?(?:\s+(.+))?$/.exec(s);
    if (!m) return { name: s, chance: null, damage: "", note: "" };
    return { name: m[1], chance: Number(m[2]), damage: m[3] || "", note: m[4] || "" };
  }

  function damageCommand(damage, db, label) {
    var d = String(damage || "").trim();
    if (!d) return "";
    var dbs = String(db || "").trim();
    if (/DB|ＤＢ/i.test(d)) {
      if (!dbs || dbs === "0") d = d.replace(/\s*[+＋]\s*(DB|ＤＢ)/ig, "").replace(/(DB|ＤＢ)/ig, "0");
      else d = d.replace(/\s*[+＋]?\s*(DB|ＤＢ)/ig, (/^[+-]/.test(dbs) ? "" : "+") + dbs);
    }
    return d.replace(/×/g, "*") + " 【" + label + "】";
  }

  // 「1/1D6」「0/1D10」「1D6/1D20」→ { success, failure }
  function parseSanLoss(s) {
    var t = String(s || "");
    if (t.normalize) t = t.normalize("NFKC");
    var m = /^\s*([^/]+?)\s*\/\s*(.+?)\s*$/.exec(t);
    return m ? { success: m[1], failure: m[2] } : null;
  }

  // 探索者ごとの正気度ロールと、成功・失敗時の減少ロール（BCDice の CCB / CC 形式）
  function sanCheckLines(name, sanLoss, pcs, edition) {
    var loss = parseSanLoss(sanLoss);
    var tag = name + (loss ? "（" + loss.success + "/" + loss.failure + "）" : "");
    var lines = [];
    (pcs || []).forEach(function (p) {
      if (!isNum(p.san)) return;
      lines.push(rollCommand(p.edition || edition, p.san, "正気度ロール：" + tag + (p.name ? "／" + p.name : "")));
    });
    if (loss) {
      if (!/^0+$/.test(String(loss.success).trim())) lines.push(String(loss.success).replace(/×/g, "*") + " 【正気度喪失（成功）：" + name + "】");
      lines.push(String(loss.failure).replace(/×/g, "*") + " 【正気度喪失（失敗）：" + name + "】");
    }
    return lines;
  }

  // チャットに流す正気度ロールの告知文（例：▽正気度ロール：0/1D6）
  function sanAnnounce(sanLoss) {
    var t = String(sanLoss || "").replace(/\s+/g, " ").trim();
    return t ? "▽正気度ロール：" + t : "";
  }

  // 神話生物のチャットパレット用メモ（KP用：正気度喪失・装甲・特殊能力・呪文）。チャットパレットの先頭に置く
  function creaturePaletteMemo(cr) {
    var memo = [];
    if (cr.sanLoss) memo.push("正気度喪失: " + cr.sanLoss);
    if (cr.armor) memo.push("装甲: " + cr.armor);
    if (cr.abilities) memo.push(String(cr.abilities));
    if (cr.spells) memo.push("呪文: " + cr.spells);
    return memo.join("\n");
  }

  // チャットパレット用メモとコマンドをまとめる（メモが先頭、1行あけてコマンド）
  function joinPalette(palMemo, commands) {
    var m = String(palMemo || "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
    var c = String(commands || "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
    return m && c ? m + "\n\n" + c : (m || c);
  }

  // 神話生物のコマ（ココフォリア形式）。stats は creatureStats の結果
  // opts: { name, attacks(既定 true), abilityRolls(既定 false), memo: キャラ駒メモ（既定 空）, palMemo: チャットパレット用メモ（既定 creaturePaletteMemo）,
  //         secret(既定 true), invisible(既定 false), color,
  //         dice: "CCB"|"CC"（既定は版どおり：6版 CCB／7版 CC。能力値ロールの ×5 は版で決まる） }
  function creatureKoma(cr, st, opts) {
    opts = opts || {};
    var ed = cr.edition === "7e" ? "7e" : "6e";
    var dice = opts.dice === "CC" || opts.dice === "CCB" ? opts.dice : (ed === "7e" ? "CC" : "CCB");
    var d = st.derived;
    var status = [];
    if (isNum(d.HP)) status.push({ label: "HP", value: d.HP, max: d.HP });
    if (isNum(d.MP)) status.push({ label: "MP", value: d.MP, max: d.MP });
    // 装甲はステータスに数値で置く（「2」「1D6」「なし」等の先頭の数。文字の説明はメモへ）
    var armorText = String(cr.armor || "");
    if (armorText.normalize) armorText = armorText.normalize("NFKC");
    var am = /^\D*?(\d+)(?!\s*D)/i.exec(armorText);   // 「1D6」のようなダイス式は数にしない
    var armorNum = am && !/\d+\s*D/i.test(armorText) ? Number(am[1]) : 0;
    status.push({ label: "装甲", value: armorNum, max: armorNum });
    var params = [];
    LIB_STATS.forEach(function (k) { if (isNum(st.values[k])) params.push({ label: k, value: String(st.values[k]) }); });
    var hasDbParam = d.DB !== null && d.DB !== undefined && String(d.DB).trim() !== "";
    if (hasDbParam) { var dbv = String(d.DB).trim(); params.push({ label: "DB", value: /^[+-]/.test(dbv) ? dbv : "+" + dbv }); }
    if (ed === "7e" && d.Build !== null && d.Build !== undefined) params.push({ label: "ビルド", value: String(d.Build) });
    if (cr.mov) params.push({ label: "MOV", value: String(cr.mov) });
    var lines = [];
    if (opts.attacks !== false) {
      String(cr.attacks || "").split(/\r?\n/).map(parseAttackLine).filter(Boolean).forEach(function (a) {
        if (isNum(a.chance)) lines.push(dice + "<=" + a.chance + " 【" + a.name + "】");
        // ダメージの DB はパラメータ {DB}（符号つき：+1D4 / -1 / +0）を参照。コマ側で DB を書き換えれば反映される
        var dmgText = String(a.damage || "").trim();
        if (!dmgText) return;
        dmgText = hasDbParam ? dmgText.replace(/\s*[+＋]?\s*(DB|ＤＢ)/ig, "{DB}") : dmgText.replace(/\s*[+＋]\s*(DB|ＤＢ)/ig, "");
        lines.push(dmgText.replace(/×/g, "*") + " 【" + a.name + " ダメージ】");
      });
    }
    if (opts.abilityRolls) {
      LIB_STATS.forEach(function (k) {
        if (!isNum(st.values[k])) return;
        lines.push(ed === "7e" ? dice + "<={" + k + "} 【" + k + "】" : dice + "<={" + k + "}*5 【" + k + "×5】");
      });
    }
    var palMemo = opts.palMemo != null ? String(opts.palMemo) : creaturePaletteMemo(cr);
    var data = {
      name: opts.name || cr.name || "神話生物",
      initiative: isNum(st.values.DEX) ? st.values.DEX : 0,
      externalUrl: null,
      status: status,
      params: params,
      commands: joinPalette(palMemo, lines.join("\n")),
      memo: String(opts.memo || ""),
      secret: opts.secret !== false,
      invisible: opts.invisible === true
    };
    if (opts.color && /^#[0-9a-f]{6}$/i.test(opts.color)) data.color = opts.color;
    var koma = { kind: "character", data: data };
    // 手直し欄用に、メモとコマンドを分けたものも持たせる（JSON には出ない）
    Object.defineProperty(koma, "palMemo", { value: palMemo, enumerable: false });
    Object.defineProperty(koma, "paletteCommands", { value: lines.join("\n"), enumerable: false });
    return koma;
  }

  /*
   * コマを編集しやすい文字の形にする／戻す（生成ダイアログで、貼り付ける前に手直しするため）
   * ステータスは1行「ラベル 値/最大」（最大を省くと値と同じ）、パラメータは1行「ラベル 値」。
   */
  function komaToEditable(k) {
    var d = (k && k.data) || {};
    return {
      name: d.name || "",
      initiative: d.initiative == null ? "" : String(d.initiative),
      status: (d.status || []).map(function (x) { return { label: String(x.label || ""), value: x.value == null ? "" : String(x.value), max: x.max == null ? "" : String(x.max) }; }),
      params: (d.params || []).map(function (x) { return { label: String(x.label || ""), value: x.value == null ? "" : String(x.value) }; }),
      palMemo: (k && k.palMemo) || "",
      commands: (k && k.palMemo != null) ? (k.paletteCommands || "") : (d.commands || ""),
      memo: d.memo || ""
    };
  }

  // e.status / e.params は行の配列（空ラベルの行は捨てる）。値は数値（最大を空にすると値と同じ）
  function komaFromEditable(e, base) {
    var out = JSON.parse(JSON.stringify(base || { kind: "character", data: {} }));
    var d = out.data = out.data || {};
    var errors = [];
    d.name = String(e.name || "").trim() || d.name || "";
    var ini = toNum(e.initiative);
    d.initiative = isNum(ini) ? ini : 0;
    d.status = [];
    (e.status || []).forEach(function (x) {
      var label = String(x.label || "").trim();
      if (!label) return;
      var v = toNum(x.value), m = String(x.max == null ? "" : x.max).trim() === "" ? v : toNum(x.max);
      if (!isNum(v) || !isNum(m)) { errors.push("ステータス「" + label + "」の値・最大は数字で"); return; }
      d.status.push({ label: label, value: v, max: m });
    });
    d.params = [];
    (e.params || []).forEach(function (x) {
      var label = String(x.label || "").trim();
      if (!label) return;
      d.params.push({ label: label, value: String(x.value == null ? "" : x.value).trim() });
    });
    d.commands = joinPalette(e.palMemo, e.commands);
    d.memo = String(e.memo || "").replace(/\r\n/g, "\n").replace(/\s+$/, "");
    return { koma: out, errors: errors };
  }

  // 複数体の名前：1体ならそのまま、2体以上は A, B, C…（27体目以降は数字）
  function pieceNames(base, count) {
    var n = Math.max(1, Math.min(26, Math.floor(Number(count) || 1)));
    if (n === 1) return [base];
    var out = [];
    for (var i = 0; i < n; i++) out.push(base + " " + String.fromCharCode(65 + i));
    return out;
  }

  function splitList(v) {
    if (Array.isArray(v)) return v.map(function (x) { return String(x).trim(); }).filter(Boolean);
    return String(v || "").split(/[,，、\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  var CREATURE_TEXT = ["name", "edition", "hp", "mp", "db", "build", "mov", "armor", "attacks", "sanLoss", "abilities", "spells", "public", "source", "memo"];
  var SPELL_TEXT = ["name", "edition", "cost", "castTime", "duration", "range", "effect", "public", "source", "memo"];
  var WEAPON_TEXT = ["name", "edition", "skill", "chance", "damage", "range", "rof", "ammo", "durability", "malfunction", "price", "era", "source", "memo"];
  var ARTIFACT_TEXT = ["name", "edition", "category", "sanLoss", "mythos", "study", "cost", "effect", "spells", "public", "source", "memo"];
  // 種類（タブの順）。key は保存・取り込みで使う
  var LIB_KINDS = [
    { key: "weapon", list: "weapons", label: "武器", fields: WEAPON_TEXT },
    { key: "artifact", list: "artifacts", label: "アーティファクト", fields: ARTIFACT_TEXT },
    { key: "creature", list: "creatures", label: "神話生物", fields: CREATURE_TEXT },
    { key: "spell", list: "spells", label: "呪文", fields: SPELL_TEXT }
  ];
  function libKindOf(key) { for (var i = 0; i < LIB_KINDS.length; i++) if (LIB_KINDS[i].key === key) return LIB_KINDS[i]; return LIB_KINDS[2]; }
  function emptyLibrary() { var o = {}; LIB_KINDS.forEach(function (k) { o[k.list] = []; }); return o; }

  // 武器の技能名で探索者の技能値を探す（完全一致、または「拳銃」→「拳銃（ハンドガン）」のような小項目）
  function findSkillValue(skills, name) {
    var t = occSkillKey(name);
    if (!t) return null;
    var best = null;
    (skills || []).forEach(function (sk) {
      var k = occSkillKey(sk.name);
      var v = toNum(sk.value);
      if (!isNum(v)) return;
      if (k === t || k.indexOf(t + "：") === 0 || t.indexOf(k + "：") === 0) { if (best === null || v > best) best = v; }
    });
    return best;
  }

  // 武器：探索者ごとの命中判定（その人の技能値）とダメージ（その人のDB）
  // 探索者シートやメモに貼る武器ステータス（フラットテキスト）。空の項目は「-」
  //   武器：警棒
  //   成功率25｜ダメージ1D6｜射程タッチ｜
  //   回数1回｜装弾数-｜耐久力15｜故障-
  function weaponStatusText(w) {
    function v(x) { var t = String(x == null ? "" : x).replace(/\s+/g, " ").trim(); return t && !/^[—－―‐-]$/.test(t) ? t : "-"; }
    function unit(x, u) { var t = v(x); return /^\d+$/.test(t) ? t + u : t; }
    var chance = v(w.chance).replace(/[%％]$/, "");
    return [
      "武器：" + v(w.name),
      "成功率" + chance + "｜ダメージ" + v(w.damage) + "｜射程" + v(w.range) + "｜",
      "回数" + unit(w.rof, "回") + "｜装弾数" + unit(w.ammo, "発") + "｜耐久力" + v(w.durability) + "｜故障" + v(w.malfunction)
    ].join("\n");
  }

  // チャットパレット用の武器コマンド（技能値はパレット変数 {技能名}、ダメージの DB は {DB} を参照）
  // 例：CCB<={ナイフ} 【ナイフ】 / 1D4+2{DB} 【ナイフダメージ】
  /*
   * 武器のダメージ欄を、ダイスで振れる式と注記に分ける。[{ expr, note }]
   *   「4D6/2D6/1D6」→ 近距離・中距離・遠距離の3本、「4D10/3m」→ 4D10（半径3m）
   *   「1D8+1/2db」→ 1D8（＋DBの半分）、「2D6+燃えるために〈幸運〉」→ 2D6（燃えるために〈幸運〉）
   *   式で始まらないもの（スタン・首締め・2D10分間スタン など）は振らない（空配列）
   * expr の DB は「+DB」のまま残す（呼び出し側で {DB} や実際の値にする）
   */
  var DICE_TERM = "(?:\\d+[DdＤｄ]\\d+|\\d+)(?:[×*]\\d+)?";
  var DMG_EXPR = new RegExp("^" + DICE_TERM + "(?:\\s*[+＋\\-－]\\s*(?:" + DICE_TERM + "|DB|ＤＢ)(?![A-Za-z]))*", "i");
  function weaponDamageRolls(damage) {
    var t = String(damage || "").trim();
    if (t.normalize) t = t.normalize("NFKC");
    if (!t) return [];
    var parts = t.split("/");
    // 「1D8+1/2db」の「1/2db」は割り算ではなく「DBの半分」
    var half = /[+]\s*1\s*\/\s*2\s*DB\b/i.test(t);
    if (half) { t = t.replace(/\s*\+\s*1\s*\/\s*2\s*DB\b/ig, ""); parts = t.split("/"); }
    var radius = parts.length === 2 && /^\s*\d+(?:\.\d+)?\s*m\s*$/i.test(parts[1]);
    var radiusText = radius ? "半径" + parts[1].trim() : "";
    if (radius) parts = [parts[0]];
    var bands = parts.length === 3 ? ["近距離", "中距離", "遠距離"] : parts.length === 2 ? ["近距離", "遠距離"] : [""];
    var out = [];
    parts.forEach(function (raw, i) {
      var p = raw.trim();
      var m = DMG_EXPR.exec(p);
      if (!m) return;
      var rest = p.slice(m[0].length).trim();
      // 式のすぐ後ろに「+」「または」以外の文字が続く（2D10分間スタン など）ときは、ダメージの式ではない
      if (rest && !/^(?:[+＋]|または|or\b)/i.test(rest)) return;
      rest = rest.replace(/^(?:[+＋]|または|or\b)\s*/i, "");
      var notes = [bands[i] || "", radiusText, half ? "＋DBの半分" : "", rest].filter(Boolean);
      out.push({ expr: m[0].replace(/\s+/g, ""), note: notes.join("・") });
    });
    return out;
  }

  function weaponPalette(w) {
    var dice = w.edition === "7e" ? "CC" : "CCB";
    var skill = String(w.skill || "").trim();
    var dmg = weaponDamageRolls(w.damage).map(function (r) {
      var e = r.expr.replace(/\s*[+＋]?\s*(DB|ＤＢ)/ig, "{DB}").replace(/×/g, "*");
      return e + " 【" + w.name + "ダメージ" + (r.note ? "（" + r.note + "）" : "") + "】";
    }).join("\n");
    return {
      skill: skill ? dice + "<={" + skill + "} 【" + w.name + "】" : "",
      damage: dmg
    };
  }

  function weaponLines(w, pcs) {
    var lines = [];
    (pcs || []).forEach(function (p) {
      var who = p.name ? "／" + p.name : "";
      var v = w.skill ? findSkillValue(p.skills, w.skill) : null;
      if (isNum(v)) lines.push(rollCommand(p.edition, v, w.name + "（" + w.skill + "）" + who));
      weaponDamageRolls(w.damage).forEach(function (r) { lines.push(damageCommand(r.expr, p.db, w.name + " ダメージ" + (r.note ? "（" + r.note + "）" : "") + who)); });
    });
    if (!lines.length) weaponDamageRolls(w.damage).forEach(function (r) { lines.push(damageCommand(r.expr, "", w.name + " ダメージ" + (r.note ? "（" + r.note + "）" : ""))); });
    return lines;
  }

  // 取り込み・保存の前に形をそろえる（知らない項目は捨てる。名前が無ければ null）
  // ほかのツールで作った武器データの項目名をこのツールの項目にそろえる
  // （ruleType→版、hit→成功率、attacks→回数、page→出典に足す、description・note・ammunition→メモ）
  function weaponAliases(o) {
    var w = Object.assign({}, o);
    if (w.edition === undefined && w.ruleType !== undefined) w.edition = w.ruleType;
    if (w.chance === undefined && w.hit !== undefined) w.chance = w.hit;
    if (w.rof === undefined && w.attacks !== undefined && typeof w.attacks !== "object") w.rof = w.attacks;
    if (w.page && w.source && String(w.source).indexOf(String(w.page)) < 0) w.source = String(w.source).trim() + " " + String(w.page).trim();
    else if (w.page && !w.source) w.source = String(w.page);
    if (w.memo === undefined) {
      var memo = [w.description, w.note, w.ammunition ? "弾薬：" + w.ammunition : ""].map(function (x) { return String(x || "").trim(); }).filter(Boolean);
      if (memo.length) w.memo = memo.join("\n\n");
    }
    if (w.tags === undefined && (w.group || w.category)) w.tags = [w.group, w.category].filter(Boolean);
    return w;
  }

  function normalizeLibraryEntry(kind, o) {
    if (!o || typeof o !== "object") return null;
    if (libKindOf(kind).key === "weapon") o = weaponAliases(o);
    var out = { id: typeof o.id === "string" && o.id ? o.id : uid(libKindOf(kind).key) };
    libKindOf(kind).fields.forEach(function (k) {
      if (o[k] !== undefined && o[k] !== null) out[k] = String(o[k]).slice(0, 4000);
    });
    out.name = String(out.name || "").trim();
    if (!out.name) return null;
    out.edition = out.edition === "7e" ? "7e" : out.edition === "6e" ? "6e" : "";
    out.aliases = splitList(o.aliases);
    out.tags = splitList(o.tags);
    if (libKindOf(kind).key === "creature") {
      out.stats = {};
      LIB_STATS.forEach(function (k) { var v = o.stats && o.stats[k]; if (v !== undefined && v !== null && String(v).trim() !== "") out.stats[k] = String(v).trim().slice(0, 60); });
    }
    out.updatedAt = typeof o.updatedAt === "string" ? o.updatedAt : null;
    return out;
  }

  // 種類の書いていない配列の1件が何かを推測する。武器は「攻撃回数」を attacks に持つことがあるので、
  // 神話生物（能力値・特殊能力）より先に、使用技能＋ダメージ・射程・装弾数・故障・命中を武器の印として見る
  function guessLibraryKind(o) {
    if (o.stats && typeof o.stats === "object") return "creature";
    var weaponish = (o.damage !== undefined && (o.skill !== undefined || o.range !== undefined))
      || o.malfunction !== undefined || o.ammo !== undefined || o.hit !== undefined || o.chance !== undefined;
    if (weaponish) return "weapon";
    if (o.attacks !== undefined || o.abilities !== undefined || o.sanLoss !== undefined && o.mov !== undefined) return "creature";
    if (o.castTime !== undefined || o.duration !== undefined) return "spell";
    if (o.cost !== undefined || o.effect !== undefined) return "artifact";
    if (o.damage !== undefined || o.skill !== undefined) return "weapon";
    return "creature";
  }

  // JSON（このツールの書き出し形式、または { creatures, spells } / 配列）を読む
  function parseLibraryImport(text) {
    var data = JSON.parse(text);
    var raw = emptyLibrary();
    if (Array.isArray(data)) {
      data.forEach(function (o) {
        if (!o || typeof o !== "object") return;
        var k = o.kind && LIB_KINDS.some(function (x) { return x.key === o.kind; }) ? o.kind : guessLibraryKind(o);
        raw[libKindOf(k).list].push(o);
      });
    } else if (data && typeof data === "object") {
      if (data.format && data.format !== LIBRARY_FORMAT && data.format !== "coc-gm-session-monitor.backup") throw new Error("武器・アーティファクト・神話生物・呪文のデータではありません。");
      var lib = data.library && typeof data.library === "object" ? data.library : data;
      LIB_KINDS.forEach(function (k) { if (Array.isArray(lib[k.list])) raw[k.list] = lib[k.list]; });
    } else throw new Error("形式が違います。");
    var out = emptyLibrary(), total = 0, kept = 0;
    LIB_KINDS.forEach(function (k) {
      total += raw[k.list].length;
      out[k.list] = raw[k.list].map(function (o) { return normalizeLibraryEntry(k.key, o); }).filter(Boolean);
      kept += out[k.list].length;
    });
    out.skipped = total - kept;
    return out;
  }

  function libraryExport(lib, nowIsoStr) {
    var o = { format: LIBRARY_FORMAT, exportedAt: nowIsoStr || null };
    LIB_KINDS.forEach(function (k) { o[k.list] = lib[k.list] || []; });
    return JSON.stringify(o, null, 2);
  }

  // 名前・別名・タグ・本文で検索（スペース区切りはすべて含む）
  function searchLibrary(items, opts) {
    opts = opts || {};
    var toks = searchTokens(opts.query);
    return (items || []).filter(function (it) {
      if (opts.edition && it.edition && it.edition !== opts.edition) return false;
      if (opts.tag && (it.tags || []).indexOf(opts.tag) < 0) return false;
      if (!toks.length) return true;
      var hay = normalizeSearch([it.name].concat(it.aliases || [], it.tags || [], [it.abilities, it.spells, it.effect, it.memo, it.source, it.cost, it.attacks, it.skill, it.damage, it.category, it.era].filter(Boolean)).join(" "));
      return toks.every(function (t) { return hay.indexOf(t) >= 0; });
    }).sort(function (a, b) {
      var q = toks[0] || "";
      var an = normalizeSearch(a.name), bn = normalizeSearch(b.name);
      var ap = q && an.indexOf(q) === 0 ? 0 : 1, bp = q && bn.indexOf(q) === 0 ? 0 : 1;
      return ap - bp || a.name.localeCompare(b.name, "ja");
    });
  }

  /* ---------- シナリオ・セッション用テキスト（docs/scenario-text-rules.md と合わせる） ---------- */

  var SCENARIO_TEXT_RULES = {
    version: "v1 / 2026-11-30",
    rules: [
      ["R1", "原文をそのまま、またはほぼそのまま写さない。説明は自分の言葉の要約にする。"],
      ["R2", "背景設定・歴史・フレーバーテキストは書かない（必要なら「原本 p.○ 参照」）。"],
      ["R3", "表・一覧を丸ごと載せない。そのシナリオで使う項目だけ。"],
      ["R4", "数値は判定・処理に要るものだけ（武器：技能・成功率・ダメージ・射程・回数・装弾数・耐久力・故障／神話生物：能力値・HP・DB・MOV・装甲・攻撃・SAN／呪文：コスト・時間・持続・範囲・効果要約／アーティファクト：種類・SAN・神話・研究期間・コスト・効果要約・呪文名）。"],
      ["R5", "要約・描写は1項目120字以内。足りなければ原本参照。"],
      ["R6", "出典（書名とページ）を必ず書く。"],
      ["R7", "自作・改変した値は出典の横に「（改変）」「（自作）」。"],
      ["R8", "1項目は見出し【種類】名前（版）＋本文8行以内。"],
      ["R9", "本文は「項目：値」を／でつなぎ、空の項目は書かない。"],
      ["R10", "攻撃は「名前 成功率%（ダメージ、メモ）」を、でつなぐ。+DB はそのまま。"],
      ["R11", "項目どうしは空行1行で区切る。"],
      ["R12", "KP用は数値・要約・出典をすべて。"],
      ["R13", "PL公開用はPLが知ってよいことだけ（神話生物は名前・描写・正気度ロール、アーティファクトは名前・種類・描写、呪文は名前・コスト・時間・持続・範囲・描写、武器はKP用から出典を除いたもの）。"],
      ["R14", "PL向けの描写が空なら、神話生物・アーティファクトは名前だけ。"]
    ]
  };
  var SUMMARY_LIMIT = 120;

  function joinParts(pairs) {
    return pairs.filter(function (p) { return p[1] !== undefined && p[1] !== null && String(p[1]).trim() !== ""; })
      .map(function (p) { return p[0] ? p[0] + "：" + String(p[1]).trim() : String(p[1]).trim(); }).join("／");
  }
  function oneLine(s) { return String(s || "").replace(/\s*\r?\n\s*/g, " ").trim(); }

  /*
   * kind の項目 it を、規則に沿ったテキストにする。mode: "kp" | "pl"。
   * opts.stats は神話生物の creatureStats（無ければ平均）。
   */
  function scenarioText(kind, it, mode, opts) {
    opts = opts || {};
    var k = libKindOf(kind);
    var head = "【" + k.label + "】" + it.name + (it.edition ? "（" + (it.edition === "7e" ? "7版" : "6版") + "）" : "");
    var lines = [head];
    function add(s) { if (s && String(s).trim()) lines.push(s); }
    var pl = mode === "pl";
    if (k.key === "weapon") {
      add(joinParts([["技能", it.skill], ["成功率", it.chance], ["ダメージ", it.damage], ["射程", it.range], ["回数", it.rof], ["装弾数", it.ammo], ["耐久力", it.durability], ["故障", it.malfunction]]));
      add(joinParts([["価格", it.price], ["年代", it.era]]));
    } else if (k.key === "creature") {
      if (pl) {
        add(oneLine(it.public));
        if (it.sanLoss) add("正気度ロール（" + it.sanLoss + "）");
      } else {
        var st = opts.stats || creatureStats(it, "avg");
        var ab = LIB_STATS.filter(function (s) { return st.values[s] !== undefined; }).map(function (s) { return s + " " + st.values[s]; }).join(" ");
        if (ab) add(ab + "（" + (opts.rolled ? "ロール値" : "平均値") + "）");
        var d = st.derived;
        add(joinParts([["HP", d.HP], ["MP", d.MP], ["DB", d.DB], [it.edition === "7e" ? "ビルド" : "", it.edition === "7e" ? d.Build : null], ["MOV", it.mov], ["装甲", oneLine(it.armor)]]));
        var atk = String(it.attacks || "").split(/\r?\n/).map(parseAttackLine).filter(Boolean).map(function (a) {
          var inner = [a.damage, a.note].filter(Boolean).join("、");
          return a.name + (typeof a.chance === "number" ? " " + a.chance + "%" : "") + (inner ? "（" + inner + "）" : "");
        }).join("、");
        add(atk ? "攻撃：" + atk : "");
        add(joinParts([["正気度喪失", it.sanLoss]]));
        add(it.abilities ? "特殊能力：" + oneLine(it.abilities) : "");
        add(it.spells ? "呪文：" + oneLine(it.spells) : "");
      }
    } else if (k.key === "spell") {
      add(joinParts([["コスト", it.cost], ["詠唱", it.castTime], ["持続", it.duration], ["範囲", it.range]]));
      var eff = pl ? (it.public || it.effect) : it.effect;
      add(eff ? "効果：" + oneLine(eff) : "");
    } else if (k.key === "artifact") {
      if (pl) {
        add(joinParts([["種類", it.category]]));
        add(oneLine(it.public));
      } else {
        add(joinParts([["種類", it.category], ["正気度喪失", it.sanLoss], ["クトゥルフ神話", it.mythos], ["研究", it.study], ["コスト", it.cost]]));
        add(it.effect ? "内容：" + oneLine(it.effect) : "");
        add(it.spells ? "呪文：" + oneLine(it.spells) : "");
      }
    }
    if (!pl && it.public && k.key !== "weapon") add("PL向け描写：" + oneLine(it.public));
    if (!pl && it.source) add("出典：" + oneLine(it.source));
    return lines.join("\n");
  }

  // 規則に照らした注意（保存は止めない）。[{ rule, text }]
  function lintLibraryEntry(kind, it) {
    var k = libKindOf(kind).key, out = [];
    function long(field, label) {
      var v = String(it[field] || "").trim();
      if (v.length > SUMMARY_LIMIT) out.push({ rule: "R5", text: label + "が" + v.length + "字（" + SUMMARY_LIMIT + "字以内に）" });
    }
    long("effect", k === "artifact" ? "内容" : "効果");
    long("abilities", "特殊能力");
    long("public", "PL向けの描写");
    var src = String(it.source || "").trim();
    if (!src) out.push({ rule: "R6", text: "出典が空" });
    else if (!/p\.|ｐ\.|ページ|頁|\d/i.test(src)) out.push({ rule: "R6", text: "出典にページがない" });
    if (k === "creature" && !Object.keys(it.stats || {}).length && !String(it.hp || "").trim()) out.push({ rule: "R4", text: "能力値もHPもない" });
    if (k === "weapon" && !String(it.damage || "").trim()) out.push({ rule: "R4", text: "ダメージが空" });
    if (k === "spell" && !String(it.cost || "").trim()) out.push({ rule: "R4", text: "コストが空" });
    var quotes = [it.effect, it.abilities, it.public, it.memo].join("\n").match(/「[^」]{41,}」/g);
    if (quotes) out.push({ rule: "R1", text: "「」の引用が40字を超えている（" + quotes.length + "か所）" });
    return out;
  }

  // 架空のサンプル（実在のルールブックのデータではない）
  var LIBRARY_SAMPLE = {
    weapons: [{
      id: "weapon-sample-gonaitan", name: "古びた護身刀（サンプル）", edition: "6e", tags: ["サンプル", "架空", "近接"],
      skill: "ナイフ", chance: "25", damage: "1D4+2+DB", range: "タッチ", rof: "1", ammo: "", durability: "15", malfunction: "", price: "—", era: "1920年代",
      source: "このツールの入力例（架空） p.1", memo: "登録の書き方の見本です。技能名は探索者の技能と同じ名前にすると、判定コマンドにその人の技能値が入ります。"
    }],
    artifacts: [{
      id: "artifact-sample-shiosai", name: "潮騒の手記（サンプル）", edition: "6e", tags: ["サンプル", "架空", "書物"],
      category: "書物", sanLoss: "1D3", mythos: "+2%", study: "2週間", cost: "",
      effect: "海辺の村の古老が書き残した手記。読み終えると「霧の呼び声（サンプル）」を学べる。", spells: "霧の呼び声（サンプル）",
      public: "潮で波打った革表紙のノート。海と霧のことが、震えた字で書き込まれている。",
      source: "このツールの入力例（架空） p.1", memo: "登録の書き方の見本です。"
    }],
    creatures: [{
      id: "creature-sample-kirihami", name: "霧喰み（サンプル）", aliases: ["きりはみ"], edition: "6e", tags: ["サンプル", "架空"],
      stats: { STR: "2D6+6", CON: "3D6", SIZ: "4D6", DEX: "3D6+3", INT: "2D6", POW: "3D6" },
      armor: "なし（霧の体。物理ダメージ半減）", mov: "8",
      attacks: "絡みつく霧 45% 1D6+DB\n吸い取る 30% 1D3 POWを1吸う",
      sanLoss: "0/1D6", abilities: "霧の中では見えにくい（目星 −20%）。", spells: "霧の呼び声（サンプル）",
      public: "灰色の霧が人の背丈ほどに固まり、湿った音を立てて這い寄ってくる。",
      source: "このツールの入力例（架空） p.1", memo: "登録の書き方の見本です。消して構いません。"
    }],
    spells: [{
      id: "spell-sample-kirinoyobigoe", name: "霧の呼び声（サンプル）", edition: "6e", tags: ["サンプル", "架空"],
      cost: "MP 3、正気度 1", castTime: "1ラウンド", duration: "10分", range: "半径30m",
      effect: "周囲に濃い霧を呼ぶ。視界による判定は −20%。", source: "このツールの入力例（架空） p.1", memo: "登録の書き方の見本です。"
    }]
  };

  /* ---------- choice ---------- */

  var CHOICE_FORBIDDEN = /[,，\[\]\r\n]/;

  // names: 表示名の配列。count: 選ぶ数。secret: S接頭辞。comment: 半角スペース区切りで後置。
  function choiceCommand(names, count, secret, comment) {
    names = (names || []).map(function (n) { return String(n || "").trim(); });
    if (!names.length) return { ok: false, error: "候補を1人以上選んでください。" };
    if (names.some(function (n) { return !n; })) return { ok: false, error: "名前が空の候補があります。" };
    var bad = names.filter(function (n) { return CHOICE_FORBIDDEN.test(n); });
    if (bad.length) return { ok: false, error: "「" + bad[0] + "」に , [ ] または改行が含まれるため、コマンドにできません。表示名を変えてください。" };
    count = Math.floor(Number(count) || 1);
    if (count < 1) return { ok: false, error: "選ぶ数は1以上にしてください。" };
    if (count > names.length) return { ok: false, error: "選ぶ数（" + count + "）が候補数（" + names.length + "）を超えています。" };
    comment = String(comment || "").replace(/[\r\n]+/g, " ").trim();
    var cmd = (secret ? "S" : "") + "choice" + (count > 1 ? count : "") + "[" + names.join(",") + "]";
    if (comment) cmd += " " + comment;
    return { ok: true, command: cmd };
  }

  /* ---------- ダイス表 ---------- */

  // 1行1項目。前後の空白を除き、空行は捨てる。重複は重みとして残す。
  function parseDiceTableLines(text) {
    return String(text || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  }

  function diceTableText(name, items) {
    if (!items.length) return "";
    var lines = [(String(name || "").trim() || "名称未設定"), "1D" + items.length];
    items.forEach(function (it, i) { lines.push((i + 1) + ":" + it); });
    return lines.join("\n");
  }

  /* ---------- 取込 ---------- */

  // 貼付テキストを1キャラずつに分ける。JSONオブジェクトが並んでいればそれぞれ、そうでなければ全体で1件。
  function splitImportChunks(text) {
    text = String(text || "").trim();
    if (!text) return [];
    if (text.charAt(0) !== "{" && text.charAt(0) !== "[") return [text];
    try {
      var parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.map(function (o) { return JSON.stringify(o); });
      return [text];
    } catch (e) { /* 連結されたJSONを走査 */ }
    var chunks = [], depth = 0, start = -1, inStr = false, esc = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === "\"") inStr = false;
        continue;
      }
      if (ch === "\"") { inStr = true; continue; }
      if (ch === "{") { if (depth === 0) start = i; depth++; }
      else if (ch === "}") { depth--; if (depth === 0 && start >= 0) { chunks.push(text.slice(start, i + 1)); start = -1; } }
    }
    return chunks.length ? chunks : [text];
  }

  /* ---------- 卓報告 ---------- */

  function tableEditionLabel(participants, chosen) {
    if (chosen === "6e") return "CoC";
    if (chosen === "7e") return "CoC7th";
    var eds = {};
    participants.forEach(function (p) { if (p.edition && p.edition !== "unknown") eds[p.edition] = true; });
    var keys = Object.keys(eds);
    if (keys.length === 1 && keys[0] === "7e") return "CoC7th";
    return "CoC";
  }

  // participants: [{ name, pl, ho, edition }]（PCのみ渡す）
  function reportText(opts) {
    var lines = [];
    lines.push(tableEditionLabel(opts.participants || [], opts.edition) + "「" + (opts.scenario || "") + "」");
    lines.push("KP：" + (opts.kp || ""));
    (opts.participants || []).forEach(function (p) {
      var s = (p.ho ? p.ho + " " : "") + (p.name || "");
      if (p.pl) s += "（" + p.pl + "）";
      lines.push(s);
    });
    if (opts.date) lines.push(opts.date);
    return lines.join("\n");
  }

  function reportSystemName(participants, chosen) {
    var label = tableEditionLabel(participants, chosen);
    return label === "CoC7th" ? "CoC 7版" : "CoC 6版";
  }

  // 卓報告ジェネレーターの pendingImport 形式（卓ログトラッカーと同じ）
  function reportPendingImport(opts, nowIso) {
    var date = opts.date || "";
    return {
      source: "coc-gm-session-monitor",
      version: "1.0",
      createdAt: nowIso,
      items: [{
        id: "report_import_" + Date.parse(nowIso),
        sourceLogId: "",
        reported: false,
        scenario: opts.scenario || "",
        system: reportSystemName(opts.participants || [], opts.edition),
        dates: date ? [date] : [],
        latestDate: date,
        sessionCount: 1,
        gm: opts.kp || "",
        players: (opts.participants || []).map(function (p) { return { pl: p.pl || "", pc: p.name || "", characterUrl: "" }; }),
        format: "",
        status: "",
        memo: "",
        links: [],
        hashtags: []
      }]
    };
  }

  function sessionLogTransfer(opts, nowIso) {
    return {
      type: "session-log",
      source: "coc-gm-session-monitor",
      sourceName: "CoC GMセッションモニター",
      target: opts.target,
      sessionName: opts.sessionName || "",
      text: opts.text || "",
      createdAt: nowIso
    };
  }

  /* ---------- チェックリスト ---------- */

  // 「質問 | A | B」→ 選択式。先頭が「# 」→ 見出し。
  function parseChecklistLine(line) {
    line = String(line || "").trim();
    if (!line) return null;
    if (/^[#＃]\s*/.test(line)) return { kind: "heading", text: line.replace(/^[#＃]\s*/, "") };
    var parts = line.split(/\s*[|｜]\s*/);
    if (parts.length >= 3 && parts[0]) {
      var opts = parts.slice(1).filter(Boolean);
      if (opts.length >= 2) return { kind: "choice", text: parts[0], options: opts };
    }
    return { kind: "check", text: line };
  }

  function checklistProgress(items, perChar, charIds) {
    var done = 0, total = 0;
    items.forEach(function (it) {
      if (it.kind === "heading") return;
      if (perChar && charIds.length) {
        charIds.forEach(function (id) {
          total++;
          var v = it.byChar && it.byChar[id];
          if (it.kind === "choice" ? !!v : v === true) done++;
        });
      } else {
        total++;
        if (it.kind === "choice" ? !!it.value : it.value === true) done++;
      }
    });
    return { done: done, total: total };
  }

  var api = {
    LIB_STATS: LIB_STATS,
    SCENARIO_TEXT_RULES: SCENARIO_TEXT_RULES,
    scenarioText: scenarioText,
    lintLibraryEntry: lintLibraryEntry,
    LIB_KINDS: LIB_KINDS,
    libKindOf: libKindOf,
    emptyLibrary: emptyLibrary,
    findSkillValue: findSkillValue,
    weaponLines: weaponLines,
    LIBRARY_FORMAT: LIBRARY_FORMAT,
    LIBRARY_SAMPLE: LIBRARY_SAMPLE,
    parseDiceFormula: parseDiceFormula,
    damageBonus: damageBonus,
    investigatorMoveBuild: investigatorMoveBuild,
    creatureStats: creatureStats,
    parseAttackLine: parseAttackLine,
    damageCommand: damageCommand,
    parseSanLoss: parseSanLoss,
    sanCheckLines: sanCheckLines,
    sanAnnounce: sanAnnounce,
    weaponPalette: weaponPalette,
    weaponDamageRolls: weaponDamageRolls,
    weaponStatusText: weaponStatusText,
    creaturePaletteMemo: creaturePaletteMemo,
    joinPalette: joinPalette,
    creatureKoma: creatureKoma,
    pieceNames: pieceNames,
    komaToEditable: komaToEditable,
    komaFromEditable: komaFromEditable,
    normalizeLibraryEntry: normalizeLibraryEntry,
    parseLibraryImport: parseLibraryImport,
    libraryExport: libraryExport,
    SUP_KINDS: SUP_KINDS,
    SUP_SAMPLE: SUP_SAMPLE,
    supKindOf: supKindOf,
    emptySupplements: emptySupplements,
    supCode: supCode,
    normalizeSupEntry: normalizeSupEntry,
    searchSupplements: searchSupplements,
    supText: supText,
    supExport: supExport,
    parseSupImport: parseSupImport,
    guessSupKind: guessSupKind,
    searchLibrary: searchLibrary,
    ABILITY_KEYS: ABILITY_KEYS,
    RENAMED_6E_TO_7E: RENAMED_6E_TO_7E,
    CATEGORY_LABELS: CATEGORY_LABELS,
    CATEGORY_ORDER: CATEGORY_ORDER,
    SKILL_TAGS: SKILL_TAGS,
    DEFAULT_RULES: DEFAULT_RULES,
    uid: uid,
    toNum: toNum,
    scaleStat: scaleStat,
    formatScaled: formatScaled,
    buildAbilityTable: buildAbilityTable,
    resolveLuck: resolveLuck,
    rulesOf: rulesOf,
    sanInfo: sanInfo,
    isTempInsanityDrop: isTempInsanityDrop,
    mpRatePerHour: mpRatePerHour,
    advanceMp: advanceMp,
    initialValue: initialValue,
    buildSkillTable: buildSkillTable,
    rollCommand: rollCommand,
    comboCommand: comboCommand,
    resistCommand: resistCommand,
    searchOccupations: searchOccupations,
    occSkillMatched: occSkillMatched,
    occDefaultFormulas: occDefaultFormulas,
    normalizeOccNote: normalizeOccNote,
    occupationText: occupationText,
    parseOccTexts: parseOccTexts,
    skillLookup: skillLookup,
    skillBaseText: skillBaseText,
    skillText: skillText,
    searchSkills: searchSkills,
    SKILL_CATEGORY_LABELS: SKILL_CATEGORY_LABELS,
    occSpecialtySlot: occSpecialtySlot,
    occFillSpecialty: occFillSpecialty,
    RULE_LABELS: RULE_LABELS,
    occupationOptions: occupationOptions,
    logNameKey: logNameKey,
    matchLogNames: matchLogNames,
    diceStats: diceStats,
    parseHex: parseHex,
    rgbToHsl: rgbToHsl,
    rgbToLab: rgbToLab,
    deltaE: deltaE,
    contrastRatio: contrastRatio,
    COLOR_FAMILIES: COLOR_FAMILIES,
    colorFamily: colorFamily,
    kanaFold: kanaFold,
    searchColors: searchColors,
    oklchToRgb: oklchToRgb,
    rgbToOklch: rgbToOklch,
    HARMONIES: HARMONIES,
    PALETTE_THEMES: PALETTE_THEMES,
    PALETTE_GROUPS: PALETTE_GROUPS,
    paletteRoles: paletteRoles,
    CURATED_MOODS: CURATED_MOODS,
    curatedMoods: curatedMoods,
    generateCuratedPalette: generateCuratedPalette,
    generatePalette: generatePalette,
    nearestColorName: nearestColorName,
    komaField: komaField,
    parseKoma: parseKoma,
    komaFromStored: komaFromStored,
    applyKomaState: applyKomaState,
    normalizeSearch: normalizeSearch,
    choiceCommand: choiceCommand,
    parseDiceTableLines: parseDiceTableLines,
    diceTableText: diceTableText,
    splitImportChunks: splitImportChunks,
    reportText: reportText,
    reportPendingImport: reportPendingImport,
    sessionLogTransfer: sessionLogTransfer,
    parseChecklistLine: parseChecklistLine,
    checklistProgress: checklistProgress
  };

  root.GMCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
