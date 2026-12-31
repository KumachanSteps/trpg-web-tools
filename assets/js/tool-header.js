(() => {
  'use strict';

  function bindMakerTooltips(header) {
    const languageNames = { ja: '日本語', en: 'English', ko: '한국어', zh: '简体中文' };
    const controls = [...header.querySelectorAll('.header-actions a, .header-actions button')];
    const titles = new WeakMap();
    const tooltip = document.createElement('span');
    tooltip.className = 'maker-header-tooltip';
    tooltip.setAttribute('aria-hidden', 'true');
    tooltip.hidden = true;
    header.appendChild(tooltip);
    let active = null;

    function rememberTitle(control) {
      const title = control.getAttribute('title');
      if (title === null) return;
      titles.set(control, title);
      control.removeAttribute('title');
    }

    function showTooltip(control) {
      const label = languageNames[control.dataset.langChoice] || titles.get(control) ||
        control.getAttribute('aria-label') || control.textContent.trim();
      if (!label) return;
      active = control;
      tooltip.textContent = label;
      tooltip.hidden = false;
      const { left, width, bottom } = control.getBoundingClientRect();
      const tooltipWidth = tooltip.offsetWidth;
      const x = Math.min(Math.max(left + (width - tooltipWidth) / 2, 8), document.documentElement.clientWidth - tooltipWidth - 8);
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${bottom + 6}px`;
    }

    function hideTooltip() {
      active = null;
      tooltip.hidden = true;
    }

    const observer = new MutationObserver(records => {
      for (const { target } of records) {
        rememberTitle(target);
        if (target === active) showTooltip(target);
      }
    });
    for (const control of controls) {
      rememberTitle(control);
      observer.observe(control, { attributes: true, attributeFilter: ['title', 'aria-label'] });
      control.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') showTooltip(control);
      });
      control.addEventListener('pointerleave', () => {
        if (active === control) hideTooltip();
      });
      control.addEventListener('focus', () => {
        if (control.matches(':focus-visible')) showTooltip(control);
      });
      control.addEventListener('blur', () => {
        if (active === control) hideTooltip();
      });
      control.addEventListener('click', hideTooltip);
    }
    window.addEventListener('resize', hideTooltip);
    window.addEventListener('scroll', hideTooltip, { passive: true });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') hideTooltip();
    }, true);
  }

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
      const actions = [help, shortcut, language, theme];
      if (secondaryAction && desktop.matches) {
        actions.splice(1, 0, secondaryAction);
      } else if (secondaryAction) {
        drawerActions.prepend(secondaryAction);
      }
      portal.after(...actions);
      fitLead();
    }

    if (header.classList.contains('maker-header-hover')) bindMakerTooltips(header);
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

  function fitWorkspace(workspace, preview, stage, lastAction, minPreviewHeight, minWorkspaceHeight, additionalHeight = 0) {
    const shell = workspace.parentElement;
    const header = shell.querySelector('.workbench-header');
    const shellStyle = getComputedStyle(shell);
    const previewStyle = getComputedStyle(preview);
    const room = Math.floor(window.innerHeight - header.offsetHeight -
      parseFloat(shellStyle.paddingTop) - 2 * parseFloat(shellStyle.rowGap));
    // Subtract the fitted preview's current height so resizing does not change the threshold.
    const controlsHeight = lastAction.getBoundingClientRect().bottom - preview.getBoundingClientRect().top +
      preview.scrollTop - stage.getBoundingClientRect().height +
      parseFloat(previewStyle.paddingBottom) + parseFloat(previewStyle.borderBottomWidth);
    const previewLimit = Math.floor(room - controlsHeight - additionalHeight);
    const fits = !shell.querySelector('.drawer:not([hidden])') &&
      room >= minWorkspaceHeight && previewLimit >= minPreviewHeight;
    workspace.toggleAttribute('data-viewport-fit', fits);
    if (fits) workspace.style.setProperty('--maker-workspace-height', `${room}px`);
    else workspace.style.removeProperty('--maker-workspace-height');
    return fits ? previewLimit : Infinity;
  }

  window.WorkbenchHeader = { init, fitWorkspace };
})();
