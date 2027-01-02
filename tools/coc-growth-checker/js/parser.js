const THEME_STORAGE_KEY = "cocGrowthCheckerTheme";
const SESSION_LOG_TRANSFER_KEY = "trpg-web-tools:session-log-transfer:v1";
const DICE_ANALYST_IMPORT_KEY = "dice-stat-analyst:import-session-log:v1";
const DICE_ANALYST_URL = "https://kumachansteps.github.io/trpg-web-tools/tools/dice-stat-analyst/";
const SESSION_LOG_TRANSFER_KEYS = [
  "trpg-web-tools:session-log-transfer",
  "trpgWebTools.sessionLogTransfer",
  "session-log-transfer",
  "sessionLogTransfer",
  "coc-growth-checker:session-log",
  "cocGrowthChecker.sessionLog",
  "cocGrowthChecker.sessionLogTransfer",
  "dice-stat-analyst:session-log",
  "diceStatAnalyst.sessionLogTransfer",
  SESSION_LOG_TRANSFER_KEY,
  DICE_ANALYST_IMPORT_KEY,
  "dice-stat-analyst:import-session-log:v1",
  "coc-growth-checker:import-session-log:v1"
];

const state = {
  allRolls: [],
  visibleCharacters: new Set(),
  showCharacterControls: false,
  sessionName: "",
  hasAnalyzed: false,
  debounceTimer: null,
};

// 解析部分は shared/session-log/growth-parser.js（共通部品）へ移した。ここでは同じ名前で呼べるようにする。
const GrowthLog = window.TrpgSessionLog.growth;
GrowthLog.setTranslator((key, fallback, vars) => t(key, fallback, vars));
const {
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
  countByCharacter,
} = GrowthLog;

function buildGrowthCandidates(rolls){
  return GrowthLog.buildGrowthCandidates(rolls, getSelectedRuleMode(), Boolean($("includeParamRolls")?.checked));
}

function $(id){ return document.getElementById(id); }

function escapeHtml(value){
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


function clampNumber(value, min, max, fallback){
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function getSelectedRuleMode(){
  return document.querySelector('input[name="ruleMode"]:checked')?.value || "rulebook";
}

function getSelectedRuleLabel(){
  return t(`ruleLabel.${getSelectedRuleMode()}`, "基本ルルブ準拠");
}

function updateDynamicTexts(){
  const guide = $("summaryGuideText");
  const rule = getSelectedRuleLabel();
  if (guide) {
    guide.textContent = state.hasAnalyzed
      ? t("message.after", "現在は「{rule}」の設定でログを解析、成長判定が可能な技能を出力しました。\n他の出力ルールをご使用の場合は左のパネルからご希望の出力ルールをお選びください。", { rule })
      : t("message.before", "現在は「{rule}」の設定でログを解析、成長判定が可能な技能をリストします。\n他の出力ルールをご使用の場合は左のパネルからご希望の出力ルールをお選びください。", { rule });
  }

  const inputToggle = $("inputToggleBtn");
  if (inputToggle) {
    const collapsed = $("appLayout")?.classList.contains("input-collapsed");
    inputToggle.setAttribute("aria-label", t(collapsed ? "button.openInputPanel" : "button.collapseInputPanel"));
  }

  const themeToggle = $("themeBtn");
  if (themeToggle) {
    const isDark = document.body.classList.contains("dark");
    const label = t(isDark ? "theme.switchToLight" : "theme.switchToDark");
    themeToggle.setAttribute("aria-checked", String(isDark));
    themeToggle.setAttribute("aria-label", label);
    themeToggle.setAttribute("title", label);
  }
}


function getVisibleRolls(){
  return state.allRolls.filter(roll => state.visibleCharacters.has(roll.character));
}

function applyAutoVisibility(){
  const counts = countByCharacter(state.allRolls);
  const autoHideMax = clampNumber($("autoHideMaxRolls")?.value, 0, 999, 15);
  state.visibleCharacters = new Set(Object.entries(counts).filter(([, count]) => count > autoHideMax).map(([character]) => character));
  if (!state.visibleCharacters.size) Object.keys(counts).forEach(character => state.visibleCharacters.add(character));
}

function analyze(){
  clearTimeout(state.debounceTimer);
  const rawInput = $("rawInput");
  const originalRaw = rawInput?.value || "";
  const raw = normalizeEscapedNewlines(originalRaw);
  if (rawInput && raw !== originalRaw) rawInput.value = raw;
  state.allRolls = parseRolls(raw);
  state.hasAnalyzed = raw.trim().length > 0 || state.allRolls.length > 0;
  applyAutoVisibility();
  renderAll();
}

function renderAll(){
  renderCharacterControls();
  renderSummaryText();
  updateDynamicTexts();
}

function renderCharacterControls(){
  const controls = $("characterControls");
  const button = $("characterControlToggleBtn");
  if (!controls || !button) return;
  const counts = countByCharacter(state.allRolls);
  controls.classList.toggle("visible", state.showCharacterControls);
  const compact = Boolean(document.body.dataset.growthPanel);
  const labels = compact
    ? ["mobile.toolbar.showCharacters", "mobile.toolbar.hideCharacters"]
    : ["button.showCharacterControls", "button.hideCharacterControls"];
  button.textContent = t(labels[state.showCharacterControls ? 1 : 0]);
  button.setAttribute("aria-expanded", String(state.showCharacterControls));
  controls.innerHTML = Object.entries(counts).map(([character, count]) => {
    const checked = state.visibleCharacters.has(character) ? "checked" : "";
    return `<label class="character-toggle"><input type="checkbox" data-character="${escapeHtml(character)}" ${checked}>${escapeHtml(character)} <span class="note">${count}</span></label>`;
  }).join("");
  controls.querySelectorAll("input[data-character]").forEach(input => {
    input.addEventListener("change", event => {
      const character = event.currentTarget.getAttribute("data-character");
      if (event.currentTarget.checked) state.visibleCharacters.add(character);
      else state.visibleCharacters.delete(character);
      renderSummaryText();
    });
  });
}

function renderSummaryText(){
  const output = $("growthSummaryOutput");
  if (!output) return;
  const rule = getSelectedRuleLabel();
  const session = state.sessionName || t("message.sessionUnknown", "未読込");

  if (!state.hasAnalyzed) {
    output.value = t("message.empty", "[セッション名：未読込][選択ルール：{rule}]\n\nログを貼り付けるか、HTML / txtファイルを選択してください。", { rule });
    updateDynamicTexts();
    return;
  }

  const visibleRolls = getVisibleRolls();
  const candidates = buildGrowthCandidates(visibleRolls);
  if (!candidates.length) {
    output.value = t("message.noCandidates", "[セッション名：{session}][選択ルール：{rule}]\n\n表示対象の成長判定候補はありません。", { session, rule });
    updateDynamicTexts();
    return;
  }

  const grouped = candidates.reduce((acc, item) => {
    if (!acc[item.character]) acc[item.character] = [];
    acc[item.character].push(item);
    return acc;
  }, {});

  const lines = [t("output.header", "[セッション名：{session}][選択ルール：{rule}]", { session, rule }), ""];
  Object.entries(grouped).forEach(([character, items], groupIndex) => {
    const skills = sortSkillsByPriority(items);
    if (groupIndex > 0) lines.push("");
    lines.push(t("output.candidate", "【{character}】【成長判定候補：{skills}】", {
      character,
      skills: skills.join(t("output.skillSeparator", "、"))
    }));
    items.forEach(item => lines.push(item.line));
  });
  output.value = lines.join("\n");
  updateDynamicTexts();
}

function clearAll(){
  clearTimeout(state.debounceTimer);
  if ($("rawInput")) $("rawInput").value = "";
  if ($("fileInput")) $("fileInput").value = "";
  state.allRolls = [];
  state.visibleCharacters = new Set();
  state.sessionName = "";
  state.hasAnalyzed = false;
  state.showCharacterControls = false;
  renderAll();
}

function scheduleAnalyze(delay = 350){
  clearTimeout(state.debounceTimer);
  state.debounceTimer = setTimeout(() => analyze(), delay);
}

async function copySummary(){
  const output = $("growthSummaryOutput");
  output.select();
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(output.value);
      return true;
    }
  } catch {
    // The selected text can still be copied through the browser's fallback.
  }
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

function deleteSummary(){
  const output = $("growthSummaryOutput");
  if (output) output.value = "";
  $("growthFlowCopyStatus").textContent = "";
}

function toggleInputPanel(){
  if (document.body.dataset.growthPanel) {
    $("growthFlowInput").click();
    return;
  }
  const layout = $("appLayout");
  const button = $("inputToggleBtn");
  layout?.classList.toggle("input-collapsed");
  const collapsed = layout?.classList.contains("input-collapsed");
  if (button) button.textContent = collapsed ? "⇥" : "⇤";
}

function toggleTheme(){
  const isDark = document.body.classList.toggle("dark");
  localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  document.body.classList.toggle("is-dark", isDark);
  updateDynamicTexts();
}

function buildShareUrl(){
  const shareUrl = "https://kumachansteps.github.io/trpg-web-tools/tools/coc-growth-checker/";
  const text = "CoC 6版 / 7版 成長チェッカーv2で、セッションログから成長チェック候補を整理しました。\n#TRPG #クトゥルフ神話TRPG";
  const url = new URL("https://twitter.com/intent/tweet");
  url.searchParams.set("text", text);
  url.searchParams.set("url", shareUrl);
  return url.toString();
}

function openXShare(event){
  event?.preventDefault();
  window.open(buildShareUrl(), "_blank", "noopener,noreferrer");
}

function buildTransferPayload(){
  const raw = normalizeEscapedNewlines($("rawInput")?.value || "");
  return {
    type: "session-log",
    source: "coc-growth-checker",
    sourceName: "CoC 6版 / 7版 成長チェッカーv2",
    target: "dice-stat-analyst",
    sessionName: state.sessionName || (raw.trim() ? t("message.pastedLog", "貼り付けログ") : ""),
    logText: raw,
    createdAt: new Date().toISOString(),
  };
}

function saveSessionPayloadToStorage(payload){
  const serialized = JSON.stringify(payload);
  SESSION_LOG_TRANSFER_KEYS.forEach(key => {
    try { localStorage.setItem(key, serialized); } catch (error) { console.warn(`Could not write localStorage key: ${key}`, error); }
    try { sessionStorage.setItem(key, serialized); } catch (error) { console.warn(`Could not write sessionStorage key: ${key}`, error); }
  });
}

function saveSessionLogForDiceAnalyst(){
  const payload = buildTransferPayload();
  saveSessionPayloadToStorage(payload);
  return payload;
}

function openDiceAnalystWithCurrentLog(event){
  event?.preventDefault();
  const payload = saveSessionLogForDiceAnalyst();
  const link = event?.currentTarget;
  const url = new URL(link?.getAttribute("href") || DICE_ANALYST_URL, window.location.href);
  if (payload.logText.trim()) {
    url.searchParams.set("import", "session-log");
    url.searchParams.set("from", "coc-growth-checker");
    url.searchParams.set("transfer", "localStorage");
  }
  window.open(url.toString(), link?.target || "_self", link?.target === "_blank" ? "noopener,noreferrer" : undefined);
}

function parseTransferValue(value){
  if (!value) return null;
  const raw = String(value);
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") return { logText: parsed };
    if (parsed && typeof parsed === "object") return parsed;
  } catch (_) {
    return { logText: raw };
  }
  return null;
}

function extractLogTextFromPayload(payload){
  if (!payload || typeof payload !== "object") return "";
  const candidates = [
    payload.logText,
    payload.rawInput,
    payload.raw,
    payload.text,
    payload.sessionLog,
    payload.session_log,
    payload.log,
    payload.content,
    payload.data?.logText,
    payload.data?.rawInput,
    payload.data?.text,
    payload.data?.log,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && normalizeEscapedNewlines(candidate).trim()) return normalizeEscapedNewlines(candidate);
  }
  return "";
}

function readStoredSessionLogTransfer(){
  const stores = [];
  try { stores.push(localStorage); } catch (_) {}
  try { stores.push(sessionStorage); } catch (_) {}

  for (const key of SESSION_LOG_TRANSFER_KEYS) {
    for (const store of stores) {
      const payload = parseTransferValue(store.getItem(key));
      const logText = extractLogTextFromPayload(payload);
      if (logText.trim()) return { key, payload, logText };
    }
  }
  return null;
}

function shouldImportSessionLogFromUrl(){
  const params = new URLSearchParams(window.location.search);
  return params.get("import") === "session-log" && (params.get("transfer") === "localStorage" || params.has("transfer"));
}

function importSessionLogFromStorageIfRequested(){
  if (!shouldImportSessionLogFromUrl()) return false;
  const transfer = readStoredSessionLogTransfer();
  if (!transfer?.logText) return false;

  const rawInput = $("rawInput");
  if (!rawInput) return false;
  rawInput.value = normalizeEscapedNewlines(transfer.logText);
  state.sessionName = transfer.payload?.sessionName || transfer.payload?.fileName || transfer.payload?.sourceName || "転送ログ";
  analyze();
  return true;
}

function setupFileInput(){
  const fileInput = $("fileInput");
  if (!fileInput) return;
  fileInput.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    state.sessionName = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      if (fileInput.files?.[0] !== file) return;
      if ($("rawInput")) $("rawInput").value = normalizeEscapedNewlines(reader.result || "");
      analyze();
    };
    reader.readAsText(file, "UTF-8");
  });
}

function setupMobileFlow(){
  const mobile = matchMedia(`(max-width: ${document.body.dataset.mobileToolWidth}px)`);
  const input = $("growthFlowInput");
  const result = $("growthFlowResult");
  const action = $("growthFlowAction");
  const clear = $("clearBtn");
  const desktopActions = clear.parentElement;
  const inputHeader = document.querySelector(".input-panel-top");
  const copyStatus = $("growthFlowCopyStatus");
  const outputHeading = document.querySelector(".growth-output-head");
  const outputBody = outputHeading.parentElement;

  function showPanel(panel, moveFocus = true){
    const showingResult = panel === "result";
    document.body.dataset.growthPanel = panel;
    input.setAttribute("aria-pressed", String(!showingResult));
    result.setAttribute("aria-pressed", String(showingResult));
    copyStatus.textContent = "";
    if (!moveFocus) return;
    $(showingResult ? "outputPanelTitle" : "inputPanelTitle").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function syncLayout(){
    $("inputHelpDetails").open = !mobile.matches;
    $("summaryHelpDetails").open = !mobile.matches;
    if (mobile.matches) {
      inputHeader.append(clear);
      $("outputPanel").prepend(outputHeading);
      showPanel("input", false);
    } else {
      desktopActions.append(clear);
      outputBody.prepend(outputHeading);
      delete document.body.dataset.growthPanel;
    }
    renderCharacterControls();
  }

  input.addEventListener("click", () => showPanel("input"));
  result.addEventListener("click", () => showPanel("result"));
  action.addEventListener("click", async () => {
    if (document.body.dataset.growthPanel === "input") {
      analyze();
      showPanel("result");
      return;
    }

    const copied = await copySummary();
    if (document.body.dataset.growthPanel === "result") {
      copyStatus.textContent = t(copied ? "mobile.copied" : "mobile.copyFailed");
    }
  });
  mobile.addEventListener("change", syncLayout);
  syncLayout();
}

function setupEvents(){
  $("analyzeBtn")?.addEventListener("click", analyze);
  $("clearBtn")?.addEventListener("click", () => { if (window.confirm(t("confirm.clear"))) clearAll(); });
  $("rawInput")?.addEventListener("input", () => { state.sessionName = state.sessionName || t("message.pastedLog", "貼り付けログ"); scheduleAnalyze(); });
  $("autoHideMaxRolls")?.addEventListener("input", () => { applyAutoVisibility(); renderAll(); });
  $("includeParamRolls")?.addEventListener("change", renderSummaryText);
  document.querySelectorAll('input[name="ruleMode"]').forEach(input => input.addEventListener("change", renderSummaryText));
  $("copySummaryBtn")?.addEventListener("click", copySummary);
  $("deleteSummaryBtn")?.addEventListener("click", deleteSummary);
  $("inputToggleBtn")?.addEventListener("click", toggleInputPanel);
  $("characterControlToggleBtn")?.addEventListener("click", () => { state.showCharacterControls = !state.showCharacterControls; renderCharacterControls(); });
  $("summaryShotBtn")?.addEventListener("click", () => document.body.classList.add("screenshot-mode"));
  $("screenshotExitBtn")?.addEventListener("click", () => document.body.classList.remove("screenshot-mode"));
  $("themeBtn")?.addEventListener("click", toggleTheme);
  document.querySelectorAll("[data-language]").forEach(button => {
    button.addEventListener("click", () => setLanguage(button.dataset.language));
  });
  document.addEventListener("languagechange", renderAll);
  $("xShareBtn")?.addEventListener("click", openXShare);
  $("diceAnalystLink")?.addEventListener("click", openDiceAnalystWithCurrentLog);
  setupFileInput();
}

function init(){
  document.body.classList.remove("dark");
  localStorage.setItem(THEME_STORAGE_KEY, "light");
  setupEvents();
  setupMobileFlow();
  applyTranslations();
  const imported = importSessionLogFromStorageIfRequested();
  if (!imported) renderAll();
}

document.addEventListener("DOMContentLoaded", init);
