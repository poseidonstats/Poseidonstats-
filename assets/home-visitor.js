/* Daily public homepage. The full catalog uses the shared public feed from its own page. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PoseidonVisitor = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (view) {
  'use strict';
  const zone = 'Europe/Bucharest';
  const siteDay = new Intl.DateTimeFormat('sv-SE', {timeZone:zone});
  const day = value => {
    const time = Date.parse(value);
    return Number.isFinite(time) ? siteDay.format(time) : '';
  };
  const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const markets = ['prob_home','prob_draw','prob_away'];
  const probability = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
  const locales = {ro:'ro-RO',en:'en-GB',es:'es-ES',it:'it-IT',fr:'fr-FR',id:'id-ID'};
  // Keep the English home, match-list controls and offer usable while the full dictionary loads.
  const earlyEnglish = {
    "today.title": "Today’s matches",
    "today.freeOdds": "Free 1X2",
    "today.all": "All",
    "today.account": "My account",
    "today.free": "{n} free",
    "today.freeDossier": "Free dossier",
    "today.next": "Upcoming",
    "today.other": "Other matches",
    "today.missing": "Prediction unavailable",
    "today.postponed": "Postponed",
    "today.cancelled": "Cancelled",
    "today.suspended": "Suspended",
    "today.abandoned": "Abandoned",
    "today.awarded": "Awarded",
    "today.tbd": "Kick-off time unconfirmed",
    "today.locked": "Locked",
    "today.unlock": "Unlock all predictions with Basic",
    "today.stats": "Team statistics",
    "today.editorial": "Editorial analysis · Pro",
    "today.noPro": "There is no Pro analysis for this match.",
    "today.latest": "Latest published edition",

    "visitor.home.proofTitle": "Pre-match predictions. Results you can verify.",
    "visitor.home.proofLink": "See what you get with Pro",
    "comparison.basic": "What the model said (Basic)",
    "comparison.pro": "What the analysis added (Pro)",
    "comparison.resultTitle": "What happened",
    "comparison.archive": "Read the full analysis",
    "comparison.membership": "See the Pro membership",
    "comparison.webCheckout": "Continue on Patreon",
    "prematch.title": "Before kick-off",
    "comparison.title": "Basic and Pro on the same match",
    "comparison.s04bvb.basicText": "The model gave three or more goals a 54% chance and two or fewer a 46% chance.",
    "comparison.s04bvb.pick": "The main pick was under 2.5 goals.",
    "comparison.s04bvb.homeText": "Schalke had failed to score in all five Bundesliga home games.",
    "comparison.s04bvb.awayText": "Dortmund’s away record was less clear. Two of their five trips had produced at least three goals.",
    "comparison.s04bvb.result": "Schalke 0–1 Dortmund. Just one goal. The alternative pick, at least one team failing to score, also came through.",
    "comparison.s04bvb.timing": "Analysis published at 06:18 · Kick-off at 16:30 (Bucharest time)",
    'page.title.home':'POSEIDON — Football predictions today, pre-match probabilities and a verifiable track record',
    'visitor.home.freeTitle':'Free matches',
    'visitor.home.verifiedAnalyses':'Verified analyses',
    'visitor.home.free':'{n} free matches',
    'visitor.home.freeOne':'One free match',
    'visitor.home.previousEdition':'Latest published edition. The list updates when the new predictions are published.',
    'visitor.home.empty':'No free predictions have been published for today yet.',
    'visitor.home.lockedTitle':'Subscriber matches',
    'visitor.home.started':'Past kick-off times',
    'visitor.home.unlockBasic':'Unlock prediction · Basic, US$5/month on Patreon',
    'visitor.home.lockedLess':'Show fewer matches',
    'visitor.home.lockedMore':'Show {n} more',
    'dashboard.table.timezone':'Bucharest time',
    'dashboard.data.unavailable':'Data temporarily unavailable.',
    'dashboard.nav.label':'Main navigation',
    'dashboard.predictions.all':'View all predictions',
    'loading':'Loading...',
    'redesign.edition.badge':'Public sample · Pro',
    'redesign.edition.read':'Read the full analysis',
    'pro.analize.h2':'Your Pro match reports',
    'nav.abonamente':'Membership',
    'approved.nav.menu':'Menu',
    'nav.simulator':'Simulator',
    'nav.trackrecord':'Track record',
    'nav.metodologie':'Methodology',
    'faq.h2':'Frequently asked questions',
    'simplify.activation.login':'Sign in with Patreon',
    'footer.terms':'Terms & Conditions',
    'footer.privacy':'Privacy',
    'istoric.recent':'Recent results',
    'app.download':'Download on the App Store · iPhone',
    'app.store.badge':'assets/app-store/en.svg',
    'app.google.download':'Get it on Google Play · Android',
    'app.google.badge':'assets/google-play/en.svg',
    'banner.legal':'Statistical information only. The model can be wrong. Verify the source. 18+.',
    'redesign.hero.title':"Analyse today's matches with probabilities and verifiable results.",
    'redesign.hero.subtitle':'Free 1X2 for today’s matches with predictions. Get up to 5 full predictions free each day. Basic unlocks the other markets and statistical dossiers. Pro adds editorial analysis.',
    'redesign.hero.free':'See free predictions',
    'redesign.hero.pro':'See the Pro example',
    "approved.access.apps":"App access",
    "approved.access.appsText":"App subscriptions are managed separately. The store shows the price and billing period before confirmation.",
    "approved.access.billing":"Monthly billing",
    "approved.access.billingText":"Patreon charges at sign-up and renews monthly. You can cancel in your account. Access continues until the end of the period you paid for.",
    "approved.access.site":"Website access",
    "approved.access.title":"Access and payment",
    "approved.plan.basic.1":"Basic unlocks the other markets and statistical dossiers.",
    "approved.plan.basic.2":"Statistics reports with sample sizes",
    "approved.plan.basic.3":"Home and away comparisons",
    "approved.plan.basic.4":"Goals, halves and corners where data is available",
    "approved.plan.basic.5":"Simulator with member data",
    "approved.plan.free.1":"Free 1X2 for today’s matches with predictions. Get up to 5 full predictions free each day.",
    "approved.plan.free.2":"Eligible free reports",
    "approved.plan.free.3":"Access to public results",
    "approved.plan.pro.1":"Everything in Basic",
    "approved.plan.pro.2":"Editorial analysis for selected matches",
    "approved.plan.pro.3":"Editorial selection and model probability",
    "approved.plan.pro.4":"League frequency for the same market",
    "approved.plan.pro.5":"Pro selection record",
    "approved.plan.pro.6":"Editorial verdict and result verification",
    "approved.plans.scope":"These prices are for the website. App subscriptions are purchased separately.",
    "conversion.basic.body":"Basic unlocks the other markets and statistical dossiers.",
    "conversion.basic.cta":"Choose Basic",
    "conversion.details":"Compare all benefits",
    "conversion.free.body":"Free 1X2 for today’s matches with predictions. Get up to 5 full predictions free each day.",
    "conversion.free.cta":"View free",
    "conversion.free.name":"Free",
    "conversion.note":"Prices in USD · Payment via Patreon · cancel anytime.",
    "conversion.paypal":"Card declined by your bank? On the Patreon page you can also pay with PayPal.",
    "conversion.plans.membertitle":"More context with Pro",
    "conversion.pro.body":"Everything in Basic + written analysis: form, absences, context and pitfalls.",
    "conversion.pro.cta":"Choose Pro",
    "conversion.sample":"Read a complete analysis",
    "conversion.sample.member":"View reviewed analyses",
    "dashboard.access.free":"FREE",
    "dashboard.access.locked":"Members",
    "dashboard.analysis.readarchive":"Read archived analyses",
    "dashboard.leagues.all":"All leagues",
    "dashboard.market.away":"Away team away",
    "dashboard.market.btts":"Both teams to score",
    "dashboard.market.ft":"Full time {score}",
    "dashboard.market.history":"Market history",
    "dashboard.market.home":"Home team at home",
    "dashboard.market.ht":"Half time {score}",
    "dashboard.market.ht_over_0_5":"First-half goal",
    "dashboard.market.label":"Market",
    "dashboard.market.model":"Model estimate",
    "dashboard.market.noArchive":"Archived predictions for this day are unavailable.",
    "dashboard.market.noEstimate":"Estimate unavailable",
    "dashboard.market.noHistory":"History unavailable",
    "dashboard.market.over_2_5":"Over 2.5 goals",
    "dashboard.market.result.away":"Result 2 · Away",
    "dashboard.market.result.draw":"Result X · Draw",
    "dashboard.market.result.hit":"Market hit",
    "dashboard.market.result.home":"Result 1 · Home",
    "dashboard.market.result.miss":"Market missed",
    "dashboard.market.result.unavailable":"Result unconfirmed or unavailable",
    "dashboard.market.sample":"{hits} of {n} matches",
    "dashboard.market.today":"Today",
    "dashboard.market.yesterday":"Yesterday",
    "dashboard.nav.analysis":"Analysis",
    "dashboard.nav.home":"Home",
    "dashboard.table.access":"Access",
    "dashboard.table.count":"{shown} of {total} matches · {free} free",
    "dashboard.table.empty":"No matches for these filters.",
    "dashboard.table.error":"Public data could not load. Reload the page.",
    "dashboard.table.match":"Match",
    "dashboard.table.rawnote":"1/X/2: raw model probabilities, without empirical remapping.",
    "dashboard.table.statsOnly":"Match stats only",
    "dashboard.table.time":"Time",
    "dashboard.watch.empty":"You aren’t following any matches yet.",
    "dashboard.watch.error":"This browser could not save the list.",
    "dashboard.watch.follow":"Follow",
    "dashboard.watch.remove":"Remove",
    "dashboard.watch.saved":"Following",
    "dashboard.watch.scope":"This list is saved in this browser. The result is for the followed market.",
    "dashboard.watch.title":"Followed matches",
    "footer.contact":"Contact:",
    "matchlist.archiveDossierUnavailable":"Dossier unavailable in the archive",
    "matchlist.back":"Back to matches",
    "matchlist.basicOffer":"Basic: all available matches, USD 5/month",
    "matchlist.basicPro":"Basic / Pro",
    "matchlist.bttsShort":"BTTS",
    "matchlist.bttsYes":"BTTS: Yes",
    "matchlist.clearSearch":"Clear search",
    "matchlist.collapse":"Collapse all",
    "matchlist.competitionCount":"{n} competitions",
    "matchlist.competitions":"Competitions",
    "matchlist.confirmed":"Confirmed",
    "matchlist.date":"Match date",
    "matchlist.dossierLoadError":"The dossier could not be loaded.",
    "matchlist.dossierUnavailable":"The match dossier is unavailable.",
    "matchlist.estimated":"Predicted score",
    "matchlist.expand":"Expand all",
    "matchlist.favorite":"Add or remove from favorites: {match}",
    "matchlist.favoriteStore":"This browser could not save your favorites.",
    "matchlist.favorites":"Favorites",
    "matchlist.final":"Final score",
    "matchlist.followMarket":"Follow market",
    "matchlist.followedMarketScope":"Follow a market here to see its outcome. The star saves the match to Favorites. Both lists are saved in this browser.",
    "matchlist.followedMarkets":"Followed markets",
    "matchlist.free":"Free",
    "matchlist.freeDaily":"Get up to 5 full predictions free each day",
    "matchlist.halfShort":"1st-half goal",
    "matchlist.halfUnavailable":"Half-time score unavailable",
    "matchlist.listCount":"{shown} matches · {leagues} competitions",
    "matchlist.marketAway":"Away (2)",
    "matchlist.marketDraw":"Draw (X)",
    "matchlist.marketFollowed":"Market followed",
    "matchlist.marketHome":"Home (1)",
    "matchlist.marketTracking":"Market tracking",
    "matchlist.matchCount":"{n} matches",
    "matchlist.missed":"Missed",
    "matchlist.models":"Model probabilities",
    "matchlist.noFavorites":"No favorite matches for this date.",
    "matchlist.noSelection":"Selection unavailable",
    "matchlist.oneCompetition":"1 competition",
    "matchlist.oneMatch":"1 match",
    "matchlist.overShort":"Over 2.5",
    "matchlist.preview":"Test version · Unpublished",
    "matchlist.retryDossier":"Try again",
    "matchlist.scheduled":"Scheduled",
    "matchlist.score":"Score",
    "matchlist.selection":"Selection",
    "matchlist.subtitle":"Predictions and model probabilities",
    "matchlist.title":"Match list",
    "matchlist.unavailable":"Unconfirmed result",
    "nav.istoric":"History",
    "nav.ligi":"By league",
    "nav.predictii":"Predictions",
    "plans.per":"/ month",
    "redesign.nav.results":"Results",
    "simplify.activation.body":"After choosing a subscription, return to the site and sign in with the same Patreon account. Discord is optional.",
    "simplify.search.empty":"No matches for this search.",
    "simplify.search.label":"Search for a team",
    "simplify.search.placeholder":"Team name",
    "tagline":"Probabilities published before kick-off · <strong>verifiable track record</strong> · public dataset",
  };

  function compactRoute(location) {
    return ['/', '/index', '/index.html'].includes(location.pathname);
  }

  function dailyFixtures(data, today, include) {
    if (!Array.isArray(data?.matches) || !validDay(today)) return [];
    const rows = data.matches.filter(row => row && include(row) && day(row.match_date) === today &&
      Number.isSafeInteger(row.fixture_id) && row.fixture_id > 0 &&
      typeof row.home_team === 'string' && row.home_team.trim() &&
      typeof row.away_team === 'string' && row.away_team.trim());
    rows.sort((a,b) => Date.parse(a.match_date) - Date.parse(b.match_date) || a.fixture_id - b.fixture_id);
    return [...new Map(rows.map(row => [row.fixture_id,row])).values()];
  }

  function selectFreeMatches(data, today) {
    return dailyFixtures(data,today,row => row.free === true && row.locked !== true &&
      markets.every(key => probability(row[key]))).slice(0,5);
  }

  function selectLockedMatches(data, today) {
    return dailyFixtures(data,today,row => row.locked === true && row.free !== true);
  }

  function splitLockedMatches(rows, query, now) {
    const fold = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
    const term = fold(query);
    const upcoming = [], started = [];
    for (const row of rows) {
      if (term && !fold(row.home_team + ' ' + row.away_team).includes(term)) continue;
      if (Date.parse(row.match_date) > now) upcoming.push(row);
      else started.push(row);
    }
    return {upcoming, started};
  }

  function validatedExportTime(data) {
    const stamp = data?.generated_at;
    if (typeof stamp !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/i.test(stamp)) return NaN;
    const time = Date.parse(stamp);
    const rows = data.matches, free = data.freemium?.free, locked = data.freemium?.locked;
    if (!Number.isFinite(time) || time > Date.now() || !Array.isArray(rows) || !rows.length ||
        data.n_matches !== rows.length || !Number.isInteger(free) || free < 0 || free > 5 ||
        !Number.isInteger(locked) || locked < 0 || free + locked !== rows.length) return NaN;
    if (rows.filter(m => m?.locked === true && m.free !== true).length !== locked ||
        selectFreeMatches(data,siteDay.format(time)).length !== free) return NaN;
    return time;
  }

  function verifiedBundle(bundle) {
    if (bundle?.schema!==1 || !validDay(bundle.day) || !Number.isFinite(validatedExportTime(bundle.predictions)) ||
        bundle.day!==day(bundle.generated_at) || bundle.generated_at!==bundle.predictions.generated_at ||
        bundle.prematch?.day!==bundle.day || !Array.isArray(bundle.prematch.pro_fixtures) ||
        !Array.isArray(bundle.samples?.samples)) return false;
    const listed=new Set([...bundle.predictions.matches,...(bundle.predictions.schedule || [])]
      .filter(row=>day(row?.match_date)===bundle.day).map(row=>row.fixture_id));
    const pro=bundle.prematch.pro_fixtures;
    if (new Set(pro).size!==pro.length || !pro.every(id=>Number.isSafeInteger(id) && id>0 && listed.has(id))) return false;
    const samples=bundle.samples.samples;
    if (!samples.every(entry=>entry?.day===bundle.day && listed.has(entry.fixture_id) &&
        day(entry.match_date)===bundle.day && Array.isArray(entry.languages))) return false;
    if (bundle.tactical!==null && (bundle.tactical?.day!==bundle.day ||
        !samples.some(entry=>entry.fixture_id===bundle.tactical.fixture_id))) return false;
    return bundle.results===null || bundle.results?.day===bundle.day && Array.isArray(bundle.results.results);
  }

  function selectSample(payload, today) {
    const item = payload?.item, match = item?.match, kickoff = Date.parse(match?.match_date);
    if (!validDay(today) || payload?.date !== today || day(match?.match_date) !== today
      || Date.parse(item?.provenance?.original_kickoff_utc) !== kickoff
      || !Number.isSafeInteger(match?.fixture_id) || match.fixture_id < 1
      || ![match.home, match.away, match.league].every(value => typeof value === 'string' && value.trim())) return null;
    return match;
  }

  if (!view) return {compactRoute, selectFreeMatches, selectLockedMatches, splitLockedMatches, selectSample, verifiedBundle};
  const doc = view.document, html = doc.documentElement;
  html.classList.add('visitor-no-sample');
  html.classList.toggle('visitor-compact',compactRoute(view.location));
  let predictions, history, readyDay = '', liveDay = '', revision = 0;
  let bundle = null, bundleSignature = '';
  const publishedBoard = () => doc.querySelector('[data-today-board]')?.dataset?.todayBoard !== undefined;
  const publishedCatalog = () => /^\/meciuri(?:\.html)?\/?$/.test(view.location.pathname) && Boolean(doc.querySelector('[data-match-catalog]'));
  const sampleDay = () => publishedBoard() ? bundle?.day || '' : siteDay.format(Date.now());
  let predictionRequest, sampleInFlightDay = '', currentSample = null, sampleLanguage = '';
  let alignComparison = view.location.hash === '#comparatie-basic-pro';
  function alignComparisonLink() {
    if (!alignComparison) return;
    view.requestAnimationFrame(() => {
      if (alignComparison) doc.getElementById('comparatie-basic-pro')?.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  const tr = (key, vars = {}, fallbackText = key) => {
    const translated = view.t?.(key);
    const fallback = html.lang === 'en' ? englishText(key) : null;
    return Object.entries(vars).reduce((text,[name,value]) => text.replace(`{${name}}`, value),
      translated && translated !== key ? translated : fallback ?? fallbackText);
  };
  const locale = () => locales[html.lang] || locales.ro;
  const formatDate = (value, options) => new Intl.DateTimeFormat(locale(),{timeZone:zone,...options}).format(value);
  const clock = value => new Intl.DateTimeFormat(locale(),{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(Date.parse(value));
  const text = (tag, content, className) => {
    const el = doc.createElement(tag);
    el.textContent = content;
    if (className) el.className = className;
    return el;
  };

  function hasCatalogAccess() {
    const member = view.PoseidonMembers;
    return ['basic','pro'].includes(member?.tier?.()) || Boolean(member?.webFreeDay?.());
  }

  function syncView() {
    const link = doc.querySelector('[data-visitor-member-pro]');
    if (link) link.hidden = !(view.PoseidonMembers?.tier?.() === 'pro' || view.PoseidonMembers?.webFreeDay?.());
    const access = hasCatalogAccess();
    if (predictions && html.classList.contains('visitor-catalog-access') !== access) renderMatches();
    html.classList.toggle('visitor-catalog-access',access);
  }

  function explicitLanguage() {
    const search = view.location.search;
    const lang = search ? new URLSearchParams(search).get('lang') : null;
    return Object.hasOwn(locales,lang) ? lang : null;
  }

  function syncLinks(lang = explicitLanguage() ?? (html.lang || 'ro'), selector = '[data-visitor-language]') {
    for (const link of doc.querySelectorAll(selector)) {
      const url = new URL(link.href,view.location.href);
      if (url.origin !== view.location.origin) continue;
      url.searchParams.set('lang',lang);
      link.href = url.href;
    }
  }

  function englishText(key) {
    return Object.hasOwn(earlyEnglish,key) ? earlyEnglish[key] : null;
  }

  function bootstrapLanguage() {
    const lang = explicitLanguage();
    const catalog = doc.querySelector('[data-match-catalog]');
    if (!lang || !(catalog || doc.querySelector('[data-compact-home]'))) return;
    syncLinks(lang, catalog
      ? '#home-nav a[href]:not([href^="#"]):not([hreflang]), footer a[href]:not([href^="#"]):not([hreflang])'
      : undefined);
    if (lang !== 'en') return;
    html.lang = lang;
    for (const element of doc.querySelectorAll('[data-i18n]')) {
      const value = englishText(element.getAttribute('data-i18n'));
      if (value?.includes('<')) element.innerHTML = value; // Trusted copy bundled with this release.
      else if (value) element.textContent = value;
    }
    for (const element of doc.querySelectorAll('[data-i18n-attr]')) {
      for (const pair of element.getAttribute('data-i18n-attr').split(',')) {
        const [attr,key] = pair.split(':');
        const value = englishText(key);
        if (value) element.setAttribute(attr,value);
      }
    }
    const title = doc.querySelector('title[data-page-title]');
    const value = englishText(title?.getAttribute('data-page-title'));
    if (value) title.textContent = value;
  }

  let remainingLocked = [];
  let startedLocked = [];
  let nextLockedKickoff = Infinity;
  let linkedSample = null;
  const basicMatchKey = 'poseidon.basic.match';

  function rememberBasicMatch(event) {
    const link = event.target.closest?.('a.visitor-unlock');
    if (!link || event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const edition = day(predictions?.generated_at), fixture = Number(link.dataset.fixture);
    if (!edition || !Number.isSafeInteger(fixture) || fixture < 1) return;
    try { view.localStorage.setItem(basicMatchKey,JSON.stringify({edition,fixture})); } catch (_) {}
  }

  // Called after the catalog's access check and first render; only the login callback sets this tab's return target.
  function resumeBasicMatch(memberPredictions) {
    if (view.location.hash !== '#meci-ales') return;
    const url = new URLSearchParams(view.location.search);
    const explicit = url.has('fixture') || url.has('zi');
    let selection;
    try {
      if (explicit) {
        selection = {edition:url.get('zi'),fixture:Number(url.get('fixture'))};
      } else {
        const raw = view.sessionStorage.getItem(basicMatchKey);
        view.sessionStorage.removeItem(basicMatchKey);
        selection = JSON.parse(raw);
      }
      url.delete('fixture');
      url.delete('zi');
      const query = url.toString();
      view.history.replaceState(view.history.state,'',view.location.pathname + (query ? '?' + query : ''));
    } catch (_) { return; }
    if (!selection || selection.edition !== (day(memberPredictions?.generated_at) || siteDay.format(Date.now())) ||
        !Number.isSafeInteger(selection.fixture) || selection.fixture < 1) return;
    const row = memberPredictions?.matches?.find(match => match.fixture_id === selection.fixture &&
      match.locked !== true && day(match.match_date) === selection.edition);
    if (!row) return;
    view.PoseidonDashboard.revealMatch(doc,row);
    const card = `#matches .match-report[data-fid="${row.fixture_id}"]`;
    const dossier = explicit && doc.querySelector(`${card} button[data-dossier-fixture="${row.fixture_id}"]`);
    if (dossier) {
      dossier.click();
      return;
    }
    const heading = doc.querySelector(`${card} .match-header`);
    heading?.focus({preventScroll:true});
    heading?.scrollIntoView({block:'center'});
  }

  function lockedRow(row,offerBasic) {
    const li = doc.createElement('li');
    const time = text('time',clock(row.match_date),'visitor-time');
    time.dateTime = row.match_date;
    const name = doc.createElement('div');
    name.className = 'visitor-fixture';
    const teams = `${row.home_team} – ${row.away_team}`;
    name.append(text('small',row.league || ''),text('strong',teams));
    if (linkedSample?.fixture_id === row.fixture_id && linkedSample.day === day(row.match_date)) {
      const label = tr('matchlist.readFreePro',{},'Citește analiza Pro gratuită');
      const link = text('a',label,'visitor-unlock');
      link.href = 'analize/meci/' + row.fixture_id + '/' + (linkedSample.articleLanguage || html.lang) + '.html';
      link.dataset.conversion = 'sample';
      link.dataset.conversionSource = 'locked-match';
      name.append(link);
      li.append(time,name);
      return li;
    }
    if (offerBasic) {
      const label = tr('visitor.home.unlockBasic',{},'Deblochează predicția · Basic, 5 USD/lună pe Patreon');
      const link = text('a',label,'visitor-unlock');
      link.href = 'https://www.patreon.com/checkout/PoseidonPredictions?rid=28975826';
      link.target = '_blank';
      link.rel = 'noopener';
      link.setAttribute('aria-label',label + ' · ' + teams);
      link.dataset.conversion = 'plan-outbound';
      link.dataset.conversionSource = 'locked-match';
      link.dataset.conversionTier = 'basic';
      link.dataset.fixture = String(row.fixture_id);
      name.append(link);
    }
    const lock = text('span','🔒','visitor-lock');
    lock.setAttribute('aria-hidden','true');
    li.append(time,name,lock);
    return li;
  }

  function lockedRows(rows,edition) {
    const offerBasic = edition === siteDay.format(Date.now()) && !hasCatalogAccess();
    return rows.map(row => lockedRow(row,offerBasic));
  }

  function updateLockedDisclosure() {
    const more = doc.querySelector('[data-visitor-locked-more]');
    const rest = doc.querySelector('[data-visitor-locked-rest]');
    const toggle = doc.querySelector('[data-visitor-locked-toggle]');
    toggle.textContent = more.open ? tr('visitor.home.lockedLess') : tr('visitor.home.lockedMore',{n:remainingLocked.length});
    if (more.open && rest.childElementCount === 0) rest.replaceChildren(...lockedRows(remainingLocked,more.dataset.day));
    view.PoseidonConversion?.observeLockedOffers?.(doc.querySelector('[data-compact-home]'), more.dataset.day);
  }

  function renderLocked(data,edition,earlierDate) {
    const section = doc.querySelector('[data-visitor-locked]');
    if (!section) return;
    const rows = selectLockedMatches(data,edition);
    section.hidden = !rows.length;
    const search = section.querySelector('[data-visitor-team-search]');
    const groups = splitLockedMatches(rows,search.value || '',earlierDate ? -Infinity : Date.now());
    const {upcoming, started} = groups;
    nextLockedKickoff = earlierDate || !upcoming.length ? Infinity : Date.parse(upcoming[0].match_date);
    section.querySelector('[data-visitor-search-empty]').hidden = !!(upcoming.length || started.length);
    const first = doc.querySelector('[data-visitor-locked-first]');
    first.replaceChildren(...lockedRows(upcoming.slice(0,3),edition));
    const count = new Intl.NumberFormat(locale()).format(rows.length);
    section.querySelector('[data-visitor-locked-count]').textContent = earlierDate ? `${count} · ${earlierDate}` : count;
    remainingLocked = upcoming.slice(3);
    const more = doc.querySelector('[data-visitor-locked-more]');
    more.hidden = !remainingLocked.length;
    if (more.dataset.day !== edition || more.hidden) more.open = false;
    more.dataset.day = edition;
    doc.querySelector('[data-visitor-locked-rest]').replaceChildren();
    startedLocked = started.reverse();
    const past = section.querySelector('[data-visitor-started]');
    past.hidden = !startedLocked.length;
    if (past.dataset.day !== edition || past.hidden) past.open = false;
    const term = (search.value || '').trim();
    if (term && !upcoming.length && started.length && past.dataset.search !== term) {
      past.open = true;
      past.dataset.search = term;
    } else if (past.dataset.search && (!term || upcoming.length || !started.length)) {
      past.open = false;
      delete past.dataset.search;
    }
    past.dataset.day = edition;
    section.querySelector('[data-visitor-started-count]').textContent = '(' + new Intl.NumberFormat(locale()).format(startedLocked.length) + ')';
    const pastList = section.querySelector('[data-visitor-started-list]');
    pastList.replaceChildren(...(past.open ? lockedRows(startedLocked,edition) : []));
    updateLockedDisclosure();
  }

  function renderMatches() {
    if (view.PoseidonToday && doc.querySelector('[data-today-board]')) {
      view.PoseidonToday.update(predictions,readyDay,bundle);
      alignComparisonLink();
      return;
    }
    const list = doc.querySelector('[data-visitor-matches]');
    if (!list || publishedCatalog()) return;
    const today = siteDay.format(Date.now());
    const edition = day(predictions?.generated_at);
    const previous = Boolean(edition && edition < today);
    view.PoseidonTicketSearch?.update(edition === today ? predictions : null,today,readyDay === today,linkedSample);
    const date = formatDate(edition ? Date.parse(predictions.generated_at) : Date.now(),
      {weekday:'long', day:'numeric', month:'long', year:'numeric'});
    const dateEl = doc.querySelector('[data-visitor-today]');
    dateEl.dateTime = edition || today;
    dateEl.textContent = date;
    renderLocked(predictions,edition,previous ? date : '');
    const rows = selectFreeMatches(predictions,edition), status = doc.querySelector('[data-visitor-status]');
    const title = doc.querySelector('[data-visitor-free-title]');
    const titleKey = rows.length > 1 ? 'visitor.home.free' : rows.length ? 'visitor.home.freeOne' : 'visitor.home.freeTitle';
    title.dataset.i18n = titleKey;
    title.dataset.i18nVars = JSON.stringify({n:rows.length});
    title.textContent = tr(titleKey,{n:rows.length});
    const statusKey = previous ? 'visitor.home.previousEdition' : readyDay !== today ? 'loading'
      : edition ? 'visitor.home.empty' : 'dashboard.data.unavailable';
    status.dataset.i18n = statusKey;
    status.dataset.i18nVars = JSON.stringify({date});
    status.textContent = tr(statusKey,{date});
    status.hidden = !previous && rows.length > 0;
    const fmt = new Intl.NumberFormat(locale(),{style:'percent',maximumFractionDigits:1});
    const dossier = view.PoseidonDossier;
    const publicDossiers = previous ? null : dossier?.publicFixtureIds(predictions);
    list.replaceChildren(...rows.map(row => {
      const li = doc.createElement('li');
      const time = text('time',clock(row.match_date),'visitor-time');
      time.dateTime = row.match_date;
      const name = doc.createElement('div');
      name.className = 'visitor-fixture';
      name.append(text('small',row.league || ''));
      const link = previous ? null : dossier?.button(row,publicDossiers?.has(row.fixture_id),{list:true});
      if (link) name.insertAdjacentHTML('beforeend',link);
      else name.append(text('strong',`${row.home_team} – ${row.away_team}`));
      const probs = doc.createElement('div');
      probs.className = 'visitor-probs';
      markets.forEach((key,index) => {
        const label = text('span',['1 ','X ','2 '][index]);
        label.append(text('b',fmt.format(row[key])));
        probs.append(label);
      });
      name.append(probs);
      li.append(time,name);
      if (link) {
        const arrow = text('span','›','visitor-arrow');
        arrow.setAttribute('aria-hidden','true');
        li.append(arrow);
      }
      return li;
    }));
    alignComparisonLink();
  }

  function loadPublicPredictions(refresh = false) {
    const today = siteDay.format(Date.now());
    if (predictionRequest?.day === today) return predictionRequest.promise;
    if (!publishedBoard() && !publishedCatalog() && !refresh && readyDay === today && day(predictions?.generated_at) === today) return Promise.resolve(predictions);
    const controller = new AbortController();
    const request = {day:today};
    predictionRequest = request;
    const deadline = view.setTimeout(() => controller.abort(),8000);
    request.promise = (async () => {
      try {
        const useBundle = publishedBoard() || publishedCatalog();
        const response = await view.fetch(useBundle ? 'data/home-edition.json' : 'data/predictions.json',{credentials:'omit',cache:'no-cache',signal:controller.signal});
        if (!response.ok) throw new Error('Public predictions unavailable');
        const payload = await response.json();
        if (useBundle && !verifiedBundle(payload)) throw new Error('Incomplete homepage edition');
        const data = useBundle ? payload.predictions : payload;
        if (predictionRequest !== request || siteDay.format(Date.now()) !== today) return null;
        const generated = validatedExportTime(data);
        if (!Number.isFinite(generated)) throw new Error('Invalid public edition');
        if (predictions && (generated < Date.parse(predictions.generated_at) ||
            !useBundle && generated === Date.parse(predictions.generated_at))) return predictions;
        const previous=bundle;
        if (useBundle) {
          const signature=JSON.stringify(payload);
          if (signature===bundleSignature) return predictions;
          bundleSignature=signature;
          bundle=payload;
        }
        predictions = data;
        view.PoseidonDossier?.setPublicPredictions(data);
        if (publishedBoard()) void renderSample();
        if (publishedCatalog() && previous && previous.day!==bundle.day) {
          view.dispatchEvent(new Event('poseidon:published-edition'));
        }
        return data;
      } catch (_) {
        // Keep the last published edition on transient errors, identified by its actual date.
        return predictions ?? null;
      } finally {
        view.clearTimeout(deadline);
        if (predictionRequest === request) {
          predictionRequest = null;
          if (siteDay.format(Date.now()) === today) {
            readyDay = today;
            renderMatches();
          }
        }
      }
    })();
    return request.promise;
  }

  function hideLegacySample(unavailable) {
    html.classList.toggle('visitor-no-sample',unavailable);
    for (const id of ['exemplu-pro','exemplu-pro-source']) {
      const section = doc.getElementById(id);
      if (section) section.hidden = unavailable;
    }
  }

  async function publishedSamples(today) {
    if (publishedBoard()) return bundle?.day===today ? bundle.samples.samples : [];
    const response = await view.fetch('data/public-pro-samples.json',{credentials:'omit',cache:'no-cache',
      signal:AbortSignal.timeout(5000)});
    if (!response.ok) return [];
    const manifest = await response.json();
    return manifest.samples?.filter(row => row.day === today && day(row.match_date) === today &&
      Number.isSafeInteger(row.fixture_id) && row.fixture_id > 0 && Array.isArray(row.languages) &&
      row.home_team && row.away_team && row.league) ?? [];
  }

  async function renderSample() {
    const card = doc.querySelector('[data-visitor-sample]'), dossier = view.PoseidonDossier;
    if (!card || !dossier) return;
    const today = sampleDay(), run = ++revision, lang = html.lang;
    if (!today) {card.hidden=true;return;}
    const active = () => run === revision && lang === html.lang && sampleDay() === today;
    const article = card.querySelector('[data-visitor-sample-link]');
    const action = card.querySelector('[data-visitor-sample-action]');
    const pick = card.querySelector('[data-visitor-sample-pick]');
    const published = publishedSamples(today).catch(() => []);
    const entry = published.then(rows=>rows.find(row=>row.languages.includes(lang)) || null);
    function showLink(row,articleLanguage=lang) {
      if (row) article.href = 'analize/meci/' + row.fixture_id + '/' + articleLanguage + '.html';
      article.hidden = !row;
      action.hidden = !!row;
      if (linkedSample?.fixture_id !== row?.fixture_id || linkedSample?.day !== row?.day || (row && linkedSample?.articleLanguage!==articleLanguage)) {
        linkedSample = row ? {...row,articleLanguage} : null;
        if (predictions) renderMatches();
      }
    }
    sampleInFlightDay = today;
    const keepCard = currentSample && day(currentSample.match_date) === today && sampleLanguage === lang;
    if (!keepCard) {
      card.hidden = true;
      hideLegacySample(true);
    }
    try {
      const publicB=view.PoseidonPublicEditorial;
      if (publicB) {
        const reportLang=publicB.language(lang);
        const sample=(await published).find(row=>row.languages.includes(reportLang));
        if (!active()) return;
        const tactical=await publicB.forEntry(sample,reportLang,publishedBoard() ? bundle.tactical : undefined);
        if (!active()) return;
        if (tactical) {
          publicB.renderCard(card,tactical,lang);
          currentSample=sample;
          sampleLanguage=lang;
          showLink(sample,reportLang);
          hideLegacySample(false);
          card.hidden=false;
          return;
        }
        publicB.clearCard(card);
      }
      const available = selectSample(await dossier.samplePayload(today),today);
      if (!active()) return;
      if (!available || publishedBoard() && !(await published).some(row=>row.fixture_id===available.fixture_id &&
          Date.parse(row.match_date)===Date.parse(available.match_date))) throw new Error('Public analysis is unavailable');
      const selection = await dossier.mountPublicSample(card.querySelector('[data-visitor-sample-reader]'),
        {dataset:{sampleFixture:available.fixture_id,sampleDay:today}}, lang, day(predictions?.generated_at) === today ? predictions : null, history, action);
      if (!active()) return;
      if (!selection?.market) throw new Error('Public selection is unavailable');
      card.querySelector('[data-visitor-sample-title]').textContent = `${available.home} – ${available.away}`;
      const date = formatDate(Date.parse(available.match_date),{day:'numeric',month:'short',year:'numeric'});
      card.querySelector('[data-visitor-sample-meta]').textContent = `${available.league} · ${date} · ${clock(available.match_date)}`;
      pick.textContent = selection.market;
      pick.hidden = false;
      showLink(null);
      currentSample = available;
      sampleLanguage = lang;
      hideLegacySample(false);
      card.hidden = false;
      const row = await entry;
      if (active() && row?.fixture_id === available.fixture_id) showLink(row);
    } catch (_) {
      const row = await entry;
      if (!active()) return;
      if (row) {
        card.querySelector('[data-visitor-sample-title]').textContent = row.home_team + ' – ' + row.away_team;
        const date = formatDate(Date.parse(row.match_date),{day:'numeric',month:'short',year:'numeric'});
        card.querySelector('[data-visitor-sample-meta]').textContent = row.league + ' · ' + date + ' · ' + clock(row.match_date);
        pick.hidden = true;
        showLink(row);
        card.hidden = false;
        currentSample = row;
        sampleLanguage = lang;
        hideLegacySample(false);
      } else {
        card.hidden = true;
        currentSample = null;
        hideLegacySample(true);
      }
    } finally {
      if (run === revision) {
        sampleInFlightDay = '';
        view.PoseidonToday?.restoreSamplePosition?.();
      }
      alignComparisonLink();
    }
  }

  function syncDay(refresh = false) {
    const today = siteDay.format(Date.now());
    if (liveDay !== today || Date.now() >= nextLockedKickoff) {
      liveDay = today;
      renderMatches();
    }
    void loadPublicPredictions(refresh);
    view.PoseidonToday?.tick();
    const selectedDay=sampleDay();
    if (selectedDay && sampleInFlightDay !== selectedDay && day(currentSample?.match_date) !== selectedDay) void renderSample();
  }

  function refreshLanguage() {
    syncLinks();
    renderMatches();
    if (liveDay) void renderSample();
  }

  function catalogSampleLink(entry) {
    const section=doc.getElementById('exemplu-pro');
    const original=section?.querySelector('[data-dashboard-pro-summary]');
    if (!original) return;
    let link=section.querySelector('[data-published-sample-link]');
    original.hidden=Boolean(entry);
    if (!entry) {link?.remove();return;}
    const language=entry.languages.includes(html.lang) ? html.lang : entry.languages.find(lang=>Object.hasOwn(locales,lang));
    if (!language) {hideLegacySample(true);return;}
    if (!link) {
      link=doc.createElement('a');
      link.className='dashboard-text-link';
      link.dataset.publishedSampleLink='';
      section.append(link);
    }
    link.href='analize/meci/'+entry.fixture_id+'/'+language+'.html';
    link.textContent=entry.home_team+' – '+entry.away_team+' →';
    section.hidden=false;
    html.classList.remove('visitor-no-sample');
    const duplicate=doc.getElementById('exemplu-pro-source');
    if (duplicate) duplicate.hidden=true;
  }

  async function guardCatalogSample() {
    await loadPublicPredictions();
    const edition=bundle?.day, entry=bundle?.samples.samples[0];
    const marker=doc.querySelector('#exemplu-pro [data-sample-fixture]');
    if (!entry) {catalogSampleLink(null);hideLegacySample(true);return;}
    const fallback=()=>catalogSampleLink(entry);
    if (!marker || marker.dataset.sampleDay!==edition || Number(marker.dataset.sampleFixture)!==entry.fixture_id ||
        !view.PoseidonDossier) {fallback();return;}
    try {
      const sample=selectSample(await view.PoseidonDossier.samplePayload(edition),edition);
      if (edition!==bundle?.day) return;
      if (sample?.fixture_id!==entry.fixture_id) {fallback();return;}
      catalogSampleLink(null);
      hideLegacySample(false);
    } catch { if (edition===bundle?.day) fallback(); }
  }

  function mount() {
    if (!doc.querySelector('[data-compact-home]')) {
      if (doc.querySelector('[data-match-catalog]')) {
        guardCatalogSample();
        view.addEventListener('pageshow',guardCatalogSample);
        view.addEventListener('online',guardCatalogSample);
        doc.addEventListener('change',event=>{
          if (event.target.matches?.('.lang-select')) void guardCatalogSample();
        });
        doc.addEventListener('visibilitychange',() => {if (!doc.hidden) guardCatalogSample();});
        view.setInterval(() => {if (!doc.hidden) guardCatalogSample();},60000);
      }
      return;
    }
    doc.querySelector('[data-visitor-locked-more]')?.addEventListener('toggle',updateLockedDisclosure);
    doc.querySelector('[data-visitor-team-search]')?.addEventListener('input', renderMatches);
    doc.querySelector('[data-visitor-started]')?.addEventListener('toggle',event => {
      const past = event.currentTarget;
      const list = past.querySelector('[data-visitor-started-list]');
      if (past.open && !list.childElementCount) list.replaceChildren(...lockedRows(startedLocked,past.dataset.day));
    });
    doc.addEventListener('click',rememberBasicMatch);
    doc.addEventListener('auxclick',rememberBasicMatch);
    for (const event of ['pointerdown','wheel','keydown']) {
      view.addEventListener(event,() => {alignComparison = false;},{passive:true});
    }
    view.addEventListener('hashchange',() => {
      alignComparison = view.location.hash === '#comparatie-basic-pro';
      alignComparisonLink();
    });
    const memberBar = doc.getElementById('members-bar');
    if (memberBar) new MutationObserver(syncView).observe(memberBar,{attributes:true,attributeFilter:['data-account-state']});
    for (const event of ['storage','pageshow']) view.addEventListener(event,syncView);
    doc.addEventListener('change',event => {
      if (!event.target.matches('.lang-select')) return;
      refreshLanguage();
    });
    view.addEventListener('poseidon:dictionary-ready',refreshLanguage);
    syncView();
    Promise.resolve(view.i18nGata?.()).then(() => {syncLinks();syncDay();});
    doc.addEventListener('visibilitychange',() => {if (!doc.hidden) syncDay();});
    view.addEventListener('pageshow',() => syncDay());
    view.addEventListener('online',() => syncDay(true));
    view.setInterval(() => {if (!doc.hidden) syncDay();},60000);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded',mount);
  else mount();
  return {compactRoute, selectFreeMatches, selectLockedMatches, selectSample, bootstrapLanguage, englishText, loadPublicPredictions, publishedPredictions:()=>bundle?.predictions, editionDay:()=>bundle?.day, resumeBasicMatch, setPublicHistory(journal) {
    history = journal;
  }};
});
