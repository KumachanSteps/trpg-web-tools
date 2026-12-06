/*
 * セッションログ解析（共通部品）— CoC成長チェッカー由来の解析
 * coc-growth-checker と coc-gm-session-monitor が使う。画面（DOM）には触らない。
 * 文言は setTranslator(fn) で差し替える（既定は日本語）。
 * 中身は coc-growth-checker/js/parser.js v2.72 の解析部分をそのまま移したもの。
 */
(function (root) {
  "use strict";

  let translator = null;
  function t(key, fallback, vars){
    return translator ? translator(key, fallback, vars) : fallback;
  }
  function setTranslator(fn){ translator = typeof fn === "function" ? fn : null; }

const EXCLUDED_TABS = ["雑談", "other", "info", "お祓い", "おはらい", "運試し"];
const MYTH_SKILL_PATTERN = /クトゥルフ\s*神話(?:技能)?|cthulhu\s*mythos/i;
const SAN_SKILL_PATTERN = /^(?:正気度ロール|正気度|正気度チェック|SAN|SANC|SANチェック|SAN値チェック)$/i;
// 「1d100 SAN減少」のように数字や日本語に挟まれた SAN も正気度のロールとして扱う（英字に挟まれた SANDY などは除く）
const SAN_TEXT_PATTERN = /(?:正気度ロール|正気度チェック|正気度|SAN値チェック|SANチェック|(?<![A-Za-z])SANC?(?![A-Za-z]))/i;
const LUCK_SKILL_PATTERN = /^(?:幸運|〈幸運〉|《幸運》|LUCK)$/i;
const PARAM_SKILL_PATTERN = /^(?:アイデア|知識|STR|CON|POW|DEX|APP|SIZ|INT|EDU)(?:[×xX*]\d+)?$/i;
const DICE_COMMAND_PATTERN = /(?<!\w)(?:S?CCB?\d*|S?CBRB?\d*|S?RESB|S?1?D100|D%|D％)(?!\w)/i;
// 技能名の括弧内にあるコロンは話者の区切りにしない。コマンドの前に x4 などが付くこともある。
const NAMED_ROLL_PATTERN = new RegExp(`^((?:[^【〈《]|【[^】]*】|〈[^〉]*〉|《[^》]*》)+?)[:：]\\s*(?=(?:[x×]\\s*\\d+\\s+)?${DICE_COMMAND_PATTERN.source})`, "i");

function hasSupportedRollCommand(line){
  const text = String(line || "");
  if (!DICE_COMMAND_PATTERN.test(text)) return false;
  // Exclude bulk/raw dice such as 5D100. These are not skill checks and should not be growth candidates.
  const bulkD100 = text.match(/(^|[^\w])(\d{1,2})\s*[dDＤｄ]\s*100\b/);
  if (bulkD100 && Number(bulkD100[2]) !== 1) return false;
  return true;
}

function cleanLine(value){
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/[：]/g, ":")
    .replace(/[＜]/g, "<")
    .replace(/[＝]/g, "=")
    .replace(/[（]/g, "(")
    .replace(/[）]/g, ")")
    .replace(/[＞]/g, ">")
    .replace(/[［]/g, "[")
    .replace(/[］]/g, "]")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtml(value){
  const textarea = document.createElement("textarea");
  textarea.innerHTML = String(value || "");
  return textarea.value;
}

function normalizeEscapedNewlines(value){
  let text = String(value ?? "");
  if (!text) return "";

  // Session logs may be transferred through localStorage/sessionStorage as JSON strings.
  // Repeated tool-to-tool transfers can leave literal escaped newlines such as \n, \\n, or \\r\\n.
  // Normalize any run of backslashes before r/n into real line breaks, and repeat a few times
  // so already-double-escaped strings are safely restored without accumulating artifacts.
  for (let i = 0; i < 4; i += 1) {
    const next = text
      .replace(/\\+r\\+n/g, "\n")
      .replace(/\\+n/g, "\n")
      .replace(/\\+r/g, "\n")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n");
    if (next === text) break;
    text = next;
  }

  return text.replace(/\n{4,}/g, "\n\n\n");
}

function prepareText(raw){
  const source = normalizeEscapedNewlines(raw);
  if (!looksLikeHtml(source)) return source;
  if (typeof DOMParser === "undefined") return source;
  const doc = new DOMParser().parseFromString(source, "text/html");
  if (!doc.body) return source;
  const lines = extractHtmlLogLines(doc);
  return lines.length ? lines.join("\n") : decodeHtml(doc.body.innerText || doc.body.textContent || source);
}

function looksLikeHtml(value){
  const source = String(value || "").toLowerCase();
  return ["<html", "<body", "<p", "<span", "<div", "<br", "<li", "<tr", "&lt;"].some(token => source.includes(token));
}

function extractHtmlLogLines(doc){
  const selectors = ["p", "li", "tr", "div.MuiListItemText-root", "div[class*='message']"];
  for (const selector of selectors) {
    const lines = Array.from(doc.body.querySelectorAll(selector))
      .map(extractHtmlLogLine)
      .filter(Boolean);
    if (lines.some(line => DICE_COMMAND_PATTERN.test(line))) return lines;
  }
  return (doc.body.innerText || doc.body.textContent || "")
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);
}

function extractHtmlLogLine(node){
  const spans = Array.from(node.querySelectorAll("span"))
    .map(span => cleanLine(decodeHtml(span.textContent || "")))
    .filter(Boolean);
  if (spans.length >= 3 && /^\[[^\]]+\]$/.test(spans[0])) {
    return `${spans[0]} ${spans[1]}: ${spans.slice(2).join(" ")}`;
  }
  return cleanLine(decodeHtml(node.textContent || ""));
}

function shouldDropLine(line){
  if (!line) return true;
  const tab = line.match(/^\[([^\]]+)\]/)?.[1]?.trim().toLowerCase() || "";
  if (tab && EXCLUDED_TABS.some(item => tab.includes(item.toLowerCase()))) return true;
  if (/^(ルール説明|【?7版ルール|◆7版ルール)/.test(line)) return true;
  return false;
}

function parseRolls(raw){
  const text = prepareText(raw);
  const lines = text.split(/\r?\n/).map(cleanLine).filter(Boolean).filter(line => !shouldDropLine(line));
  const rolls = [];
  let currentCharacter = "";

  lines.forEach((line, index) => {
    const { character, rollText } = splitRollLine(line);
    if (!hasSupportedRollCommand(rollText)) return;
    if (character) currentCharacter = character;
    const parsedCharacter = character || currentCharacter || t("common.unknown", "不明");
    const skill = normalizeSkillName(extractSkillName(rollText));
    const lineTarget = extractTargetNumber(rollText);
    // 「x4 CCB<=… #1 (1D100<=15) > 83 > 失敗 #2 …」のような繰り返しロールは、#n ごとに目標値・出目・結果を読む
    const segments = splitRepeatSegments(rollText);
    const parts = [];
    segments.forEach(seg => {
      const segTarget = segments.length > 1 ? (extractTargetNumber(seg) ?? lineTarget) : lineTarget;
      extractRollValues(seg).forEach(value => parts.push({ value, target: segTarget, text: seg }));
    });
    parts.forEach(({ value, target, text: segText }, i) => {
      rolls.push({
        id: `${index + 1}-${i}`,
        character: parsedCharacter,
        skill,
        target,
        value,
        classification: classifyRoll(value, target, segText),
        line: normalizeOutputLine(line),
        lineNo: index + 1,
        isMyth: MYTH_SKILL_PATTERN.test(skill),
        isSan: isSanSkill(skill, rollText),
        isLuck: LUCK_SKILL_PATTERN.test(skill),
        isParam: isParamSkill(skill),
      });
    });
  });

  return rolls;
}

function normalizeOutputLine(line){
  return cleanLine(line).replace(/\s*>\s*/g, " > ");
}

function splitRollLine(line){
  const noTab = String(line || "").replace(/^\[[^\]]+\]\s*/, "").trim();
  const prefix = noTab.match(NAMED_ROLL_PATTERN);
  if (!prefix) return { character: "", rollText: noTab };
  const name = prefix[1].replace(/[\[\]【】「」『』]/g, "").trim();
  const character = name.length <= 80 && !/^(system|info|ルール|メモ)$/i.test(name) ? name : "";
  return { character, rollText: noTab.slice(prefix[0].length) };
}

function extractCharacterName(line){
  return splitRollLine(line).character;
}

function findDiceIndex(text){
  const match = String(text || "").match(DICE_COMMAND_PATTERN);
  return match ? match.index : -1;
}

function extractSkillName(line){
  const text = String(line || "");
  const brackets = [...text.matchAll(/【([^】]+)】|〈([^〉]+)〉|《([^》]+)》/g)]
    .map(match => match[1] || match[2] || match[3])
    .filter(Boolean);
  if (brackets.length) return brackets[brackets.length - 1];
  if (/アイデア/i.test(text)) return "アイデア";
  if (/知識|KNOWLEDGE|KNOW/i.test(text)) return "知識";
  if (/幸運|LUCK/i.test(text)) return "幸運";
  const ability = text.match(/\b(STR|CON|POW|DEX|APP|SIZ|INT|EDU)\b(?:\s*[×xX*]\s*\d+)?/i);
  if (ability) return ability[0].toUpperCase().replace(/\s+/g, "");
  return t("skill.unknown", "技能名不明");
}

function normalizeSkillName(skill){
  const normalized = String(skill || "")
    .replace(/[\[\]【】〈〉《》]/g, "")
    .replace(/[：:]/g, "：")
    .replace(/\s*：\s*/g, "：")
    .replace(/\s+/g, " ")
    .trim();

  return normalized || t("skill.unknown", "技能名不明");
}

// 目標値は補正を足した後の値を使う。ダイスボットが書く「(1D100<=15)」があればそれを、
// なければ「CCB<=5+10」の式を計算する（初期値5の技能に補正+10なら目標値15で、初期値成功ではない）
function extractTargetNumber(line){
  const afterDice = String(line || "").slice(Math.max(0, findDiceIndex(line)));
  const resolved = afterDice.match(/[(（]\s*1?D100\s*(?:<=|≦|=<)\s*(\d{1,3})\s*[)）]/i);
  let value = null;
  if (resolved) value = Number(resolved[1]);
  else {
    const match = afterDice.match(/(?:<=|≦|=<)\s*(\d{1,3}(?:\s*[+\-]\s*\d{1,3})*)/);
    if (!match) return null;
    value = match[1].replace(/\s+/g, "").match(/[+\-]?\d+/g).reduce((sum, n) => sum + Number(n), 0);
  }
  // 補正で100を超える目標値（80+30＝110 など）もそのまま残す
  return value >= 1 && value <= 999 ? value : null;
}

function splitRepeatSegments(line){
  const text = String(line || "");
  const marks = [...text.matchAll(/#\d+\s*[(（]/g)];
  if (marks.length < 2) return [text];
  return marks.map((m, i) => text.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : text.length));
}

function extractRollValues(line){
  const text = String(line || "");
  const values = [];
  const resultMarkers = /[>→]\s*(\d{1,3})(?!\s*[dDＤｄ])/g;
  let match;
  while ((match = resultMarkers.exec(text)) !== null) {
    const value = Number(match[1]);
    if (value >= 1 && value <= 100) values.push(value);
  }
  if (values.length) return [values[0]];
  const fallback = text.match(/(?:出目|roll|result)\D{0,8}(\d{1,3})/i) || text.match(/(?:1D100|D100)\s*(?:<=\s*\d+)?\D+(\d{1,3})/i);
  if (fallback) {
    const value = Number(fallback[1]);
    if (value >= 1 && value <= 100) return [value];
  }
  return [];
}

function classifyRoll(value, target, line){
  const text = String(line || "");
  const lower = text.toLowerCase();
  if (/決定的成功|クリティカル|critical/.test(text) || /\bcrit\b/.test(lower)) return "critical";
  if (/致命的失敗|ファンブル|fumble/.test(text)) return "fumble";
  if (/スペシャル|special/i.test(text)) return "success";
  if (/成功|success/i.test(text)) return "success";
  if (/失敗|failure|failed|fail/i.test(text)) return "fail";
  if (target !== null) return value <= target ? "success" : "fail";
  if (value <= 5) return "critical";
  if (value >= 96) return "fumble";
  return "normal";
}

function isSanSkill(skill, line){
  const normalizedSkill = String(skill || "")
    .replace(/[【】〈〉《》\[\]]/g, "")
    .replace(/\s+/g, "")
    .trim();

  const normalizedLine = String(line || "")
    .replace(/\s+/g, "")
    .trim();

  return SAN_SKILL_PATTERN.test(normalizedSkill) || SAN_TEXT_PATTERN.test(normalizedLine);
}

function isParamSkill(skill){
  const normalized = String(skill || "").toUpperCase().replace(/\s+/g, "").trim();
  if (/^(アイデア|知識)$/.test(skill)) return true;
  if (PARAM_SKILL_PATTERN.test(normalized)) return true;
  return false;
}

function isInitialSuccess(roll){
  return roll
    && roll.classification === "success"
    && roll.target !== null && roll.target !== undefined
    && Number.isFinite(Number(roll.target))
    && Number(roll.target) <= 5;
}

function getGrowthSortRank(item){
  const reason = String(item?.reason || "");

  if (reason === "critical") return 0;
  if (reason === "fumble") return 1;
  if (reason === "initial") return 2;
  return 3;
}

function sortGrowthCandidates(candidates){
  return [...candidates].sort((a, b) => {
    const characterCompare = String(a.character || "").localeCompare(String(b.character || ""), "ja");
    if (characterCompare !== 0) return characterCompare;

    const rankCompare = getGrowthSortRank(a) - getGrowthSortRank(b);
    if (rankCompare !== 0) return rankCompare;

    return (a.lineNo || 0) - (b.lineNo || 0);
  });
}

function sortSkillsByPriority(items){
  const firstBySkill = new Map();

  items.forEach((item, index) => {
    const skill = item.skill || t("skill.unknown", "技能名不明");
    const current = firstBySkill.get(skill);
    const candidate = {
      skill,
      rank: getGrowthSortRank(item),
      lineNo: item.lineNo || 0,
      index
    };

    if (
      !current
      || candidate.rank < current.rank
      || (candidate.rank === current.rank && candidate.lineNo < current.lineNo)
    ) {
      firstBySkill.set(skill, candidate);
    }
  });

  return [...firstBySkill.values()]
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      if (a.lineNo !== b.lineNo) return a.lineNo - b.lineNo;
      return a.index - b.index;
    })
    .map(item => item.skill);
}

function isEligibleForGrowth(roll, mode, successSeen, includeParamRolls){
  if (!roll || roll.isMyth || roll.isSan) return null;
  // 技能名も目標値もない素の 1D100（「1D100 > 97」など）は技能の判定ではないので、成長の候補にしない
  if (roll.target === null && roll.skill === t("skill.unknown", "技能名不明")) return null;

  if (roll.isLuck) {
    return roll.classification === "critical" && roll.value === 1
      ? { ...roll, skill:t("skill.powGrowth", "POW成長判定"), reason:"critical" }
      : null;
  }

  if (roll.isParam) {
    if (!includeParamRolls) return null;
    if (mode === "rulebook" || mode === "bothPrime") {
      return roll.classification === "critical" ? { ...roll, reason:"critical" } : null;
    }
    if (mode === "critFumble" || mode === "both") {
      if (roll.classification === "critical") return { ...roll, reason:"critical" };
      if (roll.classification === "fumble") return { ...roll, reason:"fumble" };
    }
    return null;
  }

  const successKey = `${roll.character}///${roll.skill}`;

  if (mode === "rulebook") {
    if (["success", "critical"].includes(roll.classification) && !successSeen.has(successKey)) {
      successSeen.add(successKey);
      return { ...roll, reason:"success" };
    }
    return null;
  }

  if (mode === "critFumble") {
    if (roll.classification === "critical") return { ...roll, reason:"critical" };
    if (roll.classification === "fumble") return { ...roll, reason:"fumble" };
    if (isInitialSuccess(roll)) return { ...roll, reason:"initial" };
    return null;
  }

  if (mode === "both") {
    if (roll.classification === "critical") return { ...roll, reason:"critical" };
    if (roll.classification === "fumble") return { ...roll, reason:"fumble" };
    if (isInitialSuccess(roll)) return { ...roll, reason:"initial" };
    if (roll.classification === "success" && !successSeen.has(successKey)) {
      successSeen.add(successKey);
      return { ...roll, reason:"success" };
    }
    return null;
  }

  if (mode === "bothPrime") {
    if (roll.classification === "critical") return { ...roll, reason:"critical" };
    if (isInitialSuccess(roll)) return { ...roll, reason:"initial" };
    if (roll.classification === "success" && !successSeen.has(successKey)) {
      successSeen.add(successKey);
      return { ...roll, reason:"success" };
    }
  }
  return null;
}

function buildGrowthCandidates(rolls, mode, includeParamRolls){
  mode = mode || "rulebook";
  includeParamRolls = Boolean(includeParamRolls);
  const successSeen = new Set();
  const candidates = [];
  rolls.forEach(roll => {
    const candidate = isEligibleForGrowth(roll, mode, successSeen, includeParamRolls);
    if (candidate) candidates.push(candidate);
  });
  return sortGrowthCandidates(candidates);
}

function countByCharacter(rolls){
  return rolls.reduce((acc, roll) => {
    acc[roll.character] = (acc[roll.character] || 0) + 1;
    return acc;
  }, {});
}

  const api = {
    setTranslator,
    EXCLUDED_TABS,
    MYTH_SKILL_PATTERN,
    SAN_SKILL_PATTERN,
    SAN_TEXT_PATTERN,
    LUCK_SKILL_PATTERN,
    PARAM_SKILL_PATTERN,
    DICE_COMMAND_PATTERN,
    hasSupportedRollCommand,
    cleanLine,
    decodeHtml,
    normalizeEscapedNewlines,
    prepareText,
    looksLikeHtml,
    extractHtmlLogLines,
    extractHtmlLogLine,
    shouldDropLine,
    parseRolls,
    normalizeOutputLine,
    extractCharacterName,
    findDiceIndex,
    extractSkillName,
    normalizeSkillName,
    extractTargetNumber,
    extractRollValues,
    classifyRoll,
    isSanSkill,
    isParamSkill,
    isInitialSuccess,
    getGrowthSortRank,
    sortGrowthCandidates,
    sortSkillsByPriority,
    isEligibleForGrowth,
    buildGrowthCandidates,
    countByCharacter,
  };

  root.TrpgSessionLog = root.TrpgSessionLog || {};
  root.TrpgSessionLog.growth = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
