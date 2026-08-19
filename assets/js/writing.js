(() => {
  'use strict';
  const list = document.querySelector('[data-writing-list]');
  if (!list) return;

  const items = [...list.querySelectorAll('[data-writing-item]')];
  const search = document.querySelector('[data-writing-search]');
  const topic = document.querySelector('[data-writing-topic]');
  const year = document.querySelector('[data-writing-year]');
  const sort = document.querySelector('[data-writing-sort]');
  const sourceButtons = [...document.querySelectorAll('[data-writing-source]')];
  const count = document.querySelector('[data-writing-count]');
  const empty = document.querySelector('[data-writing-empty]');
  let source = 'all';

  const params = new URLSearchParams(location.search);
  if (params.get('q') && search) search.value = params.get('q');
  if (params.get('topic') && topic) topic.value = params.get('topic');
  if (params.get('year') && year) year.value = params.get('year');
  if (params.get('sort') && sort) sort.value = params.get('sort');
  if (params.get('source')) source = params.get('source');

  const normalize = (value) => (value || '').toLowerCase().trim();

  const updateUrl = () => {
    const next = new URLSearchParams();
    if (search?.value.trim()) next.set('q', search.value.trim());
    if (source !== 'all') next.set('source', source);
    if (topic?.value !== 'all') next.set('topic', topic.value);
    if (year?.value !== 'all') next.set('year', year.value);
    if (sort?.value !== 'newest') next.set('sort', sort.value);
    try {
      const query = next.toString();
      history.replaceState(null, '', `${location.pathname}${query ? `?${query}` : ''}`);
    } catch {
      // Opaque-origin previews cannot update history.
    }
  };

  const apply = () => {
    const query = normalize(search?.value);
    const selectedTopic = normalize(topic?.value);
    const selectedYear = year?.value || 'all';
    const visible = [];

    items.forEach((item) => {
      const haystack = normalize(`${item.dataset.title} ${item.dataset.summary} ${item.dataset.topics}`);
      const topics = normalize(item.dataset.topics).split('|');
      const matches =
        (!query || haystack.includes(query)) &&
        (source === 'all' || item.dataset.source === source) &&
        (selectedTopic === 'all' || topics.includes(selectedTopic)) &&
        (selectedYear === 'all' || item.dataset.date.startsWith(selectedYear));
      item.hidden = !matches;
      if (matches) visible.push(item);
    });

    const mode = sort?.value || 'newest';
    visible.sort((a, b) => {
      if (mode === 'oldest') return a.dataset.date.localeCompare(b.dataset.date);
      if (mode === 'title') return a.dataset.title.localeCompare(b.dataset.title);
      return b.dataset.date.localeCompare(a.dataset.date);
    });
    visible.forEach((item) => list.appendChild(item));

    sourceButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.writingSource === source)));
    if (count) count.textContent = `${visible.length} ${visible.length === 1 ? 'essay' : 'essays'} shown`;
    if (empty) empty.hidden = visible.length !== 0;
    updateUrl();
  };

  sourceButtons.forEach((button) => {
    button.addEventListener('click', () => {
      source = button.dataset.writingSource || 'all';
      apply();
    });
  });
  search?.addEventListener('input', apply);
  topic?.addEventListener('change', apply);
  year?.addEventListener('change', apply);
  sort?.addEventListener('change', apply);
  apply();
})();
