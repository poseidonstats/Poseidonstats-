/* The public journal already joins each published fixture to its verified result. */
(async () => {
  'use strict';
  const copy = {
    ro: ['Pronosticuri și rezultate','Selecții gratuite','Reușită','Ratată','Ediție','ora Bucureștiului','Istoric complet','Arhiva Pro','Rezultatele verificate nu sunt disponibile momentan.','Sub 2,5 goluri','Cel puțin o echipă nu marchează'],
    en: ['Predictions and results','Free picks','Hit','Miss','Edition','Bucharest time','Full history','Pro archive','Verified results are temporarily unavailable.','Under 2.5 goals','At least one team fails to score'],
    es: ['Pronósticos y resultados','Pronósticos gratuitos','Acertado','Fallado','Edición','hora de Bucarest','Historial completo','Archivo Pro','Los resultados verificados no están disponibles por el momento.','Menos de 2,5 goles','Al menos un equipo no marca'],
    it: ['Pronostici e risultati','Pronostici gratuiti','Centrato','Mancato','Edizione','ora di Bucarest','Storico completo','Archivio Pro','I risultati verificati non sono al momento disponibili.','Meno di 2,5 gol','Almeno una squadra non segna'],
    fr: ['Pronostics et résultats','Pronostics gratuits','Réussi','Manqué','Édition','heure de Bucarest','Historique complet','Archives Pro','Les résultats vérifiés sont temporairement indisponibles.','Moins de 2,5 buts','Au moins une équipe ne marque pas'],
    id: ['Prediksi dan hasil','Prediksi gratis','Tepat','Meleset','Edisi','waktu Bukares','Riwayat lengkap','Arsip Pro','Hasil terverifikasi sementara tidak tersedia.','Di bawah 2,5 gol','Setidaknya satu tim tidak mencetak gol'],
  };
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function verified(match, date) {
    const pub = match?.publication;
    return Number.isSafeInteger(match?.fixture_id) && match.fixture_id > 0 && match.home && match.away
      && [match.ft_h, match.ft_a].every(n => Number.isSafeInteger(n) && n >= 0)
      && Date.parse(pub?.edition_time) < Date.parse(pub?.match_date)
      && ziRO(pub.match_date) === date && ziRO(pub.edition_time) === date
      && Array.isArray(match.picks) && match.picks.length && match.picks.every(p =>
        p?.market && ['WIN','LOSS'].includes(p.outcome) && Number.isFinite(p.prob) && p.prob >= 0 && p.prob <= 100
        && (!p.market.startsWith('HT ') || [match.ht_h, match.ht_a].every(n => Number.isSafeInteger(n) && n >= 0)));
  }
  const [journal] = await Promise.all([fetchJSON(HISTORY_URL), i18nGata()]);
  const day = Array.isArray(journal?.days) && journal.days.filter(d => d?.status === 'resolved'
    && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && Array.isArray(d.matches) && d.matches.length)
    .sort((a,b) => b.date.localeCompare(a.date))[0];
  const valid = day && day.matches.every(m => verified(m, day.date))
    && new Set(day.matches.map(m => m.fixture_id)).size === day.matches.length;
  function render() {
    const [title, free, won, lost, edition, zone, history, archive, unavailable, under, noGoal] = copy[LANG];
    document.getElementById('track-title').textContent = title;
    const host = document.getElementById('track-results');
    const links = document.querySelectorAll('#track-recent a');
    [history, archive].forEach((text, i) => {
      links[i].textContent = text + ' →';
      links[i].search = '?lang=' + LANG;
    });
    if (!valid) return host.replaceChildren(el('p', unavailable));
    const labels = {'BTTS Da':t('mk.btts'), 'BTTS Nu':noGoal, 'Under 2.5':under,
      'HT Over 0.5':t('audit.piata.ht_over_0_5'), 'HT Over 1.5':t('audit.piata.ht_over_1_5')};
    const clock = new Intl.DateTimeFormat(_loc(), {hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZone:'Europe/Bucharest'});
    const rows = [el('p', free + ' · ' + fmtDayDate(day.date) + ' · ' + zone)];
    for (const m of day.matches) {
      const card = el('article');
      card.dataset.fixture = m.fixture_id;
      const match = el('div');
      const score = el('div', '', 'track-score');
      const half = m.picks.some(p => p.market.startsWith('HT ')) ? ' · HT ' + m.ht_h + '–' + m.ht_a : '';
      score.append(el('h2', m.home + ' – ' + m.away), el('strong', 'FT ' + m.ft_h + '–' + m.ft_a + half));
      const stamp = el('small');
      const time = el('time', edition + ' ' + clock.format(new Date(m.publication.edition_time)));
      time.dateTime = m.publication.edition_time;
      stamp.append(time, ' · ' + m.league);
      match.append(score, stamp);
      const picks = el('div');
      for (const p of m.picks) {
        const row = el('div');
        row.dataset.outcome = p.outcome;
        const label = Object.hasOwn(labels, p.market) ? labels[p.market] : historyMarketLabel(p.market);
        row.append(el('span', label + ' · ' + p.prob + '%'), el('strong', p.outcome === 'WIN' ? '✓ ' + won : '✕ ' + lost));
        picks.append(row);
      }
      card.append(match, picks);
      rows.push(card);
    }
    host.replaceChildren(...rows);
  }
  render();
  new MutationObserver(render).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
})();
