/* Anonymous homepage funnel. GoatCounter only; no payment inference or member identifiers. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) {
    root.PoseidonConversion = api.create(root);
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', root.PoseidonConversion.mount);
    else root.PoseidonConversion.mount();
  }
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const CHECKOUT = Object.freeze({
    basic: 'https://www.patreon.com/checkout/PoseidonPredictions?rid=28975826',
    pro: 'https://www.patreon.com/checkout/PoseidonPredictions?rid=28975836'
  });
  const SOURCES = ['promo', 'hero', 'header', 'planstrip', 'legacy', 'dashboard', 'locked-match', 'sample'];
  const ACTIONS = ['plan-intent', 'plan-outbound', 'login', 'predictions', 'sample', 'track-record', 'methodology', 'analyses', 'market-select', 'watch-toggle', 'dossier-open'];
  const VIEWS = ['promo', 'report', 'pricing', 'planstrip', 'sample', 'dashboard'];
  const CAMPAIGNS = {
    utm_source: ['reddit', 'x', 'meta', 'instagram', 'facebook', 'tiktok', 'youtube', 'discord', 'telegram', 'newsletter', 'patreon', 'google', 'bing', 'direct'],
    utm_medium: ['social', 'organic', 'email', 'referral', 'cpc', 'community'],
    utm_campaign: ['pro-example', 'uk', 'homepage', 'basic', 'pro', 'launch', 'poseidonstats', 'site-conversion-20261024'],
    utm_content: ['bio', 'short', 'reel', 'post', 'hero', 'header', 'planstrip', 'legacy', 'dashboard', 'basic', 'pro']
  };
  function campaignQuery(search) {
    const input = new URLSearchParams(search || ''), safe = new URLSearchParams();
    Object.keys(CAMPAIGNS).forEach(key => {
      const values = input.getAll(key);
      if (values.length !== 1) return;
      const value = values[0].toLowerCase();
      if (value.length <= 32 && CAMPAIGNS[key].includes(value)) safe.set(key, value);
    });
    const query = safe.toString();
    return query ? '?' + query : '';
  }
  // Carry only named public campaign labels along the internal report -> plan path.
  // Never append parameters to checkouts or store URLs.
  function campaignLink(href, base, search) {
    const query = campaignQuery(search);
    if (!query || !href) return href;
    try {
      const url = new URL(href, base);
      if (url.origin !== new URL(base).origin || url.username || url.password ||
          !/^\/(?:meciuri\.html|analize\/meci\/\d+\/(?:en|ro|es|fr|it|id)\.html)$/.test(url.pathname)) return href;
      for (const key of url.searchParams.keys()) {
        if (key !== 'lang' && !Object.hasOwn(CAMPAIGNS,key)) return href;
      }
      if (url.searchParams.has('utm_source')) return href;
      new URLSearchParams(query).forEach((value,key)=>url.searchParams.set(key,value));
      return url.href;
    } catch { return href; }
  }
  function referralOrigin(referrer) {
    try {
      const url = new URL(referrer);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : '';
    } catch (_) { return ''; }
  }
  function downloadStore(href) {
    if (!href || !href.startsWith('https://')) return null;
    try {
      const url = new URL(href);
      if (url.origin === 'https://apps.apple.com' &&
          /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id6824537161\/?$/.test(url.pathname)) return 'app-store';
      if (url.origin === 'https://play.google.com' && url.pathname === '/store/apps/details') {
        const ids = url.searchParams.getAll('id');
        if (ids.length === 1 && ids[0] === 'com.poseidonstats.app') return 'google-play';
      }
    } catch (_) {}
    return null;
  }
  function create(root) {
    const doc = root.document, queue = [], seen = new Set();
    const query = campaignQuery(root.location && root.location.search);
    const pathname = root.location?.pathname;
    const page = /^\/analize\/meci\/\d+\/(?:ro|en|es|fr|it|id)\.html$/.test(pathname)
      ? pathname : (['/meciuri', '/meciuri.html'].includes(pathname) ? '/meciuri.html' : '/');
    const referrer = referralOrigin(doc.referrer);
    const goat = root.goatcounter = root.goatcounter || {};
    // Must run before async count.js. Its automatic calls would otherwise include raw location.search.
    goat.no_onload = true;
    goat.no_events = true;
    let mounted = false, timer = null, retries = 0, adapted = null;
    function privacyReady() {
      const gc = root.goatcounter;
      if (!gc || typeof gc.count !== 'function' || typeof gc.get_data !== 'function') return false;
      if (adapted !== gc.get_data) {
        const original = gc.get_data;
        // Verified upstream get_data is used by url()/count(). Fail closed if that contract is absent.
        // https://github.com/arp242/goatcounter/blob/master/public/count.js
        adapted = function (vars) {
          const data = original.call(gc, vars);
          const event = vars && vars.event === true;
          return Object.assign({}, data, {
            p: event ? vars.path : page, t: event ? vars.path : 'PoseidonStats', r: referrer, q: query
          });
        };
        gc.get_data = adapted;
      }
      return true;
    }
    function schedule() {
      if (!queue.length || timer !== null || retries >= 20 || typeof root.setTimeout !== 'function') return;
      timer = root.setTimeout(() => { timer = null; retries++; flush(); }, 500);
    }
    function flush() {
      if (privacyReady()) {
        while (queue.length) {
          try { root.goatcounter.count(queue[0]); queue.shift(); }
          catch (_) { break; }
        }
      }
      if (!queue.length && timer !== null) { root.clearTimeout(timer); timer = null; }
      schedule();
    }
    function send(payload) {
      if (queue.length >= 32) return false;
      queue.push(payload);
      flush();
      return true;
    }
    function once(key) {
      if (seen.has(key)) return false;
      const storageKey = 'poseidon_conversion_seen_v1:' + key;
      try { if (root.sessionStorage.getItem(storageKey) === '1') { seen.add(key); return false; } } catch (_) {}
      seen.add(key);
      try { root.sessionStorage.setItem(storageKey, '1'); } catch (_) {}
      return true;
    }
    function event(path, noSession = false) {
      const payload = {path, title: path, referrer, event: true};
      if (noSession) payload.no_session = true;
      return send(payload);
    }
    function track(action, source, tier) {
      if (!ACTIONS.includes(action) || !SOURCES.includes(source) || (tier && tier !== 'basic' && tier !== 'pro')) return false;
      return event('funnel/' + action + '/' + source + (tier ? '/' + tier : ''));
    }
    function sourceOf(element) {
      const explicit = element.getAttribute('data-conversion-source');
      if (explicit) return SOURCES.includes(explicit) ? explicit : null;
      if (element.closest('header')) return 'header';
      if (element.closest('.dashboard-hero')) return 'hero';
      if (element.closest('[data-conversion-view="planstrip"]')) return 'planstrip';
      if (element.closest('#dashboard') || element.closest('.dashboard-feature-strip') || element.closest('.dashboard-benefits')) return 'dashboard';
      return 'legacy';
    }
    function planTier(element) {
      const explicit = element.getAttribute('data-conversion-tier');
      if (explicit === 'basic' || explicit === 'pro') return explicit;
      if (element.classList.contains('plan-btn-basic') || element.classList.contains('unlock-btn-basic') || element.classList.contains('oferta-btn-basic')) return 'basic';
      if (element.classList.contains('plan-btn-pro') || element.classList.contains('pro-cta') || element.classList.contains('oferta-btn-pro')) return 'pro';
      return null;
    }
    function patreonURL(href) {
      try {
        const url = new URL(href, 'https://poseidonstats.com');
        return url.protocol === 'https:' && ['patreon.com', 'www.patreon.com'].includes(url.hostname) &&
          ['/PoseidonPredictions', '/checkout/PoseidonPredictions', '/cw/PoseidonPredictions/membership', '/c/PoseidonPredictions/membership'].includes(url.pathname) ? url : null;
      } catch (_) { return null; }
    }
    function decoratePlan(element) {
      const href = element.getAttribute('href') || '';
      if (!patreonURL(href)) return;
      const tier = planTier(element);
      if (tier) element.setAttribute('href', CHECKOUT[tier]);
    }
    function classify(element) {
      const href = element.getAttribute('href') || '', explicit = element.getAttribute('data-conversion');
      const source = sourceOf(element), tier = planTier(element), patreon = patreonURL(href);
      if (!source) return null;
      let action = explicit;
      if (explicit && !ACTIONS.includes(explicit)) return null;
      if (!action) {
        if (source === 'dashboard' && element.getAttribute('data-dossier-fixture')) action = 'dossier-open';
        else if (patreon) action = 'plan-outbound';
        else if (href === 'https://poseidon-members.poseidonstats.workers.dev/login') action = 'login';
        else if (href === '#abonament' || href === 'index.html#abonament' || href === '#abonament-detalii') action = 'plan-intent';
        else if (href === '#dashboard' || href === '#matches' || href === '#repere-azi') action = 'predictions';
        else if (href === '#exemplu-pro') action = 'sample';
        else if (/^(?:\.\/)?track-record\.html(?:#.*)?$/.test(href)) action = 'track-record';
        else if (/^(?:\.\/)?metodologie\.html(?:#.*)?$/.test(href)) action = 'methodology';
        else if (href === '#pro-analize' || href === '#dashboard-analyses' || /^(?:\.\/)?analize\//.test(href)) action = 'analyses';
      }
      if (!action || (action === 'plan-outbound' && !patreon)) return null;
      return {action, source, tier: action.startsWith('plan-') ? tier : null};
    }
    function access(detail) {
      if (!detail) return;
      if (detail.outcome === 'verified' && detail.status === 200) {
        if (once('access-verified')) event('funnel/access-verified');
      } else if (detail.outcome === 'failure') {
        const status = [401, 403, 404, 429, 500, 502, 503].includes(detail.status) ? String(detail.status) : ['network', 'invalid-response'].includes(detail.status) ? detail.status : 'other';
        if (once('access-failure-' + status)) event('funnel/access-failure/' + status);
      }
    }
    // One hop in the same tab. No visitor ID, fixture, URL, campaign or member data.
    const handoffKey = 'poseidon_plan_handoff_v1', ttl = 15 * 60 * 1000;
    const planSources = ['locked-match','promo','sample','dashboard'];
    let journey = null;
    function clearHandoff() {
      try { root.sessionStorage.removeItem(handoffKey); } catch (_) {}
    }
    function receivePlan() {
      try {
        const raw = root.sessionStorage.getItem(handoffKey);
        clearHandoff();
        if (!raw || page !== '/meciuri.html') return;
        const item = JSON.parse(raw);
        if (!planSources.includes(item.source) || !['basic','pro'].includes(item.tier)) return;
        if (!Number.isSafeInteger(item.expires) || item.expires <= Date.now() || item.expires > Date.now()+ttl) return;
        if (new URL(doc.referrer).origin !== root.location.origin ||
            root.location.hash !== '#abonament-' + item.tier) return;
        journey = item;
      } catch (_) { /* Private mode or unknown origin: keep the actual button source. */ }
    }
    function beginPlan(link, target, ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || link.getAttribute('target') === '_blank') return;
      clearHandoff();
      if (target.source === 'planstrip' && link.getAttribute('href') === '#abonament-detalii') return;
      journey = null;
      if (!planSources.includes(target.source) || !target.tier) return;
      try {
        const url = new URL(link.getAttribute('href'), root.location.href);
        if (url.origin !== root.location.origin || !['/meciuri','/meciuri.html'].includes(url.pathname)
            || url.hash !== '#abonament-' + target.tier) return;
        const item = {source:target.source,tier:target.tier,expires:Date.now()+ttl};
        if (page === '/meciuri.html' && url.pathname === pathname && url.search === root.location.search) {
          journey = item;
          observePlan();
        } else root.sessionStorage.setItem(handoffKey,JSON.stringify(item));
      } catch (_) { /* Storage is optional. */ }
    }
    function observePlan() {
      const current = journey;
      if (!current || typeof root.IntersectionObserver !== 'function') return;
      const card = doc.getElementById('abonament-' + current.tier);
      if (!card) return;
      const observer = new root.IntersectionObserver(entries => {
        if (current !== journey || current.expires <= Date.now()) { observer.disconnect(); return; }
        if (!entries.some(e => e.isIntersecting && e.intersectionRatio >= 0.3)) return;
        // A deep link can reveal a plan card while its section heading is offscreen.
        if (once('view-planstrip')) event('funnel/view/planstrip/planstrip');
        event('funnel/plan-visible/' + current.source + '/' + current.tier);
        observer.disconnect();
      }, {threshold:0.3});
      observer.observe(card);
    }
    const seenOffers = new Set();
    let offerObserver, offerEdition;
    function expose(tier) {
      if (!['basic','pro'].includes(tier) || seenOffers.has(tier)) return;
      seenOffers.add(tier);
      event('funnel/view/locked-offer/locked-match' + (tier === 'pro' ? '/pro' : ''));
    }
    function observeLockedOffers(section, edition) {
      if (offerEdition !== edition) {
        offerEdition = edition;
        seenOffers.clear();
        offerObserver?.disconnect();
      }
      if (!section || typeof root.IntersectionObserver !== 'function' || seenOffers.size === 2) return;
      if (!offerObserver) {
        offerObserver = new root.IntersectionObserver(entries => {
          for (const e of entries) {
            if (e.target.isConnected === false || !e.isIntersecting || e.intersectionRatio < 0.3) continue;
            expose(planTier(e.target));
            offerObserver.unobserve?.(e.target);
          }
        }, {threshold:0.3});
      }
      // Search results and the expandable panel coexist. Reconnect current controls only.
      offerObserver.disconnect();
      const scope = section.ownerDocument || section;
      scope.querySelectorAll('a[data-conversion-source="locked-match"][data-conversion-tier]').forEach(link => {
        if (!seenOffers.has(planTier(link))) offerObserver.observe(link);
      });
    }
    function mount() {
      if (mounted) { flush(); return; }
      mounted = true;
      receivePlan();
      observePlan();
      root.addEventListener?.('pagehide', () => { journey = null; });
      doc.querySelectorAll('a.plan-btn-basic,a.plan-btn-pro,a.pro-cta').forEach(decoratePlan);
      function onClick(ev) {
        const middle = ev.type === 'auxclick';
        if (middle && ev.button !== 1) return;
        const element = ev.target && ev.target.closest && ev.target.closest('a,button');
        if (!element) return;
        if (query && !ev.defaultPrevented && ev.isTrusted) {
          const href = element.getAttribute('href');
          const tagged = campaignLink(href, root.location.href, query);
          if (tagged !== href) element.setAttribute('href', tagged);
        }
        const store = downloadStore(element.getAttribute('href'));
        if (store) {
          // Count each navigation even when the same visitor clicks twice in a session.
          if (!ev.defaultPrevented) {
            const placement = element.closest('#oferta-aplicatii') ? '/offer' : '';
            event('funnel/app-outbound/' + store + placement, true);
          }
          return;
        }
        decoratePlan(element);
        const target = classify(element);
        if (!target || (middle && target.action !== 'plan-outbound')) return;
        if (target.action.startsWith('plan-') && ev.defaultPrevented) return;
        if (target.source === 'locked-match' && target.action.startsWith('plan-')) expose(target.tier);
        if (target.action === 'plan-intent') beginPlan(element,target,ev);
        if (target.action === 'plan-outbound' && journey) {
          const prior = journey;
          journey = null;
          if (prior.expires > Date.now() && prior.tier === target.tier &&
              (target.source === 'planstrip' || (target.source === 'legacy' && element.closest('#abonament-detalii')))) {
            target.source = prior.source;
          }
        }
        track(target.action, target.source, target.tier);
      }
      doc.addEventListener('click', onClick, {passive: true});
      doc.addEventListener('auxclick', onClick, {passive: true});
      const script = doc.querySelector('script[data-goatcounter]');
      if (script) script.addEventListener('load', flush);
      if (typeof root.addEventListener === 'function') root.addEventListener('pageshow', flush);
      if (typeof root.IntersectionObserver === 'function') {
        const sections = new Map();
        doc.querySelectorAll('[data-conversion-view]').forEach(element => {
          const view = element.getAttribute('data-conversion-view'), source = sourceOf(element);
          const heading = element.querySelector && element.querySelector('h2, h3, .pro-card-head');
          if (VIEWS.includes(view) && source) sections.set(heading || element, {view, source});
        });
        const observer = new root.IntersectionObserver(entries => {
          entries.forEach(entry => {
            const section = sections.get(entry.target);
            if (!section || !entry.isIntersecting || entry.intersectionRatio < 0.3) return;
            if (once('view-' + section.view)) event('funnel/view/' + section.view + '/' + section.source);
            observer.unobserve(entry.target);
          });
        }, {threshold: 0.3});
        sections.forEach((_, element) => observer.observe(element));
      }
      send({path: page, title: 'PoseidonStats', referrer, event: false});
    }
    return {mount, track, flush, access, observeLockedOffers};
  }
  return {create, campaignQuery, campaignLink};
});
