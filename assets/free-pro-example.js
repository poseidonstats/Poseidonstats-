/* Only permanent reports cleared for public access. Never fall back to a member feed. */
(() => {
  'use strict';
  const card = document.getElementById('free-pro-example');
  if (!card) return;
  const labels = {
    ro: ['Exemplu Pro gratuit · Azi', 'Exemplu Pro · Arhivă', 'Vezi argumentele, riscurile și comparația cu liga.', 'Citește gratuit analiza'],
    en: ['Free Pro report · Today', 'Free Pro report · Archive', 'See the reasoning, risks and league comparison.', 'Read the full analysis'],
    es: ['Ejemplo Pro gratis · Hoy', 'Ejemplo Pro gratis · Archivo', 'Consulta los argumentos, los riesgos y la comparación con la liga.', 'Leer el análisis completo'],
    it: ['Esempio Pro gratis · Oggi', 'Esempio Pro gratis · Archivio', 'Scopri le ragioni, i rischi e il confronto con il campionato.', 'Leggi l’analisi completa'],
    fr: ['Exemple Pro gratuit · Aujourd’hui', 'Exemple Pro gratuit · Archives', 'Découvrez les arguments, les risques et la comparaison avec le championnat.', 'Lire l’analyse complète'],
    id: ['Contoh Pro gratis · Hari ini', 'Contoh Pro gratis · Arsip', 'Lihat alasan, risiko, dan perbandingan dengan liga.', 'Baca analisis lengkap']
  };
  const timeZone = 'Europe/Bucharest';
  const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone});
  let samples = [], updated = 0, pending = false;
  function show() {
    const lang = document.documentElement.lang;
    const today = calendar.format(Date.now());
    const words = labels[lang];
    const row = words && samples.filter(s =>
      Number.isSafeInteger(s?.fixture_id) && s.fixture_id > 0 &&
      Array.isArray(s.languages) && s.languages.includes(lang) &&
      typeof s.home_team === 'string' && s.home_team.trim() &&
      typeof s.away_team === 'string' && s.away_team.trim() &&
      Number.isFinite(Date.parse(s.match_date)) &&
      calendar.format(Date.parse(s.match_date)) === s.day && s.day <= today
    ).sort((a,b) => b.day.localeCompare(a.day))[0];
    card.hidden = !row;
    if (!row) return;
    const date = new Intl.DateTimeFormat(lang, {timeZone, day:'numeric', month:'short', year:'numeric'});
    card.querySelector('small').textContent = words[Number(row.day !== today)] + ' · ' + date.format(Date.parse(row.match_date));
    card.querySelector('strong').textContent = row.home_team + ' – ' + row.away_team;
    card.querySelector('p').textContent = words[2];
    const link = card.querySelector('a');
    link.href = 'analize/meci/' + row.fixture_id + '/' + lang + '.html';
    link.textContent = words[3] + ' →';
  }
  async function refresh() {
    if (document.hidden || pending) return;
    show();
    if (Date.now() - updated < 300000) return;
    pending = true;
    try {
      const response = await fetch('data/public-pro-samples.json', {
        credentials:'omit', cache:'no-cache', signal:AbortSignal.timeout(5000)
      });
      const data = response.ok && await response.json();
      samples = Array.isArray(data.samples) ? data.samples : [];
      updated = Date.now();
    } catch { samples = []; }
    finally { pending = false; show(); }
  }
  new MutationObserver(show).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('online', refresh);
  window.setInterval(refresh, 60000);
  refresh();
})();
