/* The home only receives short, site-published excerpts. Member analysis stays on its protected route. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PoseidonPrematch = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (view) {
  'use strict';
  const zone = 'Europe/Bucharest';
  const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone:zone});
  const copy = {
    ro: {
      kick:'Start', pick:'Selecția Poseidon', support:'Ce susține selecția?', split:'Frecvența selecției în meciurile de campionat', home:'acasă', away:'în deplasare',
      risk:'Unde e riscul?', misses:'În afara selecției', loss:'Scoruri la care selecția pierde', ht:'la pauză', ft:'la final', or:'sau', bothOne:'În ambele eșantioane, singura excepție a fost un meci cu un singur gol.',
      draw:'La 1–1, selecția iese. Un pariu pe „peste 2,5” ar pierde la același scor.', score:'Exemplu de scor care confirmă selecția',
      published:'Publicată la', free:'Citește analiza gratuită', pro:'Deschide analiza Pro', offer:'Vezi abonamentul pentru analiza Pro', empty:'Momentan nu avem o selecție editorială verificată pentru un meci care urmează să înceapă.'
    }, en: {
      kick:'Kick-off', pick:'Poseidon selection', support:'What supports the selection?', split:'How often it occurred in league matches', home:'at home', away:'away',
      risk:'Where is the risk?', misses:'Outside the selection', loss:'Scorelines that miss the selection', ht:'at half-time', ft:'at full-time', or:'or', bothOne:'In each sample, the only exception was a one-goal game.',
      draw:'A 1–1 draw lands this selection. Over 2.5 goals would lose at that score.', score:'Example of a scoreline that lands the selection',
      published:'Published at', free:'Read the free analysis', pro:'Open the Pro analysis', offer:'View membership for the Pro analysis', empty:'There is currently no verified editorial selection for an upcoming match.'
    }, es: {
      kick:'Inicio', pick:'Selección Poseidon', support:'¿Qué respalda la selección?', split:'Frecuencia en los partidos de liga', home:'en casa', away:'fuera',
      risk:'¿Dónde está el riesgo?', misses:'Fuera de la selección', loss:'Marcadores con los que falla la selección', ht:'al descanso', ft:'al final', or:'o', bothOne:'En cada muestra, la única excepción fue un partido con un solo gol.',
      draw:'Un 1–1 acierta esta selección. Más de 2,5 goles fallaría con ese marcador.', score:'Ejemplo de marcador que acierta la selección',
      published:'Publicada a las', free:'Leer el análisis gratuito', pro:'Abrir el análisis Pro', offer:'Ver la suscripción para el análisis Pro', empty:'Por el momento no hay una selección editorial verificada para un próximo partido.'
    }, it: {
      kick:'Inizio', pick:'Selezione Poseidon', support:'Cosa sostiene la selezione?', split:'Frequenza nelle partite di campionato', home:'in casa', away:'in trasferta',
      risk:'Qual è il rischio?', misses:'Fuori dalla selezione', loss:'Risultati che fanno perdere la selezione', ht:'all’intervallo', ft:'al termine', or:'o', bothOne:'In entrambi i campioni, l’unica eccezione è stata una partita con un solo gol.',
      draw:'Con un 1–1 la selezione è centrata. Over 2,5 perderebbe con lo stesso risultato.', score:'Un risultato che conferma la selezione',
      published:'Pubblicata alle', free:'Leggi l’analisi gratuita', pro:'Apri l’analisi Pro', offer:'Vedi l’abbonamento per l’analisi Pro', empty:'Al momento non ci sono selezioni editoriali verificate per una partita che deve iniziare.'
    }, fr: {
      kick:'Coup d’envoi', pick:'Sélection Poseidon', support:'Sur quoi repose la sélection ?', split:'Fréquence dans les matchs de championnat', home:'à domicile', away:'à l’extérieur',
      risk:'Quel est le risque ?', misses:'Hors sélection', loss:'Scores qui font échouer la sélection', ht:'à la pause', ft:'au coup de sifflet final', or:'ou', bothOne:'Dans chaque échantillon, la seule exception a été un match avec un seul but.',
      draw:'Un score de 1–1 valide cette sélection. Plus de 2,5 buts échouerait avec ce score.', score:'Exemple de score qui valide la sélection',
      published:'Publiée à', free:'Lire l’analyse gratuite', pro:'Ouvrir l’analyse Pro', offer:'Voir l’abonnement pour l’analyse Pro', empty:'Il n’y a actuellement aucune sélection éditoriale vérifiée pour un match à venir.'
    }, id: {
      kick:'Mulai', pick:'Pilihan Poseidon', support:'Apa dasar pilihannya?', split:'Frekuensi hasil ini dalam pertandingan liga', home:'di kandang', away:'saat tandang',
      risk:'Apa risikonya?', misses:'Di luar pilihan', loss:'Contoh skor yang menggagalkan pilihan', ht:'saat jeda', ft:'saat laga berakhir', or:'atau', bothOne:'Di setiap sampel, satu-satunya pengecualian adalah laga dengan satu gol.',
      draw:'Skor 1–1 memenuhi pilihan ini. Lebih dari 2,5 gol akan gagal pada skor yang sama.', score:'Contoh skor yang memenuhi pilihan',
      published:'Terbit pukul', free:'Baca analisis gratis', pro:'Buka analisis Pro', offer:'Lihat langganan untuk analisis Pro', empty:'Saat ini belum ada pilihan editorial terverifikasi untuk pertandingan yang akan dimulai.'
    }
  };
  // Examples describe the settlement rules for the published market. They are not score predictions.
  const scores = {
    total_goals_2_3:['1–1','1–0','2–2'], total_goals_2_4:['1–1','1–0','3–2'], total_goals_3_5:['2–1','1–1','3–3'],
    over_1_5:['1–1','0–0','1–0'], over_2_5:['2–1','0–0','1–1'], over_3_5:['2–2','1–1','2–1'],
    under_2_5:['1–1','2–1','2–2'], under_3_5:['2–1','2–2','3–1'], btts:['1–1','1–0','0–2'], ng:['1–0','1–1','2–1'],
    ht_over_0_5:['1–0','0–0'], team_goals_home_2_plus:['2–0','1–0','1–2'], team_goals_away_2_plus:['0–2','0–1','2–1']
  };
  function eligible(feed, now, lang, catalog) {
    const today = calendar.format(now);
    if (feed?.day !== today || !Array.isArray(feed.matches)) return [];
    // A fresh public schedule can supersede the edition printed in the morning.
    const catalogTime=Date.parse(catalog?.generated_at);
    const listings=Number.isFinite(catalogTime) && calendar.format(catalogTime)===today && Array.isArray(catalog.matches)
      ? new Map(catalog.matches.map(row=>[row.fixture_id,row])) : null;
    return feed.matches.filter(m => {
      const start = Date.parse(m.match_date), sent = Date.parse(m.published_at);
      if (listings) {
        const scheduled=listings.get(m.fixture_id);
        if (!scheduled || Date.parse(scheduled.match_date)!==start || scheduled.home_team!==m.home_team || scheduled.away_team!==m.away_team) return false;
      }
      return Number.isSafeInteger(m.fixture_id) && m.fixture_id > 0 && m.home_team && m.away_team && m.league
        && m.market?.[lang] && Object.hasOwn(scores,m.key) && sent <= now && now < start && calendar.format(start) === today
        && [m.home_split,m.away_split].every(s => Array.isArray(s) && s.length === 2 && s.every(Number.isSafeInteger)
          && s[0] >= 0 && s[0] <= s[1] && s[1] > 0);
    }).sort((a,b) => Date.parse(a.match_date)-Date.parse(b.match_date) || a.fixture_id-b.fixture_id);
  }
  if (!view) return {eligible, scores};
  const doc = view.document;
  let feed, schedule, request, hydrated = false, lastRead = 0, timer, signature, searchEdition;
  function load() {
    if (request) return request;
    if (feed?.day === calendar.format(Date.now()) && Date.now()-lastRead < 300000) return Promise.resolve(feed);
    const controller = new AbortController();
    const deadline = view.setTimeout(() => controller.abort(),8000);
    request = view.fetch('data/home-prematch.json',{credentials:'omit',cache:'no-cache',signal:controller.signal})
      .then(response => { if (!response.ok) throw new Error('Unavailable'); return response.json(); })
      .then(data => {
        if (!Array.isArray(data.matches) || !Array.isArray(data.pro_fixtures)) throw new Error('Invalid edition');
        feed = data; lastRead = Date.now();
        return feed;
      }).catch(() => feed).finally(() => {view.clearTimeout(deadline); request = null;});
    return request;
  }
  function element(tag,cls,text) {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function render() {
    const host = doc.getElementById('prematch-feature');
    if (!host || !hydrated) return;
    const now = Date.now(), lang = Object.hasOwn(copy,doc.documentElement.lang) ? doc.documentElement.lang : 'ro';
    const t = copy[lang], m = eligible(feed,now,lang,schedule)[0];
    const full = m?.public_languages?.includes(lang) === true;
    const pro = view.PoseidonMembers?.tier() === 'pro' || view.PoseidonMembers?.webFreeDay?.() === calendar.format(now);
    const key = JSON.stringify([m||null,lang,pro,full]);
    view.clearTimeout(timer);
    const wait = Math.min(60000,m ? Date.parse(m.match_date)-now : 60000);
    timer = view.setTimeout(refresh,Math.max(1,wait));
    if (signature === key) return;
    signature = key;
    host.replaceChildren();
    if (full) host.dataset.fullSample='true'; else delete host.dataset.fullSample;
    if (!m) {host.append(element('p','pm-empty',t.empty)); return;}
    const clock = value => new Intl.DateTimeFormat(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone}).format(new Date(value));
    const time = value => {const el=element('time','',clock(value));el.dateTime=value;return el;};
    const banner=element('div','pm-banner'), top=element('div','pm-top'), start=element('span','pm-kickoff',t.kick+' ');
    start.append(time(m.match_date)); top.append(element('span','pm-league',m.league),start);
    const name=m.home_team+' – '+m.away_team;
    banner.append(top,element('h2','',name));
    const body=element('div','pm-body');
    const examples=scores[m.key], period=(m.key.startsWith('ht_')?t.ht:t.ft);
    const range=/^total_goals_(\d)_(\d)$/.exec(m.key);
    // Keep the unit in every language; omit only the detailed time qualifier on range markets.
    const shortMarket=range ? m.market[lang].replace(/ (în total după|after 90|tras 90|dopo 90|après 90|setelah 90).*$/,'') : m.market[lang];
    body.append(element('p','pm-kicker',t.pick),element('p','pm-market',shortMarket));
    const draw = m.key==='total_goals_2_3' || m.key==='total_goals_2_4';
    body.append(element('p','pm-explain',draw ? t.draw : t.score+' · '+examples[0]+' '+period+'.'));
    const support=element('section','pm-support');
    support.append(element('h3','',t.support),element('p','pm-caption',t.split));
    for(const [team,place,split] of [[m.home_team,t.home,m.home_split],[m.away_team,t.away,m.away_split]]) {
      const row=element('div','pm-row');
      const bar=element('meter','pm-meter'); bar.min=0;bar.max=split[1];bar.value=split[0];bar.setAttribute('aria-hidden','true');
      row.append(element('span','',team+' '+place),bar,element('b','',split[0]+' / '+split[1]));support.append(row);
    }
    const risk=element('section','pm-risk');
    const exceptions = m.single_goal_exceptions ? t.bothOne : t.misses+' · '+
      m.home_team+' '+t.home+' '+(m.home_split[1]-m.home_split[0])+'/'+m.home_split[1]+', '+
      m.away_team+' '+t.away+' '+(m.away_split[1]-m.away_split[0])+'/'+m.away_split[1]+'.';
    risk.append(element('h3','',t.risk),element('p','',exceptions+' '+t.loss+' · '+examples.slice(1).join(' '+t.or+' ')+' '+period+'.'));
    const link=element('a','pm-source',full?t.free:pro?t.pro:t.offer);
    const catalogue='meciuri.html?'+new URLSearchParams({lang,fixture:String(m.fixture_id),zi:feed.day})+'#meci-ales';
    link.href=full ? 'analize/meci/'+m.fixture_id+'/'+lang+'.html' : pro ? catalogue : 'meciuri.html?lang='+lang+'#abonament-pro';
    link.dataset.conversion=full?'sample':pro?'analyses':'plan-intent';link.dataset.conversionSource='dashboard';
    if(!full && !pro) link.dataset.conversionTier='pro';
    if(!full && pro) link.addEventListener('click',event=>{
      if(!event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
          && view.PoseidonDossier?.openProForMatch(link,feed.day,name)) event.preventDefault();
    });
    const foot=element('div','pm-foot'), published=element('small','pm-published',t.published+' ');
    published.append(time(m.published_at));foot.append(link,published);
    body.append(support,risk,foot);host.append(banner,body);
  }
  function refresh() {
    render();
    void Promise.all([load(),view.PoseidonVisitor?.loadPublicPredictions()]).then(([payload,catalog])=>{
      hydrated = true;
      schedule = catalog;
      const current = payload?.day===calendar.format(Date.now()) ? payload : null;
      if (view.PoseidonTicketSearch && searchEdition !== current) {
        view.PoseidonTicketSearch.setEditorials(current);
        searchEdition = current;
      }
      render();
    });
  }
  function start() {
    if (!doc.getElementById('prematch-feature')) return;
    const observer=new MutationObserver(render);observer.observe(doc.documentElement,{attributes:true,attributeFilter:['lang']});
    const members=doc.getElementById('members-bar');
    if(members) observer.observe(members,{attributes:true,attributeFilter:['data-account-state']});
    doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
    view.addEventListener('pageshow',refresh);
    refresh();
  }
  if(doc.readyState==='loading') doc.addEventListener('DOMContentLoaded',start,{once:true}); else start();
  return {load,eligible};
});
