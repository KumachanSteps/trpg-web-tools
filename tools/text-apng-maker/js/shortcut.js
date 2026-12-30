(() => {
  'use strict';

  const CODE_ACTIONS = {
    KeyP: api => api.togglePlay(),
    KeyE: api => api.exportApng(),
    KeyK: api => api.exportStill(),
    KeyT: api => api.toggleTheme(),
    Digit1: api => api.setMode(0),
    Digit2: api => api.setMode(1),
    Digit3: api => api.setMode(2)
  };

  const hasModifier = event => event.shiftKey && (event.metaKey || event.ctrlKey || event.altKey);

  document.addEventListener('keydown', event => {
    const api = window.TextApngMakerApi;
    if (!api || event.target.closest?.('dialog[open]')) return;
    if (event.key === 'Escape') {
      // マイテンプレートの名前の欄 → 使い方などの説明 → プレビューの順に閉じる・止める
      if ((api.closeMySave && api.closeMySave()) || api.closeDrawers() || api.stopPreview()) event.preventDefault();
      return;
    }
    if (event.isComposing || event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    if (!hasModifier(event)) return;
    const action = CODE_ACTIONS[event.code];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action(api);
  }, true);
})();
