const growthDrawerControls = [
  ["howtoDrawer", "helpBtn", "howtoDrawerCloseBtn"],
  ["rulesDrawer", "rulesBtn", "rulesDrawerCloseBtn"],
  ["shortcutDrawer", "shortcutBtn", "shortcutDrawerCloseBtn"],
];

function closeGrowthDrawers(){
  const open = growthDrawerControls.find(([panelId]) => document.getElementById(panelId).classList.contains("open"));
  for (const [panelId, buttonId] of growthDrawerControls) {
    const panel = document.getElementById(panelId);
    panel.classList.remove("open");
    panel.hidden = true;
    document.getElementById(buttonId).setAttribute("aria-expanded", "false");
  }
  return open;
}

function toggleGrowthDrawer(panelId, buttonId){
  const update = closeGrowthDrawers();
  if (update?.[0] === panelId) return;
  const panel = document.getElementById(panelId);
  panel.hidden = false;
  panel.classList.add("open");
  document.getElementById(buttonId).setAttribute("aria-expanded", "true");
}

function enterScreenshotMode(){ document.body.classList.add("screenshot-mode"); }
function exitScreenshotMode(){ document.body.classList.remove("screenshot-mode"); }

function setRuleMode(mode){
  const input = document.querySelector(`input[name="ruleMode"][value="${mode}"]`);
  if (!input) return;
  input.checked = true;
  input.dispatchEvent(new Event("change", { bubbles:true }));
  if (typeof renderSummaryText === "function") renderSummaryText();
}

function isTypingInEditableField(){
  const active = document.activeElement;
  if (!active) return false;
  const tagName = active.tagName ? active.tagName.toLowerCase() : "";
  return tagName === "input" || tagName === "textarea" || tagName === "select" || active.isContentEditable;
}

function handleGlobalKeydown(event){
  const key = String(event.key || "").toLowerCase();
  const isCommand = event.ctrlKey || event.metaKey;
  const isCommandShift = isCommand && event.shiftKey;

  if (event.key === "Escape") {
    if (growthDrawerControls.some(([id]) => document.getElementById(id).classList.contains("open"))) {
      event.preventDefault();
      const [, buttonId] = closeGrowthDrawers();
      document.getElementById(buttonId).focus({ preventScroll:true });
      return;
    }
    if (document.body.classList.contains("screenshot-mode")) {
      event.preventDefault();
      exitScreenshotMode();
      return;
    }
  }

  if (isCommandShift && key === "o") {
    event.preventDefault();
    document.getElementById("fileInput")?.click();
    return;
  }

  if (isCommandShift && key === "i") {
    event.preventDefault();
    if (typeof toggleInputPanel === "function") toggleInputPanel();
    return;
  }

  if (isCommandShift && key === "s") {
    event.preventDefault();
    if (!document.body.hasAttribute("data-mobile-tool-layout")) toggleGrowthDrawer("shortcutDrawer", "shortcutBtn");
    return;
  }

  if (isCommandShift && key === "t") {
    event.preventDefault();
    if (typeof toggleTheme === "function") toggleTheme();
    return;
  }

  if (isCommandShift && key === "v") {
    event.preventDefault();
    document.body.classList.contains("screenshot-mode") ? exitScreenshotMode() : enterScreenshotMode();
    return;
  }

  if (isCommandShift && key === "c") {
    event.preventDefault();
    if (typeof copySummary === "function") copySummary();
    return;
  }

  if (isCommand && !event.shiftKey && event.key === "Backspace") {
    event.preventDefault();
    const confirmed = window.confirm(typeof t === "function" ? t("confirm.clear") : "入力内容と抽出結果をクリアします。よろしいですか？");
    if (confirmed && typeof clearAll === "function") clearAll();
    return;
  }

  if (isCommand && !event.shiftKey && ["1", "2", "3", "4"].includes(key) && !isTypingInEditableField()) {
    event.preventDefault();
    const modes = {
      "1": "rulebook",
      "2": "critFumble",
      "3": "both",
      "4": "bothPrime"
    };
    setRuleMode(modes[key]);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  for (const [panelId, buttonId, closeId] of growthDrawerControls) {
    const button = document.getElementById(buttonId);
    button.addEventListener("click", () => toggleGrowthDrawer(panelId, buttonId));
    document.getElementById(closeId).addEventListener("click", () => {
      closeGrowthDrawers();
      button.focus({ preventScroll:true });
    });
  }
  matchMedia("(max-width: 900px)").addEventListener("change", closeGrowthDrawers);
  const header = window.WorkbenchHeader.init(document.querySelector(".workbench-header"),
    document.getElementById("helpHeaderActions"), document.getElementById("growthHeaderSecondary"));
  const syncHeaderLead = () => header.setLead([t("header.lead1"), t("header.lead2")]);
  document.addEventListener("languagechange", syncHeaderLead);
  syncHeaderLead();
});

document.addEventListener("keydown", handleGlobalKeydown);
