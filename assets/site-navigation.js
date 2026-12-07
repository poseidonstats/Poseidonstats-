// One compact menu for the daily board, catalogue, secondary and generated pages.
(() => {
  'use strict';
  const header = document.querySelector('body > header');
  const nav = header?.querySelector('nav');
  if (!nav || header.classList.contains('site-header')) return;
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('site-navigation.css', document.currentScript.src);
  document.head.append(style);

  const menu = nav.querySelector('details') || document.createElement('details');
  const summary = menu.querySelector('summary') || document.createElement('summary');
  const panel = document.createElement('div');
  const language = nav.querySelector('.lang-switcher');
  const dictionary = document.currentScript.poseidonLabels;
  const title = (node, key, fallback) => {
    node.dataset.i18n = key;
    node.textContent = dictionary?.[key] || fallback;
  };
  title(summary, 'approved.nav.menu', 'Meniu');
  menu.className = 'nav-more';
  const destinations = [
    ['dashboard.nav.home', '/index.html', 'Acasă'],
    ['nav.predictii', '/index.html#dashboard', 'Predicții'],
    ['webfree.pro', '/index.html#pro-fixtures', 'Analizele Pro ale zilei'],
    ['nav.istoric', '/istoric.html', 'Istoric'],
    ['nav.trackrecord', '/track-record.html', 'Track record'],
    ['nav.simulator', '/simulator.html', 'Simulator'],
    ['nav.abonamente', '/meciuri.html#abonament', 'Abonamente'],
    ['nav.analize', '/analize/index.html', 'Analize'],
    ['nav.ligi', '/predictii/index.html', 'Pe ligi'],
    ['nav.metodologie', '/metodologie.html', 'Metodologie'],
    ['faq.h2', '/meciuri.html#intrebari', 'Întrebări frecvente'],
    ['footer.contact', 'mailto:contact@poseidonstats.com', 'Contact:']
  ];
  for (const [key, href, fallback] of destinations) {
    const item = nav.querySelector('a[data-i18n="' + key + '"]') || document.createElement('a');
    item.href = href;
    item.classList.remove('home-nav-mobile', 'home-nav-direct', 'patreon');
    title(item, key, fallback);
    panel.append(item);
  }
  // Retain the catalogue's entitlement-dependent links and their existing handlers.
  for (const item of nav.querySelectorAll('#home-nav-analyses, #home-nav-analyses-archive, [data-i18n="redesign.nav.results"]')) {
    if (item.id === 'home-nav-analyses') panel.querySelector('[data-i18n="nav.analize"]').replaceWith(item);
    else panel.append(item);
  }
  menu.replaceChildren(summary, panel);
  nav.replaceChildren(menu);
  if (language) nav.append(language);
  header.classList.add('site-header');

  function localize() {
    const lang = document.documentElement.lang;
    for (const link of panel.querySelectorAll('a[href]')) {
      if (link.origin !== location.origin || link.getAttribute('href').startsWith('#')) continue;
      const url = new URL(link.href);
      if (link.dataset.i18n === 'nav.ligi') url.pathname = lang === 'en' ? '/en/predictions/index.html' : '/predictii/index.html';
      url.searchParams.set('lang', lang);
      link.href = url.pathname + url.search + url.hash;
    }
  }
  localize();
  new MutationObserver(localize).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  // Compact labels avoid clipping the selected language on narrow screens.
  const narrow = window.matchMedia('(max-width: 760px)');
  function fitLanguage() {
    for (const option of nav.querySelectorAll('.lang-select option')) {
      if (!option.hasAttribute('aria-label')) option.setAttribute('aria-label', option.text);
      if (narrow.matches) option.label = option.value.toUpperCase();
      else option.removeAttribute('label');
    }
  }
  fitLanguage();
  window.addEventListener('poseidon:dictionary-ready', fitLanguage);
  narrow.addEventListener('change', fitLanguage);
  const closeOutside = event => { if (menu.open && !menu.contains(event.target)) menu.open = false; };
  document.addEventListener('click', closeOutside);
  document.addEventListener('focusin', closeOutside);
  menu.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      event.preventDefault();
      menu.open = false;
      summary.focus({preventScroll:true});
    }
  });
  panel.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    menu.open = false;
    if (link.hash !== '#pro-fixtures' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const button = document.getElementById('pro-fixtures');
    if (button) {
      event.preventDefault();
      if (button.getAttribute('aria-pressed') !== 'true') button.click();
      button.focus();
    }
  });
  // Use the board's own filter, including its existing access checks.
  function openPro() {
    if (location.hash === '#pro-fixtures') {
      document.querySelector('#pro-fixtures[aria-pressed="false"]')?.click();
    }
  }
  window.addEventListener('DOMContentLoaded', openPro, {once:true});
  window.addEventListener('hashchange', openPro);
})();
