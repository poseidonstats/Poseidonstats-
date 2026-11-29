/* Latest settled primary selection in the public Pro archive. */
(function () {
  'use strict';
  const copy = {
    ro: ['Din ultima ediție verificată','Selecție confirmată','Selecție ratată','Selecție','Scor la 90 de minute','Verifică pronosticul inițial','Publicată','Început','ora Bucureștiului','Deschide analiza din arhivă','Vezi arhiva analizelor verificate'],
    en: ['From the latest verified edition','Selection won','Selection lost','Selection','90-minute score','Check the original selection','Published','Kick-off','Bucharest time','Open the archived analysis','Browse the verified archive'],
    es: ['De la última edición verificada','Pronóstico acertado','Pronóstico fallado','Pronóstico','Marcador a los 90 minutos','Ver el pronóstico original','Publicado','Inicio','hora de Bucarest','Abrir el análisis archivado','Ver el archivo de análisis verificados'],
    it: ['Dall’ultima edizione verificata','Selezione centrata','Selezione mancata','Selezione','Risultato al 90°','Verifica il pronostico originale','Pubblicata','Inizio','ora di Bucarest','Apri l’analisi in archivio','Sfoglia le analisi verificate'],
    fr: ['Dans la dernière édition vérifiée','Pronostic réussi','Pronostic manqué','Pronostic','Score à 90 minutes','Vérifier le pronostic initial','Publié','Coup d’envoi','heure de Bucarest','Ouvrir l’analyse archivée','Consulter les analyses vérifiées'],
    id: ['Dari edisi terakhir yang terverifikasi','Prediksi tepat','Prediksi meleset','Pilihan','Skor pada menit ke-90','Periksa prediksi awal','Dipublikasikan','Mulai','waktu Bukares','Buka analisis arsip','Lihat arsip analisis terverifikasi'],
  };
  const locales = {ro:'ro-RO', en:'en-GB', es:'es-ES', it:'it-IT', fr:'fr-FR', id:'id-ID'};
  const zone = 'Europe/Bucharest';

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function mount() {
    const host = document.getElementById('prematch-last-result');
    if (!host) return;
    let result = null;
    function render() {
      const lang = Object.hasOwn(copy, document.documentElement.lang) ? document.documentElement.lang : 'ro';
      const [title, won, lost, selection, scoreLabel, verify, published, kickoff, zoneLabel, openArchive, fallback] = copy[lang];
      const heading = el('h2', title);
      const source = el('a', fallback);
      source.href = 'analize/index.html?lang=' + lang;
      const r = result;
      if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.archive_day) || !Number.isSafeInteger(r.fixture_id) || r.fixture_id <= 0
          || !r.home || !r.away || !r.selection?.ro || typeof r.hit !== 'boolean' || !Array.isArray(r.score)
          || r.score.length !== 2 || !r.score.every(n => Number.isSafeInteger(n) && n >= 0)
          || !(Date.parse(r.published) < Date.parse(r.kickoff) && Date.parse(r.kickoff) < Date.now())) {
        host.replaceChildren(heading, source);
        return;
      }
      const wasOpen = host.querySelector('details')?.open || false;
      const format = (value, options) => new Intl.DateTimeFormat(locales[lang], {timeZone: zone, ...options}).format(new Date(value));
      const date = {day:'numeric', month:'short', year:'numeric'};
      const dateTime = {...date, hour:'2-digit', minute:'2-digit', hour12:false};
      const meta = el('div', '', 'pm-result-meta');
      const status = el('strong', r.hit ? won : lost, 'pm-result-state');
      status.dataset.hit = String(r.hit);
      meta.append(el('span', [r.league, format(r.kickoff, date)].filter(Boolean).join(' · ')), status);
      const teams = el('h3', r.home + ' – ' + r.away, 'pm-result-teams');
      const row = el('div', '', 'pm-result-score');
      const market = el('p');
      const name = el('strong', r.selection[lang] || r.selection.ro);
      if (!r.selection[lang]) name.lang = 'ro';
      market.append(el('small', selection), name);
      const final = el('p');
      final.append(el('small', scoreLabel), el('strong', r.score.join('–')));
      row.append(market, final);
      const details = el('details', '', 'pm-result-detail');
      details.open = wasOpen;
      const stamp = el('p', published + ' ' + format(r.published, dateTime) + ' · ' + kickoff + ' ' + format(r.kickoff, dateTime) + ' (' + zoneLabel + ').');
      source.href = 'analize/' + r.archive_day + '.html?lang=' + lang + '#m' + r.fixture_id;
      source.textContent = openArchive + ' →';
      source.dataset.conversion = 'analyses';
      source.dataset.conversionSource = 'dashboard';
      details.append(el('summary', verify), stamp, source);
      host.replaceChildren(heading, meta, teams, row, details);
    }
    let pending = false;
    let fetched = 0;
    async function refresh() {
      if (pending || document.hidden || Date.now() - fetched < 900000) return;
      pending = true;
      try {
        const response = await fetch('data/home-last-result.json', {cache:'no-cache'});
        if (response.ok) {
          result = await response.json();
          fetched = Date.now();
          render();
        }
      } catch { /* Keep the dated report or the archive link if the feed is unavailable. */ }
      finally { pending = false; }
    }
    render();
    const observer = new MutationObserver(render);
    observer.observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('online', refresh);
    window.setInterval(refresh, 900000);
    void refresh();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
