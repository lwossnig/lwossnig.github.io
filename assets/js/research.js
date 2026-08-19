(() => {
  'use strict';
  const list = document.querySelector('[data-research-list]');
  if (!list) return;
  const items = [...list.querySelectorAll('[data-research-item]')];
  const buttons = [...document.querySelectorAll('[data-research-filter]')];
  const count = document.querySelector('[data-research-count]');
  let selected = 'all';

  const apply = () => {
    let visible = 0;
    items.forEach((item) => {
      const match = selected === 'all' || item.dataset.theme === selected;
      item.hidden = !match;
      if (match) visible += 1;
    });
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.researchFilter === selected)));
    if (count) count.textContent = `${visible} ${visible === 1 ? 'publication' : 'publications'} shown`;
  };

  buttons.forEach((button) => button.addEventListener('click', () => {
    selected = button.dataset.researchFilter || 'all';
    apply();
  }));
  apply();
})();
