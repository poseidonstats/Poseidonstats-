/* Search the same edition as the public fixture list and reuse its access checks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PoseidonTicketSearch = factory(root);
})(typeof window === 'undefined' ? null : window, function (root) {
  'use strict';
  const clockZone = 'Europe/Bucharest';
  const siteDate = new Intl.DateTimeFormat('sv-SE', {timeZone:clockZone});
  const pageSize = 5;
  const copy = {
    ro:{title:'Verifică meciul de pe bilet',placeholder:'Caută o echipă',tryTeam:'Încearcă',started:'Start depășit',empty:'Niciun meci al acestei echipe în ediția de azi.',pending:'Se încarcă meciurile de azi…',missing:'Ediția de azi nu este disponibilă momentan.',sample:'Citește analiza Pro gratuită',basic:'Deschide dosarul statistic',unlock:'Deblochează dosarul · Basic, 5 USD/lună pe Patreon',proOffer:'Vezi abonamentul Pro · 20 USD/lună',pro:'Deschide analiza Pro',more:'Mai multe rezultate'},
    en:{title:'Check a match on your slip',placeholder:'Search for a team',tryTeam:'Try',started:'Past kick-off',empty:'No matches for this team in today’s edition.',pending:'Loading today’s matches…',missing:'Today’s edition is currently unavailable.',sample:'Read the free Pro analysis',basic:'Open the statistical report',unlock:'Unlock the report · Basic, US$5/month on Patreon',proOffer:'View Pro membership · US$20/month',pro:'Open the Pro analysis',more:'More results'},
    es:{title:'Consulta un partido de tu boleto',placeholder:'Busca un equipo',tryTeam:'Prueba',started:'Hora de inicio superada',empty:'No hay partidos de este equipo en la edición de hoy.',pending:'Cargando los partidos de hoy…',missing:'La edición de hoy aún no está disponible.',sample:'Lee el análisis Pro gratuito',basic:'Abrir el informe estadístico',unlock:'Desbloquear el informe · Basic, 5 USD/mes en Patreon',proOffer:'Ver suscripción Pro · 20 USD/mes',pro:'Abrir el análisis Pro',more:'Más resultados'},
    it:{title:'Verifica una partita della schedina',placeholder:'Cerca una squadra',tryTeam:'Prova',started:'Orario di inizio superato',empty:'Nessuna partita di questa squadra nell’edizione di oggi.',pending:'Caricamento delle partite di oggi…',missing:'L’edizione di oggi non è ancora disponibile.',sample:'Leggi l’analisi Pro gratuita',basic:'Apri il dossier statistico',unlock:'Sblocca il dossier · Basic, 5 USD/mese su Patreon',proOffer:'Vedi abbonamento Pro · 20 USD/mese',pro:'Apri l’analisi Pro',more:'Altri risultati'},
    fr:{title:'Vérifie un match de ton ticket',placeholder:'Rechercher une équipe',tryTeam:'Essaie',started:'Heure de début dépassée',empty:'Aucun match de cette équipe dans l’édition du jour.',pending:'Chargement des matchs du jour…',missing:'L’édition du jour est momentanément indisponible.',sample:'Lire l’analyse Pro gratuite',basic:'Ouvrir le dossier statistique',unlock:'Débloquer le dossier · Basic, 5 USD/mois sur Patreon',proOffer:'Voir l’abonnement Pro · 20 USD/mois',pro:'Ouvrir l’analyse Pro',more:'Plus de résultats'},
    id:{title:'Cek laga di kuponmu',placeholder:'Cari tim',tryTeam:'Coba',started:'Waktu mulai sudah lewat',empty:'Tidak ada laga tim ini di edisi hari ini.',pending:'Memuat laga hari ini…',missing:'Edisi hari ini belum tersedia.',sample:'Baca analisis Pro gratis',basic:'Buka laporan statistik',unlock:'Buka akses laporan · Basic, 5 USD/bulan di Patreon',proOffer:'Lihat langganan Pro · 20 USD/bulan',pro:'Buka analisis Pro',more:'Hasil lainnya'}
  };

  function searchOrder(rows, query, now, normalize) {
    const term = normalize(query);
    const matches = rows.filter(match => !term || normalize(match.home_team + ' ' + match.away_team).includes(term));
    return matches.sort((a,b) => {
      const left = Date.parse(a.match_date), right = Date.parse(b.match_date);
      if ((left > now) !== (right > now)) return left > now ? -1 : 1;
      return (left > now ? left - right : right - left) || a.fixture_id - b.fixture_id;
    });
  }

  function articleURL(row, day, lang, sample, teaser) {
    const entry = sample?.fixture_id === row.fixture_id && sample.day === day ? sample : teaser;
    if (!entry || entry.fixture_id !== row.fixture_id || Date.parse(entry.match_date) !== Date.parse(row.match_date)
      || !(entry.languages || entry.public_languages)?.includes(lang)) return '';
    return 'analize/meci/' + row.fixture_id + '/' + lang + '.html';
  }

  function memberReportURL(row, day, lang) {
    const params = new URLSearchParams({lang,fixture:String(row.fixture_id),zi:day});
    return 'meciuri.html?' + params + '#meci-ales';
  }

  if (!root) return {searchOrder,articleURL,memberReportURL,copy};
  const doc = root.document;
  let ui, state, editorial, limit = pageSize;
  function make(tag, text = '', cls) {
    const node = doc.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function build() {
    const panel = doc.getElementById('prematch-search');
    if (!panel) return null;
    const heading = make('h2'), label = make('label');
    const field = make('div','','ticket-search-field'), input = make('input');
    input.id = 'ticket-team-query';
    input.type = 'search'; input.autocomplete = 'off'; input.spellcheck = false;
    input.setAttribute('enterkeyhint','search'); input.setAttribute('aria-controls','ticket-team-results');
    label.htmlFor = input.id; heading.append(label); field.append(input);
    const suggestions = make('div','','ticket-suggestions'), status = make('p','','ticket-search-status');
    status.setAttribute('role','status');
    const list = make('ul','','ticket-results'); list.id = 'ticket-team-results';
    const more = make('button','','ticket-search-more'); more.type = 'button'; more.hidden = true;
    input.addEventListener('input',() => {limit = pageSize; render();});
    more.addEventListener('click',() => {
      const previous = limit; limit += pageSize; render();
      list.children[previous]?.querySelector('button,a')?.focus();
    });
    panel.replaceChildren(heading,field,suggestions,status,list,more);
    return {panel,label,input,suggestions,status,list,more};
  }
  function actionLink(label, href, action, source) {
    const link = make('a',label);
    link.href = href;
    link.dataset.conversion = action;
    link.dataset.conversionSource = source;
    return link;
  }
  function result(row, ctx) {
    const {day,lang,words,now,format,freeIds,proIds,teasers,tier,guestDay} = ctx;
    const guestPass = guestDay === day;
    const item = make('li'), teams = row.home_team + ' – ' + row.away_team;
    const start = Date.parse(row.match_date);
    const meta = [row.league,format.format(start),start <= now ? words.started : ''].filter(Boolean).join(' · ');
    const actions = make('div','','ticket-actions');
    const catalogue = 'meciuri.html?' + new URLSearchParams({lang,echipa:row.home_team}) + '#pro-analize';
    const teaser = teasers.get(row.fixture_id);
    const sameKickoff = teaser && Date.parse(teaser.match_date) === start;
    const article = articleURL(row,day,lang,state.sample,teaser);
    if (article) actions.append(actionLink(words.sample,article,'sample','dashboard'));
    else if (proIds.has(row.fixture_id)) {
      if (tier === 'pro' || guestPass) {
        const link = actionLink(words.pro,catalogue,'analyses','dashboard');
        link.addEventListener('click',event => {
          if (event.defaultPrevented || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
          if (root.PoseidonDossier?.openProForMatch?.(link,day,teams)) event.preventDefault();
        });
        actions.append(link);
      } else {
        const link = actionLink(words.proOffer,'meciuri.html?lang=' + lang + '#abonament-pro','plan-intent','locked-match');
        link.dataset.conversionTier = 'pro'; actions.append(link);
      }
    }
    const dossier = root.PoseidonDossier;
    const control = dossier?.button(row,freeIds?.has(row.fixture_id));
    if (control) {
      actions.insertAdjacentHTML('beforeend',control);
      const button = actions.lastElementChild;
      button.textContent = words.basic; button.setAttribute('aria-label',words.basic + ' · ' + teams);
      button.dataset.conversion = 'dossier-open'; button.dataset.conversionSource = 'dashboard';
    } else if (tier === 'basic' || tier === 'pro' || guestPass) {
      actions.append(actionLink(words.basic,guestPass ? catalogue : memberReportURL(row,day,lang),'predictions','dashboard'));
    } else if (row.locked === true) {
      const link = actionLink(words.unlock,'https://www.patreon.com/checkout/PoseidonPredictions?rid=28975826','plan-outbound','locked-match');
      link.target = '_blank'; link.rel = 'noopener'; link.className = 'visitor-unlock';
      link.setAttribute('aria-label',words.unlock + ' · ' + teams);
      link.dataset.conversionTier = 'basic'; link.dataset.fixture = String(row.fixture_id);
      actions.append(link);
    }
    item.append(make('strong',teams),make('small',meta,'ticket-meta'));
    if (sameKickoff && teaser.market?.[lang]) item.append(make('p',teaser.market[lang],'ticket-market'));
    item.append(actions);
    return item;
  }
  function render() {
    if (!state || !(ui ||= build()) || !root.PoseidonDashboard) return;
    const lang = Object.hasOwn(copy,doc.documentElement.lang) ? doc.documentElement.lang : 'ro', words = copy[lang];
    const now = Date.now(), day = siteDate.format(now), valid = state.day === day && !!state.feed;
    const rows = valid ? state.rows : [], normalize = root.PoseidonDashboard.normalizeSearch;
    const term = normalize(ui.input.value);
    ui.label.textContent = words.title; ui.input.placeholder = words.placeholder;
    const active = editorial?.day === day ? editorial : null;
    const teasers = new Map((active?.matches || []).map(match => [match.fixture_id,match]));
    const proIds = new Set(active?.pro_fixtures || []);
    const matches = searchOrder(rows,term,now,normalize);
    const suggestions = [];
    if (!term && rows.length) {
      const future = matches.filter(row => Date.parse(row.match_date) > now);
      const samples = future.filter(row => teasers.has(row.fixture_id) || state.sample?.fixture_id === row.fixture_id || row.free === true);
      const teams = [...new Set([...samples,...future,...matches].map(row => row.home_team))].slice(0,2);
      suggestions.push(make('span',words.tryTeam));
      for (const team of teams) {
        const button = make('button',team); button.type = 'button';
        button.addEventListener('click',() => {ui.input.focus(); ui.input.value = team; limit = pageSize; render();});
        suggestions.push(button);
      }
    }
    ui.suggestions.replaceChildren(...suggestions); ui.suggestions.hidden = !suggestions.length;
    ui.status.textContent = !valid ? (state.ready ? words.missing : words.pending) : term && !matches.length ? words.empty : '';
    ui.status.hidden = !ui.status.textContent;
    const ctx = {day,lang,words,now,proIds,teasers,freeIds:state.freeIds,
      tier:root.PoseidonMembers?.tier?.(),guestDay:root.PoseidonMembers?.webFreeDay?.(),
      format:new Intl.DateTimeFormat(lang,{timeZone:clockZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})};
    const visible = term ? matches.slice(0,limit) : [];
    ui.list.replaceChildren(...visible.map(row => result(row,ctx)));
    ui.list.hidden = !visible.length;
    ui.more.textContent = words.more; ui.more.hidden = !term || matches.length <= limit;
    if (term && valid) root.PoseidonConversion?.observeLockedOffers?.(doc.querySelector('[data-compact-home]'),day);
  }
  function update(feed, day, ready, sample) {
    if (feed !== state?.feed || day !== state?.day || !state) {
      const rows = [...root.PoseidonVisitor.selectFreeMatches(feed,day),...root.PoseidonVisitor.selectLockedMatches(feed,day)];
      state = {feed,day,rows,freeIds:root.PoseidonDossier?.publicFixtureIds(feed)};
      limit = pageSize;
    }
    state.ready = ready; state.sample = sample;
    render();
  }
  function setEditorials(payload) { editorial = payload; render(); }
  return {update,setEditorials};
});
