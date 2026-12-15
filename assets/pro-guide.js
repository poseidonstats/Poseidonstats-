(() => {
  'use strict';
  const text = {
    ro:['Rezultate Pro','zile','Reușite','Ratări','Rată','Selecții principale evaluate, una pe meci, publicate înainte de start. Toate competițiile.','Istoric complet','Compară planurile web','Gratuit','Predicții complete','5/zi','Toate','Dosare statistice','Analize scrise','Exemplu','Meciuri selectate','lună','Limită inferioară Wilson 95%','Vezi abonamentele','Abonamentele din aplicații se cumpără separat.'],
    en:['Pro results','days','Hits','Misses','Hit rate','Graded main selections published before kick-off, one per match. All competitions.','Full history','Compare web plans','Free','Full predictions','5/day','All','Statistical reports','Written analysis','Sample','Selected matches','month','Wilson 95% lower bound','See plans','App subscriptions are sold separately.'],
    es:['Resultados Pro','días','Aciertos','Fallos','Tasa','Selecciones principales evaluadas, una por partido, publicadas antes del inicio. Todas las competiciones.','Historial completo','Comparar planes web','Gratis','Predicciones completas','5/día','Todas','Informes estadísticos','Análisis escritos','Ejemplo','Partidos elegidos','mes','Límite inferior de Wilson al 95%','Ver planes','Las suscripciones de las apps se compran por separado.'],
    it:['Risultati Pro','giorni','Esatte','Errate','Tasso','Selezioni principali valutate e pubblicate prima del calcio d’inizio, una per partita. Tutte le competizioni.','Storico completo','Confronta i piani web','Gratis','Previsioni complete','5/giorno','Tutte','Schede statistiche','Analisi scritte','Esempio','Partite scelte','mese','Limite inferiore Wilson 95%','Vedi piani','Gli abbonamenti nelle app si acquistano separatamente.'],
    fr:['Résultats Pro','jours','Réussites','Échecs','Taux','Sélections principales évaluées, publiées avant le coup d’envoi, une par match. Toutes compétitions.','Historique complet','Comparer les offres web','Gratuit','Prévisions complètes','5/jour','Toutes','Dossiers statistiques','Analyses écrites','Exemple','Matchs choisis','mois','Borne inférieure Wilson à 95 %','Voir les offres','Les abonnements aux applications sont vendus séparément.'],
    id:['Hasil Pro','hari','Benar','Salah','Akurasi','Pilihan utama yang dinilai dan diterbitkan sebelum laga, satu per laga. Semua kompetisi.','Riwayat lengkap','Bandingkan paket web','Gratis','Prediksi lengkap','5/hari','Semua','Laporan statistik','Analisis tertulis','Contoh','Laga pilihan','bulan','Batas bawah Wilson 95%','Lihat paket','Langganan aplikasi dibeli terpisah.']
  };
  const host = document.querySelector('[data-pro-guide]');
  if (!host) return;
  const home = host.dataset.proGuide === 'home';
  const make = (tag, value='') => {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  };
  function row(table, cells, head=false) {
    const tr = table.insertRow();
    cells.forEach((value,i)=>{
      const cell=make(head || !i ? 'th':'td', value);
      if (head || !i) cell.scope=head?'col':'row';
      tr.append(cell);
    });
  }
  let stats;
  function draw() {
    const lang = Object.hasOwn(text,document.documentElement.lang) ? document.documentElement.lang : 'en';
    const w=text[lang], fragment=document.createDocumentFragment();
    if (home && stats) {
      const percent = new Intl.NumberFormat(lang,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1});
      const date = new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
      const table=make('table'), bounds=[];
      table.append(make('caption',w[0]));
      row(table,['','N',w[2],w[3],w[4]],true);
      for (const r of stats) {
        row(table,[r.days+' '+w[1],r.n,r.hits,r.misses,r.n?percent.format(r.rate):'—']);
        bounds.push(r.n?percent.format(r.lower):'—');
      }
      const history=make('a',w[6]+' →');
      history.href='analize/index.html?lang='+lang;
      fragment.append(table,make('p',w[5]+' '+stats.map(r=>date.format(Date.parse(r.start))+' – '+date.format(Date.parse(r.end))).join(' / ')),
        make('p',w[17]+' · '+bounds.join(' / ')),history);
    }
    const compare=make('details'), table=make('table');
    compare.open=!!host.querySelector('details[open]');
    compare.append(make('summary',w[7]));
    row(table,['',w[8],'Basic','Pro'],true);
    row(table,['USD / '+w[16],0,5,20]);
    row(table,['1X2','✓','✓','✓']);
    row(table,[w[9],w[10],w[11],w[11]]);
    row(table,[w[12],'—','✓','✓']);
    row(table,[w[13],w[14],'—',w[15]]);
    compare.append(table,document.createElement('poseidon-patreon-price'),make('p',w[19]));
    if (home) {
      const plans=make('a',w[18]+' →');
      plans.href='meciuri.html?lang='+lang+'#abonament';
      plans.dataset.conversion='plan-intent';
      plans.dataset.conversionSource='sample';
      compare.append(plans);
    }
    fragment.append(compare);
    host.replaceChildren(fragment);
  }
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  draw();
  if (home) fetch('data/pro-windows.json',{credentials:'omit',cache:'no-cache'}).then(r=>r.ok?r.json():null).then(rows=>{
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Bucharest'}).format(Date.now());
    const midnight=Date.parse(today+'T00:00:00Z');
    if (!Array.isArray(rows) || rows.length!==2 || !rows.every((r,i)=>
      r.days===[7,30][i] && r.covered===r.days && Date.parse(r.start)===midnight-r.days*86400000 &&
      Date.parse(r.end)===midnight-86400000 && [r.n,r.hits,r.misses].every(n=>Number.isSafeInteger(n)&&n>=0) &&
      r.n===r.hits+r.misses && (!r.n || (r.rate===r.hits/r.n && Number.isFinite(r.lower) && r.lower>=0 && r.lower<=r.rate)))) return;
    stats=rows;
    draw();
  }).catch(()=>{ /* The report and plan comparison remain available. */ });
})();
