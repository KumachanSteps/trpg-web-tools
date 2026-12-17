const supportThemeKey = "trpgPortalThemeV2";

function syncSupportTheme() {
  try {
    const theme = localStorage.getItem(supportThemeKey);
    document.body.classList.toggle("theme-dawn", theme !== "deep-space");
  } catch {
    // The page can render in its default theme without storage.
  }
}

syncSupportTheme();
window.addEventListener("pageshow", syncSupportTheme);
window.addEventListener("storage", (event) => {
  if (event.key === supportThemeKey || event.key === null) {
    syncSupportTheme();
  }
});

if (document.body.classList.contains("portal-contact") && location.hash === "#faq") {
  location.replace("./faq.html");
}

const faqEntries = document.querySelectorAll(".support-faq details");
if (faqEntries.length) {
  const desktop = matchMedia("(min-width: 960px)");
  const syncFaq = () => {
    for (const entry of faqEntries) {
      entry.open = desktop.matches;
    }
  };

  syncFaq();
  desktop.addEventListener("change", syncFaq);
}
