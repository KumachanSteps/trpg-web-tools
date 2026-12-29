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
      const actions = [help, shortcut, language, theme];
      if (secondaryAction && desktop.matches) {
        actions.splice(1, 0, secondaryAction);
      } else if (secondaryAction) {
        drawerActions.prepend(secondaryAction);
      }
      portal.after(...actions);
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
