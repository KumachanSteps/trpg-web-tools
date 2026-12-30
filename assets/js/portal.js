const portalI18n = window.TRPG_PORTAL_I18N;
let tools = Array.isArray(portalI18n.tools) ? portalI18n.tools : [];
const statusMeta = portalI18n.statuses;

let currentCategory = "all";
let currentQuery = "";

const toolsGrid = document.getElementById("toolsGrid");
const searchInput = document.getElementById("searchInput");
const portalResults = document.getElementById("portalResults");
const categoryButtons = document.getElementById("categoryButtons");
const availableCount = document.getElementById("availableCount");
const productionCount = document.getElementById("productionCount");
const ideaCount = document.getElementById("ideaCount");
const modeToggle = document.getElementById("modeToggle");
const modeIcon = document.getElementById("modeIcon");
const modeText = document.getElementById("modeText");
const modeCurrent = document.getElementById("modeCurrent");
const twinkleStarsContainer = document.getElementById("twinkleStars");

const themeStorageKey = "trpgPortalThemeV2";
const motionStorageKey = "trpgPortalMotionStopped";
const devToolsStorageKey = "trpgPortalDevToolsDraftV1";
const toolsDataUrl = "./assets/data/tools.json";
const isDeveloperMode = document.body.dataset.portalMode === "developer";
const devSaveButton = document.getElementById("devSaveButton");
const devExportButton = document.getElementById("devExportButton");
const devResetButton = document.getElementById("devResetButton");

const twinkleStars = [
  { top: "8%", left: "12%", size: 3, delay: "0s", duration: "3.8s" },
  { top: "14%", left: "28%", size: 2, delay: "1.2s", duration: "4.6s" },
  { top: "10%", left: "46%", size: 4, delay: "0.8s", duration: "5.2s" },
  { top: "18%", left: "64%", size: 3, delay: "2.4s", duration: "4.2s" },
  { top: "12%", left: "82%", size: 2, delay: "1.8s", duration: "5.4s" },
  { top: "26%", left: "18%", size: 2, delay: "0.4s", duration: "4.8s" },
  { top: "30%", left: "36%", size: 3, delay: "2.1s", duration: "3.9s" },
  { top: "24%", left: "58%", size: 2, delay: "1.1s", duration: "5.8s" },
  { top: "34%", left: "76%", size: 4, delay: "3s", duration: "4.4s" },
  { top: "42%", left: "10%", size: 2, delay: "2.7s", duration: "5.1s" },
  { top: "46%", left: "30%", size: 3, delay: "0.9s", duration: "4.7s" },
  { top: "40%", left: "52%", size: 2, delay: "1.7s", duration: "5.5s" },
  { top: "52%", left: "70%", size: 3, delay: "2.9s", duration: "4.3s" },
  { top: "60%", left: "22%", size: 2, delay: "1.4s", duration: "5.6s" },
  { top: "66%", left: "48%", size: 4, delay: "0.6s", duration: "4.1s" },
  { top: "72%", left: "84%", size: 3, delay: "2.2s", duration: "4.9s" },
];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getLanguage() {
  if (window.TRPGLanguage && typeof window.TRPGLanguage.getLanguage === "function") {
    return window.TRPGLanguage.getLanguage();
  }

  return portalI18n.defaultLanguage || "ja";
}

function t(path) {
  if (window.TRPGLanguage && typeof window.TRPGLanguage.t === "function") {
    return window.TRPGLanguage.t(path);
  }

  return path;
}

function getLocalizedValue(value) {
  const language = getLanguage();

  if (window.TRPGLanguage && typeof window.TRPGLanguage.getLocalizedValue === "function") {
    return window.TRPGLanguage.getLocalizedValue(value, language);
  }

  if (value && typeof value === "object") {
    return value[language] || value.ja || value.en || "";
  }

  return value || "";
}

async function loadToolsData() {
  try {
    const response = await fetch(toolsDataUrl, { cache: "no-store" });

    if (!response.ok) {
      throw new Error(`Failed to load ${toolsDataUrl}: ${response.status}`);
    }

    tools = await response.json();
  } catch (error) {
    console.warn(error);
    tools = Array.isArray(portalI18n.tools) ? portalI18n.tools : [];
  }

  if (isDeveloperMode) {
    loadDeveloperDraft();
  }
}

function mergeDeveloperDraft(baseTools, draftTools) {
  const baseById = new Map(baseTools.map((tool) => [tool.id, tool]));
  const draftById = new Map(draftTools.map((tool) => [tool.id, tool]));
  const mergedTools = [];
  const usedIds = new Set();

  baseTools.forEach((baseTool) => {
    if (!draftById.has(baseTool.id)) {
      mergedTools.push(baseTool);
      usedIds.add(baseTool.id);
    }
  });

  draftTools.forEach((draftTool) => {
    const baseTool = baseById.get(draftTool.id);

    if (!baseTool || usedIds.has(draftTool.id)) {
      return;
    }

    mergedTools.push({ ...baseTool, ...draftTool });
    usedIds.add(draftTool.id);
  });

  return mergedTools;
}

function loadDeveloperDraft() {
  try {
    const savedDraft = localStorage.getItem(devToolsStorageKey);

    if (!savedDraft) {
      return;
    }

    const draftTools = JSON.parse(savedDraft);

    if (Array.isArray(draftTools)) {
      tools = mergeDeveloperDraft(tools, draftTools);
      saveDeveloperDraft();
    }
  } catch (error) {
    console.warn("Failed to load developer tools draft", error);
  }
}

function saveDeveloperDraft() {
  if (!isDeveloperMode) {
    return;
  }

  localStorage.setItem(devToolsStorageKey, JSON.stringify(tools, null, 2));
}

function downloadDeveloperToolsJson() {
  const json = JSON.stringify(tools, null, 2) + "\n";
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "tools.json";
  link.click();
  URL.revokeObjectURL(url);
}

function createTwinkleStars() {
  if (!twinkleStarsContainer || twinkleStarsContainer.dataset.ready === "true") {
    return;
  }

  twinkleStars.forEach((star) => {
    const element = document.createElement("span");
    element.className = "twinkle-star";
    element.style.top = star.top;
    element.style.left = star.left;
    element.style.width = `${star.size}px`;
    element.style.height = `${star.size}px`;
    element.style.animationDelay = star.delay;
    element.style.animationDuration = star.duration;
    twinkleStarsContainer.appendChild(element);
  });

  twinkleStarsContainer.dataset.ready = "true";
}

function updateDeveloperChrome() {
  if (!isDeveloperMode) {
    return;
  }

  document.title = t("dev.pageTitle");
}

function updateStatusCounts() {
  const counts = tools.reduce((acc, tool) => {
    acc[tool.status] = (acc[tool.status] || 0) + 1;
    return acc;
  }, {});

  availableCount.textContent = counts.available || 0;
  productionCount.textContent = counts.production || 0;
  ideaCount.textContent = counts.idea || 0;
}

function isDevTool(tool) {
  return tool.status === "idea" || Boolean(tool.devHref) || Boolean(tool.devStage);
}

function getToolHref(tool) {
  if (isDeveloperMode && tool.devHref) {
    return tool.devHref;
  }

  return tool.href || "";
}

function getDevStageLabel(stage) {
  return stage ? t(`dev.stages.${stage}`) : "";
}

function getFilteredTools() {
  const normalizedQuery = currentQuery.trim().toLowerCase();

  return tools.filter((tool) => {
    const badges = Array.isArray(tool.badges) ? tool.badges : [];
    const legacyKeywords = Array.isArray(tool.legacyKeywords) ? tool.legacyKeywords : [];
    const matchesCategory =
      currentCategory === "all" ||
      (currentCategory === "devOnly" && isDeveloperMode && isDevTool(tool)) ||
      badges.includes(currentCategory);

    const searchableText = [
      getLocalizedValue(tool.name),
      getLocalizedValue(tool.description),
      getLocalizedValue(tool.gridDescription),
      tool.gridDetail?.[getLanguage()],
      getLocalizedValue(tool.devNote),
      getDevStageLabel(tool.devStage),
      ...badges.map((badge) => t(`categories.${badge}`)),
      ...legacyKeywords,
      t(`status.${tool.status}`),
      tool.id,
      tool.category,
      tool.status,
      tool.devStage,
    ]
      .join(" ")
      .toLowerCase();

    const matchesQuery =
      !normalizedQuery || searchableText.includes(normalizedQuery);

    return matchesCategory && matchesQuery;
  });
}

function updateToolById(toolId, updater) {
  const toolIndex = tools.findIndex((tool) => tool.id === toolId);

  if (toolIndex === -1) {
    return;
  }

  tools[toolIndex] = updater({ ...tools[toolIndex] });
  saveDeveloperDraft();
  updateStatusCounts();
  renderTools();
}

function createDeveloperEditor(tool) {
  if (!isDeveloperMode) {
    return "";
  }

  const statusOptions = ["available", "production", "preparing", "idea"]
    .map((status) => `<option value="${escapeHtml(status)}" ${tool.status === status ? "selected" : ""}>${escapeHtml(t(`status.${status}`))}</option>`)
    .join("");
  const stageOptions = ["concept", "mockup", "prototype", "testing"]
    .map((stage) => `<option value="${escapeHtml(stage)}" ${tool.devStage === stage ? "selected" : ""}>${escapeHtml(getDevStageLabel(stage))}</option>`)
    .join("");
  const devNote = getLocalizedValue(tool.devNote);

  return `
    <div class="dev-editor" data-dev-editor="${escapeHtml(tool.id)}">
      <label>
        <span>Status</span>
        <select data-dev-field="status">
          ${statusOptions}
        </select>
      </label>
      <label>
        <span>${escapeHtml(t("dev.stageLabel"))}</span>
        <select data-dev-field="devStage">
          ${stageOptions}
        </select>
      </label>
      <label class="dev-editor-note">
        <span>${escapeHtml(t("dev.memoLabel"))}</span>
        <textarea data-dev-field="devNote" rows="3">${escapeHtml(devNote)}</textarea>
      </label>
    </div>
  `;
}

const orbitalToolIconIds = new Set([
  "curio",
  "indoor-map-maker",
  "text-apng-maker",
  "haikei-motion-maker",
  "coc-growth-checker",
  "dice-stat-analyst",
  "session-report-generator",
  "chat-palette-formatter",
  "chara-sabun-kanri-tool",
  "gm-charashi-viewer",
  "npc-data-reader",
  "session-log-tool",
  "charamemo-generator",
  "trpg-hashtag-searcher",
  "trpg-three-skills-calculator",
  "three-skills-occupation-filter",
]);

function createToolCard(tool, index) {
  if (tool.isPlaceholder) {
    const placeholderCard = document.createElement("div");
    placeholderCard.className = "tool-card tool-card-placeholder";
    placeholderCard.setAttribute("aria-hidden", "true");
    placeholderCard.dataset.toolId = tool.id;
    return placeholderCard;
  }

  const meta = statusMeta[tool.status] || statusMeta.idea;
  const effectiveHref = getToolHref(tool);
  const isDisabled = !effectiveHref || (!isDeveloperMode && tool.status === "idea");
  const isDevelopment = tool.status === "production";
  const hasDevelopmentPreview = isDevelopment && !isDisabled;
  const tagName = isDeveloperMode || isDisabled ? "article" : "a";

  const toolName = getLocalizedValue(tool.name);
  const toolDescription = getLocalizedValue(tool.description);
  const usesOrbitalCards = document.body.classList.contains("portal-orbital");
  const example = usesOrbitalCards && tagName === "a" && tool.preview ? tool.example : null;
  const examplePurpose = getLocalizedValue(example?.purpose);
  const legacyPreview = example ? "" : tool.preview;
  const gridDescription = usesOrbitalCards ? getLocalizedValue(tool.gridDescription) : "";
  const gridDetail = usesOrbitalCards ? tool.gridDetail?.[getLanguage()] : "";
  const badges = Array.isArray(tool.badges) ? tool.badges : [];
  const statusLabel = t(`status.${tool.status}`);
  const developmentPreviewText = t("toolAction.developmentPreview");
  const devStageLabel = isDeveloperMode ? getDevStageLabel(tool.devStage) : "";
  const devNote = isDeveloperMode ? getLocalizedValue(tool.devNote) : "";

  const card = document.createElement(tagName);
  card.className = [
    "tool-card",
    `tool-card-status-${tool.status}`,
    isDisabled ? "is-disabled" : "",
    isDevelopment ? "is-development" : "",
    isDeveloperMode ? "is-dev-editable" : "",
    legacyPreview ? "has-preview" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (!usesOrbitalCards) {
    card.style.animationDelay = `${index * 0.045}s`;
  }
  card.dataset.toolId = tool.id;

  const hasOrbitalIcon = usesOrbitalCards && orbitalToolIconIds.has(tool.id);
  if (hasOrbitalIcon) {
    const dawnIcon = new URL(`./assets/icons/Dawn/${tool.id}.svg`, document.baseURI);
    const deepIcon = new URL(`./assets/icons/DeepSpace/${tool.id}.svg`, document.baseURI);
    card.style.setProperty("--orb-icon-dawn", `url("${dawnIcon.href}")`);
    card.style.setProperty("--orb-icon-deep", `url("${deepIcon.href}")`);

    const seed = [...tool.id].reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0);
    const sparklePeriod = 12 + (seed % 121) / 10;
    const sparklePhase = ((seed >>> 10) % 100) / 100;
    card.style.setProperty("--orb-sparkle-period", `${sparklePeriod}s`);
    card.style.setProperty("--orb-sparkle-offset", `${-sparklePeriod * sparklePhase}s`);
  }

  if (isDeveloperMode) {
    card.draggable = true;
  }

  if (hasDevelopmentPreview) {
    card.setAttribute("data-hover-message", developmentPreviewText);
  }

  if (!isDisabled && tagName === "a") {
    card.href = effectiveHref;
    card.target = "_blank";
    card.rel = "noopener noreferrer";
    card.setAttribute("aria-label", `${t("toolAction.open")} ${toolName}`);
  } else if (!isDisabled) {
    card.setAttribute("aria-label", `${t("toolAction.open")} ${toolName}`);
  } else {
    card.setAttribute("aria-label", `${toolName}, ${t("toolAction.comingSoon")}`);
  }

  card.innerHTML = `
    ${
      legacyPreview
        ? `<div class="tool-preview-popup" aria-hidden="true">
            <img src="${escapeHtml(legacyPreview)}" alt="" loading="lazy" />
          </div>`
        : ""
    }

    <div class="tool-card-top">
      <div class="tool-icon${hasOrbitalIcon ? " orbital-tool-icon" : ""}" aria-hidden="true">${hasOrbitalIcon ? "" : escapeHtml(tool.icon)}</div>
      <span class="status-badge ${escapeHtml(meta.className)}">
        <span aria-hidden="true">${escapeHtml(meta.icon)}</span>
        ${escapeHtml(statusLabel)}
      </span>
    </div>

    <div class="tool-badges" aria-label="${escapeHtml(t("categories.badgeLabel"))}">
      ${badges
        .filter((badge) => !usesOrbitalCards || tool.id !== "text-apng-maker" || badge !== "plSupport")
        .map((badge) => `<span class="tool-badge">${escapeHtml(t(`categories.${badge}`))}</span>`)
        .join("")}
    </div>
    <h2>${escapeHtml(toolName)}</h2>
    ${examplePurpose ? `<p class="tool-description tool-example-purpose">${escapeHtml(examplePurpose)}</p>` : `
      ${gridDescription ? `<p class="tool-description orb-grid-description">
        <span class="orb-grid-summary">${escapeHtml(gridDescription)}</span>
        ${gridDetail ? `<span class="orb-grid-detail">${escapeHtml(gridDetail)}</span>` : ""}
      </p>` : ""}
      <p class="tool-description">${escapeHtml(toolDescription)}</p>
    `}

    ${
      isDeveloperMode && (devStageLabel || devNote)
        ? `<div class="dev-tool-meta">
            ${devStageLabel ? `<span class="dev-stage-pill">${escapeHtml(t("dev.stageLabel"))}: ${escapeHtml(devStageLabel)}</span>` : ""}
            ${devNote ? `<p><strong>${escapeHtml(t("dev.memoLabel"))}:</strong> ${escapeHtml(devNote)}</p>` : ""}
          </div>`
        : ""
    }

    ${createDeveloperEditor(tool)}

    ${
      !isDisabled && isDeveloperMode
        ? `<a class="open-text" href="${escapeHtml(effectiveHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("toolAction.open"))}</a>`
        : `<div class="open-text">${isDisabled ? escapeHtml(t("toolAction.comingSoon")) : escapeHtml(t("toolAction.open"))}</div>`
    }

    ${
      hasDevelopmentPreview
        ? `<div class="tool-hover-message">${escapeHtml(developmentPreviewText)}</div>`
        : ""
    }
  `;

  if (!example) {
    return card;
  }

  const item = document.createElement("div");
  item.className = "tool-example-card";
  const actions = document.createElement("div");
  actions.className = "tool-example-actions";
  actions.dataset.obsUi = "portal";
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.obsRole = "link";
  button.dataset.toolExample = tool.id;
  button.textContent = t("example.open");
  button.setAttribute("aria-label", t("example.openFor").replace("{tool}", toolName));
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "toolExampleDialog");
  actions.append(button);
  item.append(card, actions);
  return item;
}

const expandedToolGroups = new Set();

function createToolStatusGroup(status, count, hasFilter) {
  const group = document.createElement("details");
  group.className = "tool-status-group";
  group.dataset.toolStatus = status;
  group.open = hasFilter || expandedToolGroups.has(status);

  const summary = document.createElement("summary");
  const label = document.createElement("span");
  label.textContent = t(`status.${status}`);
  const total = document.createElement("span");
  total.className = "tool-status-count";
  total.textContent = t("search.groupCount").replace("{count}", count);
  summary.append(label, total);

  const cards = document.createElement("div");
  cards.className = "tool-status-cards";
  group.append(summary, cards);
  if (!hasFilter) {
    group.addEventListener("toggle", () => {
      if (group.open) {
        expandedToolGroups.add(status);
      } else {
        expandedToolGroups.delete(status);
      }
    });
  }
  toolsGrid.append(group);
  return cards;
}

function renderTools() {
  const filteredTools = getFilteredTools();
  const hasFilter = Boolean(currentQuery.trim()) || currentCategory !== "all";
  if (portalResults) {
    const resultsLabel = hasFilter
      ? t("search.results").replace("{count}", filteredTools.length)
      : "";
    if (portalResults.textContent !== resultsLabel) {
      portalResults.textContent = resultsLabel;
    }
  }
  toolsGrid.innerHTML = "";

  if (filteredTools.length === 0) {
    const categoryLabel = t(`categories.${currentCategory}`);
    const clearCategory = t("empty.clearCategory").replace("{category}", categoryLabel);
    toolsGrid.innerHTML = `
      <div class="empty-state">
        <p class="empty-title">${escapeHtml(t("empty.title"))}</p>
        <p class="empty-text">${escapeHtml(t("empty.text"))}</p>
        ${portalResults && hasFilter ? `
          <div class="obs-empty-actions" data-obs-ui="portal">
            ${currentCategory !== "all" ? `<button type="button" data-obs-role="primary" data-reset-search="category">${escapeHtml(clearCategory)}</button>` : ""}
            <button type="button" data-obs-role="link" data-reset-search="all">${escapeHtml(t("empty.clearAll"))}</button>
          </div>
        ` : ""}
      </div>
    `;
    return;
  }

  // 公開中 → 公開準備中 → 開発中 → アイデア の順に並べ、状態が変わるところで行を改める
  const statusOrder = ["available", "preparing", "production", "idea"];
  const rank = (tool) => {
    const position = statusOrder.indexOf(tool.status);
    return position === -1 ? statusOrder.length : position;
  };
  const sortedTools = filteredTools
    .map((tool, order) => ({ tool, order }))
    .sort((a, b) => rank(a.tool) - rank(b.tool) || a.order - b.order)
    .map(({ tool }) => tool);

  let previousRank = null;
  let cardList = toolsGrid;
  sortedTools.forEach((tool, index) => {
    const currentRank = rank(tool);
    if (currentRank !== previousRank) {
      cardList = toolsGrid;
      if (portalResults && (tool.status === "production" || tool.status === "idea")) {
        const count = filteredTools.filter((entry) => entry.status === tool.status && !entry.isPlaceholder).length;
        cardList = createToolStatusGroup(tool.status, count, hasFilter);
      } else if (previousRank !== null) {
        const rowBreak = document.createElement("div");
        rowBreak.className = "tools-grid-break";
        rowBreak.setAttribute("aria-hidden", "true");
        toolsGrid.appendChild(rowBreak);
      }
    }
    previousRank = currentRank;
    cardList.appendChild(createToolCard(tool, index));
  });

  bindDeveloperEditors();
}

function positionPreviewPopup(card) {
  const popup = card.querySelector(".tool-preview-popup");

  if (!popup) {
    return;
  }

  popup.classList.remove("popup-align-left", "popup-align-right");

  const rect = card.getBoundingClientRect();
  const popupWidth = popup.offsetWidth || 320;
  const margin = 16;
  const cardCenter = rect.left + rect.width / 2;

  if (cardCenter - popupWidth / 2 < margin) {
    popup.classList.add("popup-align-left");
  } else if (cardCenter + popupWidth / 2 > window.innerWidth - margin) {
    popup.classList.add("popup-align-right");
  }
}

toolsGrid.addEventListener("mouseover", (event) => {
  const card = event.target.closest(".tool-card.has-preview");

  if (!card || card.contains(event.relatedTarget)) {
    return;
  }

  positionPreviewPopup(card);
});

function bindDeveloperEditors() {
  if (!isDeveloperMode) {
    return;
  }

  toolsGrid.querySelectorAll(".tool-card").forEach((card) => {
    card.addEventListener("dragstart", (event) => {
      event.dataTransfer.setData("text/plain", card.dataset.toolId);
      card.classList.add("is-dragging");
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("is-dragging");
    });

    card.addEventListener("dragover", (event) => {
      event.preventDefault();
      card.classList.add("is-drag-over");
    });

    card.addEventListener("dragleave", () => {
      card.classList.remove("is-drag-over");
    });

    card.addEventListener("drop", (event) => {
      event.preventDefault();
      card.classList.remove("is-drag-over");
      const sourceId = event.dataTransfer.getData("text/plain");
      const targetId = card.dataset.toolId;

      if (!sourceId || !targetId || sourceId === targetId) {
        return;
      }

      const sourceIndex = tools.findIndex((tool) => tool.id === sourceId);
      const targetIndex = tools.findIndex((tool) => tool.id === targetId);

      if (sourceIndex === -1 || targetIndex === -1) {
        return;
      }

      const [movedTool] = tools.splice(sourceIndex, 1);
      tools.splice(targetIndex, 0, movedTool);
      saveDeveloperDraft();
      renderTools();
    });
  });

  toolsGrid.querySelectorAll("[data-dev-editor]").forEach((editor) => {
    const toolId = editor.dataset.devEditor;

    editor.querySelectorAll("[data-dev-field]").forEach((field) => {
      field.addEventListener("change", () => {
        updateToolById(toolId, (tool) => {
          if (field.dataset.devField === "devNote") {
            tool.devNote = { ...(tool.devNote || {}), [getLanguage()]: field.value };
          } else {
            tool[field.dataset.devField] = field.value;
          }

          return tool;
        });
      });
    });
  });
}

function updateCategoryButtons() {
  const buttons = categoryButtons.querySelectorAll(".category-button");

  buttons.forEach((button) => {
    const isActive = button.dataset.category === currentCategory;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function applyMode(mode) {
  const isDawnMode = mode === "dawn";

  document.body.classList.toggle("theme-dawn", isDawnMode);

  if (!modeIcon.firstElementChild) {
    modeIcon.textContent = isDawnMode ? "☾" : "☀";
  }
  modeText.textContent = isDawnMode
    ? t("mode.switchToDeepSpace")
    : t("mode.switchToDawn");

  modeToggle.setAttribute(
    "aria-label",
    isDawnMode ? t("mode.ariaToDeepSpace") : t("mode.ariaToDawn")
  );

  if (modeCurrent) {
    const themeName = t(isDawnMode ? "mode.switchToDawn" : "mode.switchToDeepSpace");
    modeCurrent.textContent = t("mode.current").replace("{theme}", themeName);
  }
}

function getCurrentMode() {
  return document.body.classList.contains("theme-dawn") ? "dawn" : "deep-space";
}

function initMode() {
  let savedMode;
  try {
    savedMode = localStorage.getItem(themeStorageKey);
  } catch {
    // The portal can use its default until a theme is chosen on this page.
  }
  applyMode(savedMode === "deep-space" ? "deep-space" : "dawn");
}

function dismissOnBackdrop(dialog) {
  let pointerStartedOutside = false;
  const isBackdrop = (event) => {
    if (event.target !== dialog) {
      return false;
    }
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return event.clientX < left || event.clientX >= right ||
      event.clientY < top || event.clientY >= bottom;
  };

  dialog.addEventListener("pointerdown", (event) => {
    pointerStartedOutside = event.isPrimary && event.button === 0 && isBackdrop(event);
  });
  dialog.addEventListener("pointercancel", () => {
    pointerStartedOutside = false;
  });
  dialog.addEventListener("click", (event) => {
    const shouldClose = pointerStartedOutside && isBackdrop(event);
    pointerStartedOutside = false;
    if (shouldClose && dialog.open) {
      dialog.close();
    }
  });
}

function initPortalIntro() {
  const intro = document.getElementById("portalIntro");
  const infoButton = document.getElementById("portalInfoToggle");
  if (!intro || !infoButton) {
    return;
  }

  const seenKey = "trpgPortalIntroSeen";
  const shareButton = document.getElementById("portalShareButton");
  const shareUrl = document.getElementById("portalShareUrl");
  const shareStatus = document.getElementById("portalShareStatus");
  dismissOnBackdrop(intro);
  infoButton.addEventListener("click", () => intro.showModal());
  intro.addEventListener("click", (event) => {
    if (event.target.closest(".obs-intro-links a")) {
      intro.close();
    }
  });
  intro.addEventListener("close", () => {
    infoButton.focus({ preventScroll: true });
    shareUrl.hidden = true;
    shareStatus.textContent = "";
  });

  shareButton.addEventListener("click", async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(shareUrl.value);
      copied = true;
    } catch {
      // Offer a selectable URL when the clipboard is unavailable.
    }
    if (!intro.open) {
      return;
    }
    shareUrl.hidden = copied;
    shareStatus.textContent = t(copied ? "intro.copied" : "intro.copyManual");
    if (!copied) {
      shareUrl.focus();
      shareUrl.select();
    }
  });

  for (const storageName of ["localStorage", "sessionStorage"]) {
    try {
      if (window[storageName].getItem(seenKey) === "1") {
        return;
      }
    } catch {
      // Storage is optional for the first-visit guide.
    }
  }

  intro.showModal();
  for (const storageName of ["localStorage", "sessionStorage"]) {
    try {
      window[storageName].setItem(seenKey, "1");
      break;
    } catch {
      // Session storage can still prevent repeated prompts in this tab.
    }
  }
}

function initToolExamples() {
  const dialog = document.getElementById("toolExampleDialog");
  if (!dialog) {
    return;
  }

  const title = document.getElementById("toolExampleTitle");
  const kind = document.getElementById("toolExampleKind");
  const media = document.getElementById("toolExampleMedia");
  const error = document.getElementById("toolExampleError");
  const toolLink = document.getElementById("toolExampleLink");
  let opener;
  dismissOnBackdrop(dialog);

  toolsGrid.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-tool-example]");
    if (!button || dialog.open) {
      return;
    }

    const tool = tools.find((entry) => entry.id === button.dataset.toolExample);
    if (!tool?.example || !tool.preview) {
      return;
    }

    opener = button;
    title.textContent = getLocalizedValue(tool.name);
    kind.textContent = t(tool.example.kind === "output" ? "example.output" : "example.screen");
    toolLink.href = getToolHref(tool);
    error.hidden = true;
    const image = new Image(tool.example.width ?? 640, tool.example.height ?? 400);
    image.alt = getLocalizedValue(tool.example.alt);
    image.addEventListener("error", () => {
      if (image.isConnected) {
        image.remove();
        error.hidden = false;
      }
    }, { once: true });
    media.replaceChildren(image);
    image.src = tool.preview;
    dialog.showModal();
  });

  dialog.addEventListener("close", () => {
    if (dialog.open) {
      return;
    }
    media.replaceChildren();
    error.hidden = true;
    if (opener?.isConnected) {
      opener.focus({ preventScroll: true });
    } else {
      searchInput.focus({ preventScroll: true });
    }
  });
}

function initMobileHeader() {
  const header = document.getElementById("portalTopbar");
  if (!header) {
    return;
  }

  const mobile = window.matchMedia("(max-width: 680px)");
  const scrollThreshold = 8;
  let lastPosition = Math.max(0, window.scrollY);

  mobile.addEventListener("change", () => {
    lastPosition = Math.max(0, window.scrollY);
    header.classList.remove("is-scroll-hidden");
  });

  window.addEventListener("scroll", () => {
    if (!mobile.matches) {
      return;
    }

    const position = Math.max(0, window.scrollY);
    const difference = position - lastPosition;
    if (position > scrollThreshold && Math.abs(difference) < scrollThreshold) {
      return;
    }

    header.classList.toggle("is-scroll-hidden", position > scrollThreshold && difference > 0);
    lastPosition = position;
  }, { passive: true });
}

function initPortalView() {
  const controls = document.getElementById("portalViewButtons");
  if (!controls) {
    return;
  }

  const titleRow = controls.parentElement;
  const filterRow = categoryButtons.parentElement;
  const mobile = window.matchMedia("(max-width: 680px)");
  const placeControls = () => {
    const destination = mobile.matches ? titleRow : filterRow;
    if (controls.parentElement !== destination) {
      const focused = controls.contains(document.activeElement) ? document.activeElement : null;
      destination.append(controls);
      focused?.focus({ preventScroll: true });
    }
  };

  placeControls();
  mobile.addEventListener("change", placeControls);

  const storageKey = "obsOrbitalViewV1";
  const buttons = [...controls.querySelectorAll("button[data-view]")];
  const applyView = (view) => {
    toolsGrid.dataset.view = view;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === view)));
  };

  let savedView;
  try {
    savedView = localStorage.getItem(storageKey);
  } catch {
    // The current page can still switch views without storage.
  }
  applyView(savedView === "list" ? "list" : "grid");

  buttons.forEach((button) => button.addEventListener("click", () => {
    const view = button.dataset.view;
    if (view === toolsGrid.dataset.view) {
      return;
    }
    applyView(view);
    try {
      localStorage.setItem(storageKey, view);
    } catch {
      // Keep the selected view on this page.
    }
  }));
}

document.addEventListener("DOMContentLoaded", () => {
  initPortalIntro();
  initToolExamples();
  initMobileHeader();
  initPortalView();
});

let composingSearch = false;

function updateSearchQuery() {
  if (searchInput.value !== currentQuery) {
    currentQuery = searchInput.value;
    renderTools();
  }
}

searchInput.addEventListener("compositionstart", () => {
  composingSearch = true;
});
searchInput.addEventListener("compositionend", () => {
  composingSearch = false;
  updateSearchQuery();
});
searchInput.addEventListener("input", (event) => {
  if (!composingSearch && !event.isComposing) {
    updateSearchQuery();
  }
});

if (portalResults) {
  toolsGrid.addEventListener("click", (event) => {
    const action = event.target.closest("button[data-reset-search]");
    if (!action) {
      return;
    }

    currentCategory = "all";
    const resetAll = action.dataset.resetSearch === "all";
    if (resetAll) {
      currentQuery = "";
      searchInput.value = "";
    }
    updateCategoryButtons();
    const focusTarget = resetAll ? searchInput : categoryButtons.querySelector('[data-category="all"]');
    focusTarget.focus();
    renderTools();
  });
}

categoryButtons.addEventListener("click", (event) => {
  const button = event.target.closest(".category-button");

  if (!button) {
    return;
  }

  currentCategory = button.dataset.category || "all";
  updateCategoryButtons();
  renderTools();
});

if (devSaveButton) {
  devSaveButton.addEventListener("click", () => {
    saveDeveloperDraft();
  });
}

if (devExportButton) {
  devExportButton.addEventListener("click", () => {
    downloadDeveloperToolsJson();
  });
}

if (devResetButton) {
  devResetButton.addEventListener("click", () => {
    localStorage.removeItem(devToolsStorageKey);
    loadToolsData().then(() => {
      updateStatusCounts();
      renderTools();
    });
  });
}

modeToggle.addEventListener("click", () => {
  const nextMode = getCurrentMode() === "dawn" ? "deep-space" : "dawn";
  applyMode(nextMode);
  try {
    localStorage.setItem(themeStorageKey, nextMode);
  } catch {
    // The body class retains the choice for this page even without storage.
  }
});

if (window.TRPGLanguage && typeof window.TRPGLanguage.onChange === "function") {
  window.TRPGLanguage.onChange(() => {
    updateDeveloperChrome();
    updateStatusCounts();
    updateCategoryButtons();
    applyMode(getCurrentMode());
    renderTools();
  });
}

function initPortalMotion() {
  const stopControl = document.getElementById("portalMotionStop");
  if (!stopControl) {
    return;
  }

  const body = document.body;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let motionStopped = false;
  const syncMotion = () => {
    stopControl.setAttribute("aria-pressed", String(motionStopped));
    body.toggleAttribute("data-portal-motion", !motionStopped && !reducedMotion.matches);
  };
  const syncVisibility = () => {
    body.toggleAttribute("data-portal-hidden", document.hidden);
  };

  try {
    motionStopped = localStorage.getItem(motionStorageKey) === "1";
  } catch {
    // A blocked store does not prevent changing motion on this page.
  }

  stopControl.addEventListener("click", () => {
    motionStopped = !motionStopped;
    syncMotion();
    try {
      localStorage.setItem(motionStorageKey, motionStopped ? "1" : "0");
    } catch {
      // The chosen state still applies on this page.
    }
  });
  reducedMotion.addEventListener("change", syncMotion);
  document.addEventListener("visibilitychange", syncVisibility);
  window.addEventListener("pageshow", syncVisibility);
  syncVisibility();
  syncMotion();
}

async function initPortal() {
  initMode();
  initPortalMotion();
  createTwinkleStars();
  await loadToolsData();
  updateDeveloperChrome();
  updateStatusCounts();
  updateCategoryButtons();
  renderTools();
}

initPortal();

