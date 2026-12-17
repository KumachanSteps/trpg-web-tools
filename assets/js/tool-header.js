(() => {
  'use strict';

  function init(header, drawerActions, secondaryAction) {
    const lead = header.querySelector('#headerLead');
    const description = lead.parentElement;
    const lines = Array.from(lead.children);
    const portal = header.querySelector('#portalLink');
    const help = header.querySelector('#helpBtn');
    const shortcut = header.querySelector('#shortcutBtn');
    const language = header.querySelector('#languageSwitcher');
    const theme = header.querySelector('#themeBtn');
    const desktop = window.matchMedia('(width > 900px)');

    function fitLead() {
      lead.removeAttribute('data-two-lines');
      if (!desktop.matches || !lead.textContent || !description.clientWidth) return;

      const availableWidth = lead.getBoundingClientRect().width;
      for (const size of [0.875, 0.8125, 0.75]) {
        lead.style.fontSize = `${size}rem`;
        if (lines.every(line => line.getBoundingClientRect().width <= availableWidth)) {
          lead.setAttribute('data-two-lines', '');
          return;
        }
      }
    }

    function arrangeActions() {
      if (desktop.matches) {
        portal.after(help, secondaryAction, shortcut, language, theme);
      } else {
        portal.after(help, shortcut, language, theme);
        drawerActions.prepend(secondaryAction);
      }
      fitLead();
    }

    arrangeActions();
    desktop.addEventListener('change', arrangeActions);
    if ('ResizeObserver' in window) {
      new ResizeObserver(fitLead).observe(description);
    } else {
      window.addEventListener('resize', fitLead);
    }
    document.fonts?.ready.then(fitLead);
    document.fonts?.addEventListener('loadingdone', fitLead);

    return {
      setLead(copy) {
        lines.forEach((line, index) => { line.textContent = copy[index]; });
        fitLead();
      }
    };
  }

  window.WorkbenchHeader = { init };
})();
