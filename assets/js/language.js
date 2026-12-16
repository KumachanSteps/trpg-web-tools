(function () {
  const storageKey = "trpgPortalLanguage";
  const listeners = [];
  let activeLanguage;
  let languageWriteFailed = false;

  function getI18n() {
    return window.TRPG_PORTAL_I18N || null;
  }

  function getDefaultLanguage() {
    const i18n = getI18n();
    return i18n?.defaultLanguage || "ja";
  }

  function isSupportedLanguage(language) {
    const i18n = getI18n();
    return Boolean(i18n?.ui && Object.hasOwn(i18n.ui, language));
  }

  function getLanguage() {
    if (!languageWriteFailed) {
      try {
        const savedLanguage = localStorage.getItem(storageKey);
        activeLanguage = isSupportedLanguage(savedLanguage) ? savedLanguage : getDefaultLanguage();
      } catch {
        // Keep the language selected on this page if reading is unavailable.
      }
    }
    return activeLanguage || getDefaultLanguage();
  }

  function getSupportedLanguages() {
    const i18n = getI18n();
    return Object.keys(i18n?.ui || {});
  }

  function getAdjacentLanguage(direction = 1) {
    const languages = getSupportedLanguages();
    const currentIndex = languages.indexOf(getLanguage());

    if (!languages.length) {
      return getDefaultLanguage();
    }

    const nextIndex = (currentIndex + direction + languages.length) % languages.length;
    return languages[nextIndex];
  }

  function getNextLanguage() {
    return getAdjacentLanguage(1);
  }

  function getLocalizedValue(value, language = getLanguage()) {
    if (value && typeof value === "object") {
      return value[language] || value.ja || value.en || "";
    }

    return value || "";
  }

  function resolvePath(source, path) {
    return path.split(".").reduce((current, key) => {
      if (!current || typeof current !== "object") {
        return undefined;
      }

      return current[key];
    }, source);
  }

  function t(path) {
    const i18n = getI18n();

    if (!i18n) {
      return path;
    }

    const language = getLanguage();
    const defaultLanguage = getDefaultLanguage();
    const currentValue = resolvePath(i18n.ui[language], path);
    const fallbackValue = resolvePath(i18n.ui[defaultLanguage], path);

    return currentValue || fallbackValue || path;
  }

  function updateMetaTags() {
    document.documentElement.lang = getLanguage();
    document.title = t("meta.title");

    const metaDescription = document.querySelector('meta[name="description"]');

    if (metaDescription) {
      metaDescription.setAttribute("content", t("meta.description"));
    }
  }

  function updateTextElements() {
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });
  }

  function updatePlaceholderElements() {
    document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
      element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder));
    });
  }

  function updateAriaLabelElements() {
    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
      element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
    });
  }

  function updateLanguageButtons() {
    const language = getLanguage();

    document.querySelectorAll(".language-button[data-lang]").forEach((button) => {
      const isActive = button.dataset.lang === language;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });

    document.querySelectorAll(".language-buttons").forEach((switchElement) => {
      switchElement.dataset.currentLang = language;
      if (switchElement.hasAttribute("data-cycle-language")) {
        const options = [...switchElement.querySelectorAll("[data-lang]")];
        const nextLanguage = getNextLanguage();
        options.forEach((option) => option.classList.toggle("is-active", option.dataset.lang === language));
        const current = options.find((option) => option.dataset.lang === language).textContent;
        const next = options.find((option) => option.dataset.lang === nextLanguage).textContent;
        switchElement.setAttribute("aria-label", t("nav.cycleLanguage").replace("{current}", current).replace("{next}", next));
        return;
      }

      const labels = {
        ja: "表示言語を選択",
        en: "Select display language",
        ko: "표시 언어 선택",
      };
      switchElement.setAttribute("aria-label", labels[language] || labels.en);
    });
  }

  function applyLanguage() {
    updateMetaTags();
    updateTextElements();
    updatePlaceholderElements();
    updateAriaLabelElements();
    updateLanguageButtons();
  }

  function setLanguage(language) {
    if (!isSupportedLanguage(language)) {
      return;
    }

    activeLanguage = language;
    try {
      localStorage.setItem(storageKey, language);
      languageWriteFailed = false;
    } catch {
      languageWriteFailed = true;
    }
    applyLanguage();

    listeners.forEach((listener) => {
      listener(language);
    });
  }

  function onChange(listener) {
    if (typeof listener !== "function") {
      return;
    }

    listeners.push(listener);
  }

  function handleLanguageSwitchClick(event, switchElement) {
    const directButton = event.target.closest(".language-button[data-lang]");

    if (directButton) {
      setLanguage(directButton.dataset.lang);
      return;
    }

    setLanguage(getNextLanguage());
  }

  function initLanguageButtons() {
    document.querySelectorAll(".language-buttons").forEach((switchElement) => {
      const cycles = switchElement.hasAttribute("data-cycle-language");
      if (!cycles) {
        switchElement.setAttribute("role", "group");
        switchElement.setAttribute("tabindex", "0");
      }

      switchElement.addEventListener(
        "click", (event) => {
        if (cycles) {
          setLanguage(getNextLanguage());
        } else {
          handleLanguageSwitchClick(event, switchElement);
        }
      });

      switchElement.addEventListener("keydown", (event) => {
        if (!cycles && (event.key === "Enter" || event.key === " ") && event.target === switchElement) {
          event.preventDefault();
          setLanguage(getNextLanguage());
        }

        if (event.key === "ArrowLeft") {
          event.preventDefault();
          setLanguage(getAdjacentLanguage(-1));
        }

        if (event.key === "ArrowRight") {
          event.preventDefault();
          setLanguage(getAdjacentLanguage(1));
        }
      });
    });
  }

  window.TRPGLanguage = {
    getLanguage,
    setLanguage,
    getLocalizedValue,
    t,
    applyLanguage,
    onChange,
  };

  document.addEventListener("DOMContentLoaded", () => {
    initLanguageButtons();
    applyLanguage();
  });
})();
