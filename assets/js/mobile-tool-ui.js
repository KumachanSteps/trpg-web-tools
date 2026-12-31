(() => {
  'use strict';

  const messages = {
    ja: ['利用規約', '閉じる', '個人制作の非公式TRPG支援ツールです。利用するTRPGシステム、シナリオ、外部サービスの規約と権利表記をご確認ください。'],
    en: ['Terms of use', 'Close', 'This is an unofficial, independently made TRPG tool. Check the terms and rights notices for the game systems, scenarios, and external services you use.'],
    ko: ['이용 규약', '닫기', '개인이 만든 비공식 TRPG 도구입니다. 사용하는 TRPG 시스템, 시나리오, 외부 서비스의 이용 규약과 권리 표기를 확인해 주세요.'],
    zh: ['使用規約', '關閉', '本工具是個人製作的非官方 TRPG 輔助工具。請確認所用遊戲系統、劇本及外部服務的使用規約與權利標示。']
  };

  document.addEventListener('DOMContentLoaded', () => {
    const app = document.body;
    const compact = matchMedia(`(max-width: ${app.dataset.mobileToolWidth}px)`);
    const header = document.querySelector('.workbench-header');
    const helpButton = document.getElementById('helpBtn');
    const help = document.getElementById(app.dataset.mobileToolHelp);
    const shortcut = document.getElementById('shortcutBtn');
    const footer = document.querySelector('footer[data-mobile-tool-footer]');
    const rulesButton = document.createElement('button');
    rulesButton.type = 'button';
    rulesButton.className = 'mobile-tool-rules-button';
    rulesButton.textContent = '?';
    rulesButton.hidden = true;
    rulesButton.setAttribute('aria-expanded', 'false');
    rulesButton.setAttribute('aria-haspopup', 'dialog');
    rulesButton.setAttribute('aria-controls', 'mobileToolDialog');

    const dialog = document.createElement('dialog');
    dialog.id = 'mobileToolDialog';
    dialog.className = 'mobile-tool-dialog';
    const contents = document.createElement('div');
    contents.className = 'mobile-tool-dialog-content';
    dialog.append(contents);
    app.append(dialog);
    const simple = document.createElement('section');
    simple.className = 'mobile-tool-simple-rules';
    const simpleTitle = document.createElement('h2');
    const simpleText = document.createElement('p');
    const simpleClose = document.createElement('button');
    simpleClose.type = 'button';
    simpleClose.className = 'drawer-close';
    simpleClose.dataset.closeDrawer = '';
    simpleClose.textContent = '×';
    simple.append(simpleTitle, simpleClose, simpleText);
    const rules = document.getElementById('rulesDrawer') || simple;

    const [footerDetails, syncFooterTitle] = setupFooter(footer);
    let active;

    function updateLanguage() {
      const [title, close, text] = messages[document.documentElement.lang.split('-')[0]] || messages.ja;
      rulesButton.setAttribute('aria-label', title);
      rulesButton.title = title;
      simpleTitle.textContent = title;
      simpleClose.setAttribute('aria-label', close);
      simpleText.textContent = text;
      syncFooterTitle();
    }

    function dismiss() {
      if (!active) return;
      const { panel, anchor, trigger } = active;
      active = null;
      if (dialog.open) dialog.close();
      panel.hidden = true;
      if (anchor) anchor.replaceWith(panel);
      else panel.remove();
      trigger.setAttribute('aria-expanded', 'false');
      if (compact.matches) trigger.focus({ preventScroll: true });
    }

    function present(panel, trigger) {
      dismiss();
      const anchor = panel.isConnected ? document.createComment('mobile tool panel') : null;
      if (anchor) panel.before(anchor);
      contents.append(panel);
      panel.hidden = false;
      const title = panel.querySelector('h2');
      if (!title.id) title.id = panel === help ? 'mobileToolHelpTitle' : 'mobileToolRulesTitle';
      dialog.setAttribute('aria-labelledby', title.id);
      active = { panel, anchor, trigger };
      trigger.setAttribute('aria-expanded', 'true');
      dialog.showModal();
      dialog.scrollTop = 0;
      panel.querySelector('[data-close-drawer], #reportUsageClose').focus({ preventScroll: true });
    }

    function syncLayout() {
      if (!compact.matches) dismiss();
      app.toggleAttribute('data-mobile-tool-layout', compact.matches);
      rulesButton.hidden = !compact.matches;
      if (compact.matches) {
        // Shared headers can move their standard controls at the same breakpoint.
        helpButton.after(rulesButton);
        requestAnimationFrame(() => { if (compact.matches) helpButton.after(rulesButton); });
        helpButton.setAttribute('aria-haspopup', 'dialog');
        helpButton.setAttribute('aria-controls', dialog.id);
        const shortcutPanel = document.getElementById(shortcut.getAttribute('aria-controls'));
        shortcutPanel.hidden = true;
        shortcut.setAttribute('aria-expanded', 'false');
      } else {
        helpButton.removeAttribute('aria-haspopup');
        helpButton.setAttribute('aria-controls', help.id);
      }
      if (footerDetails) footerDetails.open = false;
      updateLanguage();
    }

    document.addEventListener('click', event => {
      if (!compact.matches || !(event.target instanceof Element)) return;
      const target = event.target.closest('button, a');
      if (!target) return;
      if (active && dialog.contains(target) && target.matches('[data-close-drawer], #reportUsageClose')) {
        event.stopPropagation();
        dismiss();
      } else if (target === helpButton || target === rulesButton || target.id === 'rulesBtn' ||
          (footer.contains(target) && target.hasAttribute('data-open-rules'))) {
        event.preventDefault();
        event.stopPropagation();
        if (target === helpButton) present(help, helpButton);
        else present(rules, rulesButton);
      }
    }, true);

    window.addEventListener('keydown', event => {
      if (active) event.stopPropagation();
    }, true);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dismiss();
    });
    dialog.addEventListener('close', () => { if (!dialog.open) dismiss(); });

    compact.addEventListener('change', syncLayout);
    new MutationObserver(updateLanguage).observe(document.documentElement, { attributeFilter: ['lang'] });
    syncLayout();
    window.MobileToolUi = { openHelp: () => { if (compact.matches) present(help, helpButton); } };

    function setupFooter(element) {
      const existing = element.querySelector(':scope > details');
      if (existing) return [existing, () => {}];

      const heading = element.querySelector('h2');
      const stamp = element.querySelector('[data-footer-stamp]');
      const paragraphs = [...element.querySelectorAll(':scope > p:not([data-footer-stamp])')];
      const details = document.createElement('details');
      details.className = 'mobile-tool-footer';
      const summary = document.createElement('summary');
      const label = document.createElement('span');
      const meta = document.createElement('span');
      meta.className = 'mobile-tool-footer-meta';
      summary.append(label, meta);
      const body = document.createElement('div');
      body.className = 'mobile-tool-footer-body';
      details.append(summary, body);
      element.append(details);

      function sync() {
        label.textContent = heading.textContent;
        meta.textContent = stamp.textContent;
        if (compact.matches && !body.firstElementChild) body.append(...paragraphs);
        if (!compact.matches && body.firstElementChild) {
          for (const paragraph of paragraphs) stamp.before(paragraph, ' ');
        }
      }
      return [details, sync];
    }
  });
})();
