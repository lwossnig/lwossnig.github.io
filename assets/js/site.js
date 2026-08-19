(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const themeButton = document.querySelector('[data-theme-toggle]');
  const themeIcon = themeButton?.querySelector('[data-theme-icon]');
  const themeColour = document.querySelector('meta[name="theme-color"]');
  const themeStorageKey = 'leonard-theme-override';
  const greenToneStorageKey = 'leonard-green-tone';
  const validPalettes = new Set(['green', 'mono', 'blue']);
  const validThemes = new Set(['light', 'dark']);
  const validGreenTones = new Set(['editorial', 'mint', 'signal', 'interface', 'sage']);
  const greenToneLabels = new Map([
    ['editorial', 'Editorial lime'],
    ['mint', 'Product mint'],
    ['signal', 'Signal green'],
    ['interface', 'Interface green'],
    ['sage', 'Mineral sage'],
  ]);
  const initialQuery = new URLSearchParams(window.location.search);
  const queryPalette = initialQuery.get('palette');
  const queryTheme = initialQuery.get('theme');
  const queryGreenTone = initialQuery.get('tone');
  const carryPalette = validPalettes.has(queryPalette);
  let carryTheme = validThemes.has(queryTheme);
  let carryGreenTone = validGreenTones.has(queryGreenTone);

  const automaticTheme = () => {
    const hour = new Date().getHours();
    return hour >= 19 || hour < 7 ? 'dark' : 'light';
  };

  const themeColourFor = (theme, palette) => (
    palette === 'mono'
      ? (theme === 'dark' ? '#0b0b0a' : '#f8f7f5')
      : palette === 'blue'
        ? (theme === 'dark' ? '#0c1018' : '#f8f8f6')
        : (theme === 'dark' ? '#0d1016' : '#fafaf9')
  );

  const applyAppearance = ({ theme, palette }) => {
    root.dataset.theme = theme;
    root.dataset.palette = palette;
    root.style.colorScheme = theme;
    if (themeColour) themeColour.setAttribute('content', themeColourFor(theme, palette));
    if (themeIcon) themeIcon.textContent = theme === 'dark' ? '☼' : '◐';
    if (themeButton) themeButton.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'day' : 'night'} theme`);
    const detail = { theme, palette };
    window.dispatchEvent(new CustomEvent('site-appearance-change', { detail }));
    window.dispatchEvent(new CustomEvent('site-theme-change', { detail }));
  };

  const storedTheme = (() => {
    try { return sessionStorage.getItem(themeStorageKey); } catch (_) { return null; }
  })();
  const initialAppearance = window.__SITE_APPEARANCE__ || {};
  const palette = validPalettes.has(queryPalette)
    ? queryPalette
    : validPalettes.has(initialAppearance.palette)
      ? initialAppearance.palette
      : validPalettes.has(root.dataset.palette) ? root.dataset.palette : 'mono';
  const initialTheme = validThemes.has(queryTheme)
    ? queryTheme
    : validThemes.has(initialAppearance.theme)
      ? initialAppearance.theme
      : validThemes.has(root.dataset.theme)
        ? root.dataset.theme
        : validThemes.has(storedTheme) ? storedTheme : automaticTheme();
  const initialGreenTone = validGreenTones.has(queryGreenTone)
    ? queryGreenTone
    : validGreenTones.has(initialAppearance.greenTone)
      ? initialAppearance.greenTone
      : validGreenTones.has(root.dataset.greenTone) ? root.dataset.greenTone : 'editorial';

  const currentAppearance = () => ({
    theme: validThemes.has(root.dataset.theme) ? root.dataset.theme : automaticTheme(),
    palette: validPalettes.has(root.dataset.palette) ? root.dataset.palette : 'mono',
    greenTone: validGreenTones.has(root.dataset.greenTone) ? root.dataset.greenTone : 'editorial',
  });

  const applyGreenTone = (greenTone) => {
    const nextTone = validGreenTones.has(greenTone) ? greenTone : 'editorial';
    root.dataset.greenTone = nextTone;
    document.querySelectorAll('[data-green-tone-option]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.greenToneOption === nextTone));
    });
    document.querySelectorAll('[data-green-tone-label]').forEach((label) => {
      label.textContent = greenToneLabels.get(nextTone) || greenToneLabels.get('editorial');
    });
    window.dispatchEvent(new CustomEvent('site-green-tone-change', {
      detail: { greenTone: nextTone },
    }));
  };

  const syncReviewLinks = () => {
    const appearance = currentAppearance();
    document.querySelectorAll('a[href]').forEach((link) => {
      const rawHref = link.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#')) return;
      let url;
      try { url = new URL(rawHref, window.location.href); } catch (_) { return; }
      if (url.origin !== window.location.origin || !['http:', 'https:'].includes(url.protocol)) return;
      if (carryPalette) url.searchParams.set('palette', appearance.palette);
      if (carryTheme) url.searchParams.set('theme', appearance.theme);
      if (carryGreenTone && appearance.palette === 'green') url.searchParams.set('tone', appearance.greenTone);
      link.setAttribute('href', `${url.pathname}${url.search}${url.hash}`);
    });
  };

  const syncReviewUrl = () => {
    const appearance = currentAppearance();
    const url = new URL(window.location.href);
    if (carryPalette) url.searchParams.set('palette', appearance.palette);
    if (carryTheme) url.searchParams.set('theme', appearance.theme);
    if (carryGreenTone && appearance.palette === 'green') url.searchParams.set('tone', appearance.greenTone);
    try {
      history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
    } catch (_) {
      // Static previews can have an opaque origin; the appearance still updates.
    }
    syncReviewLinks();
  };

  applyGreenTone(initialGreenTone);
  applyAppearance({ theme: initialTheme, palette });
  syncReviewLinks();
  document.querySelectorAll('[data-green-tone-option]').forEach((button) => {
    button.addEventListener('click', () => {
      const nextTone = button.dataset.greenToneOption;
      if (!validGreenTones.has(nextTone)) return;
      try { localStorage.setItem(greenToneStorageKey, nextTone); } catch (_) { /* Keep the choice for this page. */ }
      carryGreenTone = true;
      applyGreenTone(nextTone);
      syncReviewUrl();
    });
  });
  themeButton?.addEventListener('click', () => {
    const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { sessionStorage.setItem(themeStorageKey, nextTheme); } catch (_) { /* Keep the override for this page. */ }
    const persistReviewTheme = carryTheme || carryPalette;
    if (persistReviewTheme) carryTheme = true;
    applyAppearance({ theme: nextTheme, palette: currentAppearance().palette });
    if (persistReviewTheme) syncReviewUrl();
  });
  window.setInterval(() => {
    if (carryTheme) return;
    try {
      if (sessionStorage.getItem(themeStorageKey)) return;
    } catch (_) {
      // The automatic schedule still works when storage is unavailable.
    }
    const nextTheme = automaticTheme();
    if (root.dataset.theme !== nextTheme) {
      applyAppearance({ theme: nextTheme, palette: currentAppearance().palette });
      syncReviewLinks();
    }
  }, 60000);

  const header = document.querySelector('[data-site-header]');
  const menuButton = document.querySelector('[data-menu-toggle]');
  const mobileMenu = document.querySelector('[data-mobile-menu]');
  const commandDialog = document.querySelector('[data-command-dialog]');
  const commandSearch = document.querySelector('[data-command-search]');

  const setHeaderState = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 12);
  };
  setHeaderState();
  window.addEventListener('scroll', setHeaderState, { passive: true });

  const setMenu = (open) => {
    if (!menuButton || !mobileMenu) return;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('menu-open', open);
  };

  menuButton?.addEventListener('click', () => {
    setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
  });
  mobileMenu?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMenu(false));
  });

  const openCommand = () => {
    if (!commandDialog) return;
    setMenu(false);
    if (typeof commandDialog.showModal === 'function') commandDialog.showModal();
    else commandDialog.setAttribute('open', '');
    window.setTimeout(() => commandSearch?.focus(), 20);
  };

  const closeCommand = () => {
    if (!commandDialog) return;
    if (typeof commandDialog.close === 'function') commandDialog.close();
    else commandDialog.removeAttribute('open');
  };

  document.querySelectorAll('[data-command-open]').forEach((button) => button.addEventListener('click', openCommand));
  document.querySelector('[data-command-close]')?.addEventListener('click', closeCommand);
  commandDialog?.addEventListener('click', (event) => {
    if (event.target === commandDialog) closeCommand();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openCommand();
    } else if (event.key === '/' && !isTyping && !commandDialog?.open) {
      event.preventDefault();
      openCommand();
    } else if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
    }
  });

  commandSearch?.addEventListener('input', () => {
    const query = commandSearch.value.trim().toLowerCase();
    commandDialog?.querySelectorAll('[data-command-group]').forEach((group) => {
      let visible = 0;
      group.querySelectorAll('[data-command-link]').forEach((link) => {
        const match = !query || link.textContent.toLowerCase().includes(query);
        link.hidden = !match;
        if (match) visible += 1;
      });
      const label = group.querySelector('[data-command-group-label]');
      if (label) label.hidden = visible === 0;
    });
  });

  if (!reducedMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.07 });
    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
  } else {
    document.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
  }

  const openHashTarget = () => {
    if (!window.location.hash) return;
    const target = document.getElementById(window.location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
  };
  openHashTarget();
  window.addEventListener('hashchange', openHashTarget);

  document.querySelectorAll('details[id]').forEach((details) => {
    details.addEventListener('toggle', () => {
      if (!details.open) return;
      try {
        const url = new URL(window.location.href);
        url.hash = details.id;
        history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
      } catch {
        // Static previews can have an opaque origin; the interaction still works.
      }
    });
  });

  document.querySelectorAll('[data-copy-target]').forEach((button) => {
    button.addEventListener('click', async () => {
      const target = document.querySelector(button.dataset.copyTarget || '');
      const status = document.querySelector(button.dataset.copyStatus || '');
      if (!target) return;
      const text = target.innerText.trim();
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      if (status) {
        status.textContent = 'Copied.';
        window.setTimeout(() => { status.textContent = ''; }, 1800);
      }
    });
  });
})();
