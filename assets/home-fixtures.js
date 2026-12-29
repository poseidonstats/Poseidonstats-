/* One edition, one list. The public schedule is also the source of fixture identities
   for matches without predictions. Private values stay in the verified session. */
(function (root) {
  'use strict';
  const zone = 'Europe/Bucharest';
  const calendar = new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
  const dayOf = value => Number.isFinite(Date.parse(value)) ? calendar.format(Date.parse(value)) : '';
  const valid = value => Number.isFinite(value) && value >= 0 && value <= 1;
  const oneXTwo = ['prob_home','prob_draw','prob_away'];
  const statusKeys = {PST:'postponed',CANC:'cancelled',SUSP:'suspended',INT:'suspended',ABD:'abandoned',AWD:'awarded',WO:'awarded',TBD:'tbd'};
  const started = new Set(['1H','2H','HT','ET','BT','P','FT','AET','PEN','LIVE']);
  const fold = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  function editionRows(feed) {
    const day = dayOf(feed?.generated_at);
    if (!day) return [];
    const rows = new Map(), predictions = new Map();
    for (const match of feed.matches || []) {
      if (dayOf(match?.match_date) === day) predictions.set(match.fixture_id,match);
    }
    for (const match of [...predictions.values(),...(feed.schedule || [])]) {
      if (!Number.isSafeInteger(match?.fixture_id) || match.fixture_id < 1 ||
          !match.home_team || !match.away_team || dayOf(match.match_date) !== day) continue;
      const prediction = predictions.get(match.fixture_id);
      // A moved kickoff must not reuse a prediction whose identity no longer matches.
      const current = prediction && Date.parse(match.match_date) === Date.parse(prediction.match_date) ? prediction : null;
      rows.set(match.fixture_id,{...match,forecast:current,free:current?.free === true && !current.locked});
    }
    return [...rows.values()].sort((a,b)=>Date.parse(a.match_date)-Date.parse(b.match_date) || a.fixture_id-b.fixture_id);
  }
  function verifiedFinals(payload, day) {
    if (!day || payload?.day !== day || !Array.isArray(payload.results) ||
        typeof payload.updated_at !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(payload.updated_at) ||
        !Number.isFinite(Date.parse(payload.updated_at))) return null;
    const finals=new Map(), seen=new Set();
    for (const record of payload.results) {
      const id=record?.fixture_id;
      if (!Number.isSafeInteger(id) || id<1) continue;
      if (seen.has(id)) { finals.delete(id); continue; }
      seen.add(id);
      if (record.status==='FT' && [record.ft_h,record.ft_a].every(n=>Number.isSafeInteger(n) && n>=0))
        finals.set(id,record.ft_h+'–'+record.ft_a);
    }
    return finals;
  }
  const hourlyResultsUrl='https://raw.githubusercontent.com/poseidonstats/Poseidonstats-/poseidon-results-feed/data/home-results.json';
  async function fetchResults(day, earliest, read, snapshot) {
    for (const [url,timeout] of [[hourlyResultsUrl,4000],['data/home-results.json',8000]]) {
      try {
        const payload=url==='data/home-results.json' && snapshot!==undefined ? snapshot : await read(url,timeout);
        const scores=verifiedFinals(payload,day), updated=Date.parse(payload?.updated_at);
        if (scores && updated>=earliest) return {scores,updated};
      } catch {
        // The same-origin snapshot is also available from the offline cache.
      }
    }
    throw new Error('No current result snapshot available');
  }
  function section(row,now,finals) {
    if (Date.parse(row.match_date)<=now && finals?.has(row.fixture_id)) return 'elapsed';
    if (Object.hasOwn(statusKeys,row.status)) return 'other';
    return started.has(row.status) || Date.parse(row.match_date) <= now ? 'elapsed' : 'next';
  }
  function verifiedProIds(index,day,rows) {
    if (!day || index?.day!==day || !Array.isArray(index.pro_fixtures)) return null;
    const listed=new Set(rows.map(row=>row.fixture_id)), ids=new Set();
    for (const id of index.pro_fixtures) {
      if (!Number.isSafeInteger(id) || id<1 || !listed.has(id) || ids.has(id)) return null;
      ids.add(id);
    }
    return ids;
  }
  const matchesQuery=(row,query)=>!!row && (!query ||
    [row.home_team,row.away_team].some(team=>fold(team).includes(query)));
  const extraMarkets=['prob_over_2_5','prob_btts','prob_ht_over_0_5'];
  const marketKeys=[...oneXTwo,...extraMarkets];
  const predicted=row=>oneXTwo.every(k=>valid(row.forecast?.[k]));
  // The edition totals describe the unfiltered list. A free dossier is separate from public 1X2.
  const editionLabels={
    ro:['meci în program','meciuri în program','cu predicții 1X2 gratuite','dosar gratuit','dosare gratuite'],
    en:['match scheduled','matches scheduled','with free 1X2 predictions','free dossier','free dossiers'],
    es:['partido programado','partidos programados','con pronósticos 1X2 gratis','informe gratis','informes gratis'],
    it:['partita in programma','partite in programma','con pronostici 1X2 gratuiti','scheda gratuita','schede gratuite'],
    fr:['match au programme','matchs au programme','avec pronostics 1X2 gratuits','dossier gratuit','dossiers gratuits'],
    id:['pertandingan terjadwal','pertandingan terjadwal','dengan prediksi 1X2 gratis','laporan gratis','laporan gratis']
  };
  function editionSummary(rows,language) {
    const [match,matches,withPredictions,dossier,dossiers]=editionLabels[language] || editionLabels.en;
    const noun=(n,one,many)=>{
      if (n===1 || (language==='fr' && n===0)) return one;
      return language==='ro' && n>=20 && (n%100===0 || n%100>=20) ? 'de '+many : many;
    };
    const total=rows.length, free=rows.filter(row=>row.free).length;
    return {
      scheduled:[total,noun(total,match,matches)],
      predictions:[rows.filter(predicted).length,withPredictions],
      dossiers:free+' '+noun(free,dossier,dossiers)
    };
  }
  const leagueId=row=>JSON.stringify([row.country,row.league]);
  function smartMatch(row,settings,privateRow,stage) {
    if (settings.future && stage!=='next') return false;
    if (settings.league && settings.league!==leagueId(row)) return false;
    return marketKeys.every(key=>{
      const min=settings[key];
      if (min==null) return true;
      const source=oneXTwo.includes(key) ? (predicted(row)?row.forecast:null) :
        privateRow || (row.free && !row.forecast?.locked ? row.forecast : null);
      const value=source?.[key];
      return Number.isFinite(min) && min>=0 && min<=100 && valid(value) && value>=min/100;
    });
  }
  function primaryLine(item,row,report,language) {
    if (!item || item.match?.fixture_id!==row.fixture_id ||
        Date.parse(item.match.match_date)!==Date.parse(row.match_date)) return null;
    const inputs=item.provenance?.inputs;
    const choice=inputs?.selection_mode==='contextual'
      ? report.contextualSelections(inputs.picks,language,item.match)[0]
      : report.structuredSelection(inputs?.picks,language);
    if (!choice || choice.probability) return choice || null;
    const r=inputs.picks.find(p=>p.rol==='Principal')?.raw_simulation;
    if (r?.version==='ft90-mc-v1' && r.key===choice.key && r.fixture_id===row.fixture_id &&
        r.edition===dayOf(row.match_date) && Date.parse(r.kickoff)===Date.parse(row.match_date) &&
        Date.parse(r.generated_at)<=Date.parse(r.exported_at) && Date.parse(r.exported_at)<Date.parse(r.kickoff) &&
        Number.isSafeInteger(r.numerator) && Number.isSafeInteger(r.denominator) && r.denominator>0 &&
        valid(r.probability) && r.probability===r.numerator/r.denominator) {
      return {...choice,raw:new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1}).format(r.probability)};
    }
    return choice;
  }
  function selections(rows,term,free,now,pro=null,elapsedOnly=false,finals=null) {
    const query = fold(term);
    const groups = {next:new Map(),elapsed:new Map(),other:new Map()};
    // Keep future fixtures first, then group unavailable ones at the end of each stage.
    for (const row of [...rows.filter(predicted),...rows.filter(row=>!predicted(row))]) {
      if ((free && !row.free) || (pro && !pro.has(row.fixture_id)) || !matchesQuery(row,query)) continue;
      const stage=section(row,now,finals);
      if (elapsedOnly && (stage==='next' || (stage==='other' && Date.parse(row.match_date)>now))) continue;
      const list = groups[stage], key = JSON.stringify([predicted(row),row.country,row.league]);
      if (!list.has(key)) list.set(key,[]);
      list.get(key).push(row);
    }
    return groups;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {smartMatch,primaryLine,editionRows,editionSummary,section,selections,verifiedProIds,verifiedFinals,fetchResults};
  if (!root?.document) return;
  const doc = root.document, board = doc.querySelector('[data-today-board]');
  if (!board) return;
  const q = key => board.querySelector(key);
  const el = (tag, cls, value) => {
    const n = doc.createElement(tag);
    if (cls) n.className=cls;
    if (value !== undefined) n.textContent=value;
    return n;
  };
  const initialRo = {
  "dashboard.analysis.fallback": "Conținutul analizei este disponibil în {language}.",
  "dashboard.data.unavailable": "Date indisponibile momentan.",
  "dashboard.market.btts": "Ambele marchează",
  "dashboard.market.ht_over_0_5": "Gol în prima repriză",
  "dashboard.market.over_2_5": "Peste 2,5 goluri",
  "dashboard.table.empty": "Nu sunt meciuri pentru filtrele alese.",
  "filters.allmarket": "Toate piețele",
  "loading": "Se încarcă...",
  "matchlist.dossierLoadError": "Dosarul nu a putut fi încărcat.",
  "matchlist.free": "Gratuit",
  "matchlist.matchCount": "{n} meciuri",
  "matchlist.oneMatch": "1 meci",
  "matchlist.retryDossier": "Încearcă din nou",
  "redesign.edition.badge": "Exemplu public · Pro",
  "today.abandoned": "Abandonat",
  "today.account": "Contul meu",
  "today.all": "Toate",
  "today.awarded": "Decis administrativ",
  "today.cancelled": "Anulat",
  "today.editorial": "Analiză editorială · Pro",
  "today.free": "{n} gratuite",
  "today.freeDossier": "Dosar gratuit",
  "today.freeOdds": "1X2 gratuit",
  "today.latest": "Ultima ediție publicată",
  "today.locked": "Blocat",
  "today.missing": "Predicție indisponibilă",
  "today.next": "Urmează",
  "today.noPro": "Nu există analiză Pro pentru acest meci.",
  "today.other": "Alte meciuri",
  "today.postponed": "Amânat",
  "today.stats": "Statistici echipe",
  "today.suspended": "Suspendat",
  "today.tbd": "Oră neconfirmată",
  "today.title": "Meciurile de azi",
  "today.unlock": "Deblochează toate pronosticurile cu Basic",
  "visitor.home.previousEdition": "Ultima ediție publicată. Lista se actualizează după publicarea noilor predicții.",
  "visitor.home.started": "Meciuri cu ora de start depășită"
};
  const tr = (key,n) => {
    const translated=root.t?.(key);
    const value=translated && translated!==key ? translated :
      lang()==='ro' ? initialRo[key] : root.PoseidonVisitor?.englishText(key);
    return String(value || initialRo[key] || '—').replace('{n}',n ?? '');
  };
  const lang = () => doc.documentElement.lang || 'ro';
  const discovery = {
    ro:["Analize Pro","Lista analizelor Pro pentru această ediție este momentan indisponibilă.","Niciun meci din această ediție nu are analiză Pro."],
    en:["Pro analyses","The Pro analysis list for this edition is currently unavailable.","There are no Pro analyses in this edition."],
    es:["Análisis Pro","La lista de análisis Pro de esta edición no está disponible en este momento.","No hay análisis Pro en esta edición."],
    it:["Analisi Pro","L’elenco delle analisi Pro per questa edizione non è al momento disponibile.","Questa edizione non contiene analisi Pro."],
    fr:["Analyses Pro","La liste des analyses Pro de cette édition est momentanément indisponible.","Cette édition ne contient aucune analyse Pro."],
    id:["Analisis Pro","Daftar analisis Pro untuk edisi ini belum tersedia.","Tidak ada analisis Pro dalam edisi ini."]
  };
  const resultLabels={
    ro:['Începute / Terminate','În așteptarea rezultatului','Scor final'],
    en:['Started / Finished','Awaiting result','Full time'],
    es:['Iniciados / Finalizados','Resultado pendiente','Resultado final'],
    it:['Iniziate / Terminate','In attesa del risultato','Risultato finale'],
    fr:['Commencés / Terminés','Résultat en attente','Score final'],
    id:['Dimulai / Selesai','Menunggu hasil','Skor akhir']
  };
  const resultText=()=>resultLabels[lang()] || resultLabels.en;
  let finals=new Map(), resultsRequest=null, nextResultsCheck=0, resultsTimestamp=-Infinity;
  const labels=()=>discovery[lang()] || discovery.en;
  let feed,rows=[],edition='',readyDay='',filter='all', openId=null, lastLang='', nextChange=0;
  let privateFeed=null, verifiedRows=new Map(), memberRequest=null, memberRevision=0;
  let filterProIds=null, proIds=null, sampleId=null, publicEntries=[], activeBundle=null, articleRequest=null;
  let memberAttempt=0, checkedAccess='';
  const today = () => calendar.format(Date.now());
  const members = () => root.PoseidonMembers;
  const access = () => members()?.tier?.() || members()?.webFreeDay?.() || '';
  const verified = () => !!privateFeed && privateFeed.sameSession() && access() === checkedAccess;
  const copies={
    ro:['Filtre avansate','Toate ligile','Doar meciuri viitoare','Procente minime','Salvează','Resetează','Filtre salvate','Șterge','Se verifică doar meciurile la care ai acces la piața aleasă.','Abonează-te la Pro','Estimare brută','Fără estimare','Salvarea în browser nu este disponibilă.','Deschide fișa Pro','Salvat în acest browser','Alege cel puțin un criteriu.'],
    en:['Advanced filters','All leagues','Upcoming only','Minimum percentages','Save','Reset','Saved filters','Delete','Only matches with access to the selected market are checked.','Subscribe to Pro','Raw estimate','No estimate','Browser storage unavailable.','Open Pro analysis','Saved in this browser','Choose at least one condition.'],
    es:['Filtros avanzados','Todas las ligas','Solo próximos partidos','Porcentajes mínimos','Guardar','Restablecer','Filtros guardados','Eliminar','Solo se comprueban los mercados a los que tienes acceso.','Suscríbete a Pro','Estimación bruta','Sin estimación','No se puede guardar en el navegador.','Abrir análisis Pro','Guardado en este navegador','Elige al menos un criterio.'],
    it:['Filtri avanzati','Tutti i campionati','Solo prossime partite','Percentuali minime','Salva','Reimposta','Filtri salvati','Elimina','Solo i mercati a cui hai accesso vengono verificati.','Abbonati a Pro','Stima grezza','Stima assente','Salvataggio non disponibile.','Apri analisi Pro','Salvato nel browser','Scegli almeno un criterio.'],
    fr:['Filtres avancés','Tous les championnats','Matchs à venir uniquement','Pourcentages minimums','Enregistrer','Réinitialiser','Filtres enregistrés','Supprimer','Seuls les marchés accessibles sont pris en compte.','S’abonner à Pro','Estimation brute','Estimation indisponible','Stockage indisponible.','Ouvrir l’analyse Pro','Enregistré dans ce navigateur','Choisissez au moins un critère.'],
    id:['Filter lanjutan','Semua liga','Hanya laga mendatang','Persentase minimum','Simpan','Atur ulang','Filter tersimpan','Hapus','Hanya pasar yang dapat diakses yang diperiksa.','Berlangganan Pro','Estimasi mentah','Tanpa estimasi','Penyimpanan tidak tersedia.','Buka analisis Pro','Disimpan di peramban ini','Pilih setidaknya satu kriteria.']
  };
  const copy=i=>(copies[lang()]||copies.en)[i];
  const storageKey='poseidon.match-filters.v1';
  let settings={},saved=[],controlsFeed,controlsLang;
  const advanced=el('details','smart-filters'),summary=el('summary'),tools=el('div','smart-tools');
  const tally=el('span','smart-tally');
  advanced.append(summary,tools);
  q('.tools').after(advanced);
  function cleanRules(raw) {
    const out={};
    if (typeof raw?.league==='string' && raw.league.length<=400) {
      try {
        const pair=JSON.parse(raw.league);
        if (Array.isArray(pair) && pair.length===2 && pair.every(x=>typeof x==='string'||x===null)) out.league=raw.league;
      } catch {}
    }
    if (raw?.future===true) out.future=true;
    for (const key of marketKeys) if (Number.isFinite(raw?.[key]) && raw[key]>=0 && raw[key]<=100) out[key]=raw[key];
    return out;
  }
  try {
    const values=JSON.parse(root.localStorage.getItem(storageKey));
    if (Array.isArray(values)) saved=values.map(cleanRules).filter(s=>Object.keys(s).length);
  } catch {}
  const ruleNames=()=>['1','X','2',...['over_2_5','btts','ht_over_0_5'].map(k=>tr('dashboard.market.'+k))];
  function leagueLabel(key) {
    const [country,name]=JSON.parse(key);
    return [country && root.PoseidonCountry.label(country,lang()),name].filter(Boolean).join(' · ');
  }
  function ruleLabel(rule) {
    const names=ruleNames();
    return [rule.league && leagueLabel(rule.league),rule.future && copy(2),
      ...marketKeys.map((k,i)=>rule[k]!=null && names[i]+' ≥ '+rule[k]+'%')].filter(Boolean).join(' · ');
  }
  function configure() {
    const title=ruleLabel(settings);
    summary.replaceChildren(tally,doc.createTextNode(copy(0)+(title?' · '+title:'')));
    if (controlsFeed===feed && controlsLang===lang()) return;
    controlsFeed=feed;controlsLang=lang();
    const select=el('select'),future=el('input'),futureLabel=el('label','smart-check');
    select.id='smart-league';select.setAttribute('aria-label',copy(1));
    select.add(new Option(copy(1),''));
    const leagues=new Set(rows.map(leagueId));
    if(settings.league) leagues.add(settings.league);
    for (const id of [...leagues].sort((a,b)=>leagueLabel(a).localeCompare(leagueLabel(b),lang()))) select.add(new Option(leagueLabel(id),id));
    select.value=settings.league||'';
    future.type='checkbox';future.checked=!!settings.future;future.id='smart-next';
    futureLabel.append(future,doc.createTextNode(copy(2)));
    const grid=el('div','smart-grid'),names=ruleNames();
    const fields=marketKeys.map((key,i)=>{
      const label=el('label','',names[i]),input=el('input');
      input.type='number';input.min='0';input.max='100';input.step='any';input.inputMode='decimal';
      input.placeholder='—';input.value=settings[key]??'';input.id='min-'+key;
      label.append(input);grid.append(label);return input;
    });
    const actions=el('div','smart-actions'),notice=el('div','smart-notice');
    notice.setAttribute('role','status');
    const list=el('div','smart-saved');
    const button=(text,click)=>{const b=el('button','',text);b.type='button';b.onclick=click;return b;};
    const write=next=>{
      try {root.localStorage.setItem(storageKey,JSON.stringify(next));saved=next;drawSaved();return true;}
      catch {notice.textContent=copy(12);return false;}
    };
    function apply(rule) {
      settings=cleanRules(rule);controlsLang=null;openId=null;render(false);
      q('#smart-league').focus({preventScroll:true});
    }
    function drawSaved(){
      list.replaceChildren();
      if(saved.length) list.append(el('b','',copy(6)));
      for(const rule of saved){
        const line=el('div','smart-actions'),name=ruleLabel(rule);
        const remove=button(copy(7),()=>{write(saved.filter(x=>x!==rule));notice.textContent='';});
        remove.setAttribute('aria-label',copy(7)+' '+name);
        line.append(button(name,()=>apply(rule)),remove);list.append(line);
      }
    }
    function change(){
      notice.textContent='';
      for(const f of fields) if(!f.validity.valid){f.reportValidity();return false;}
      const next={league:select.value,future:future.checked};
      fields.forEach((f,i)=>{if(f.value!=='') next[marketKeys[i]]=f.valueAsNumber;});
      settings=cleanRules(next);openId=null;render(false);return true;
    }
    select.onchange=future.onchange=change;
    fields.forEach(f=>{f.oninput=change;});
    actions.append(button(copy(4),()=>{
      if (!change()) return;
      if(!Object.keys(settings).length){notice.textContent=copy(15);return;}
      if(write([settings,...saved.filter(x=>JSON.stringify(x)!==JSON.stringify(settings))])) notice.textContent=copy(14);
    }),button(copy(5),()=>apply({})));
    drawSaved();
    tools.replaceChildren(select,futureLabel,el('b','',copy(3)+' (%)'),grid,el('small','',copy(8)),actions,notice,list);
  }
  function clearPrivate() {
    memberRevision++; privateFeed=null; memberRequest=null; articleRequest=null;
    verifiedRows.clear();
    root.PoseidonDossier?.setPredictions(null);
  }
  function syncAccess(force=false) {
    const current=access(), changed=current !== checkedAccess || (privateFeed && !verified());
    if (changed || force) {
      clearPrivate(); checkedAccess=current; memberAttempt=0;
      render();
    }
    if (!current || !edition || verified() || memberRequest || Date.now()<memberAttempt) return;
    const run=++memberRevision;
    memberAttempt=Date.now()+60000;
    memberRequest=root.loadPredictions(()=>run===memberRevision,edition,feed).then(result=>{
      if (run!==memberRevision || !result.sameSession?.()) return;
      root.showPredictionSource?.(result);
      if (!['membru','web-free'].includes(result.sursa) || dayOf(result.data?.generated_at)!==edition ||
          result.data.generated_at !== feed.generated_at || !Array.isArray(result.data.matches)) return;
      privateFeed=result;
      verifiedRows=new Map(result.data.matches.filter(m=>!m.locked && dayOf(m.match_date)===edition).map(m=>[m.fixture_id,m]));
      root.PoseidonDossier?.setPredictions(result.data,result.sursa === 'web-free' ? edition : null);
    }).catch(()=>{}).finally(()=>{
      if (run===memberRevision) {memberRequest=null;render();}
    });
  }
  function availablePrivate(row) {
    if (!verified() || !row.forecast) return null;
    const match=verifiedRows.get(row.fixture_id);
    return match && Date.parse(match.match_date)===Date.parse(row.match_date) ? match : null;
  }
  async function getPublic(path,timeout=8000) {
    const res=await fetch(path,{credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(timeout)});
    if (!res.ok) throw new Error('Public metadata unavailable');
    return res.json();
  }
  function loadFinals(resumed=false) {
    const now=Date.now();
    if (!edition || resultsRequest || now<nextResultsCheck && !resumed) return;
    const saved=edition;
    const req=fetchResults(saved,resultsTimestamp,getPublic,activeBundle?.results ?? null);
    resultsRequest=req;
    nextResultsCheck=now+15*60*1000;
    req.then(({scores:next,updated})=>{
      if (resultsRequest!==req || edition!==saved) return;
      resultsTimestamp=updated;
      const regroup=rows.some(row=>section(row,Date.now(),finals)!==section(row,Date.now(),next));
      finals=next;
      if (regroup) render();
      else for (const node of board.querySelectorAll('[data-result-for]')) {
        const source=rowsById.get(Number(node.dataset.resultFor));
        if (source) showResult(node,source);
      }
    }).catch(()=>{
      if (resultsRequest===req) nextResultsCheck=Date.now()+60000;
    }).finally(()=>{if(resultsRequest===req) resultsRequest=null;});
  }
  let rowsById=new Map();
  function showResult(node,row) {
    const past=Date.parse(row.match_date)<=Date.now(), final=past ? finals.get(row.fixture_id) : undefined;
    node.hidden=final===undefined && (!past || Object.hasOwn(statusKeys,row.status));
    node.textContent=node.hidden ? '' : final!==undefined ? resultText()[2]+' · '+final : resultText()[1];
    node.classList.toggle('is-final',final!==undefined);
  }
  function applyManifest(bundle) {
    filterProIds=verifiedProIds(bundle?.prematch,edition,rows);
    proIds=filterProIds;
    publicEntries=bundle?.samples.samples || [];
    sampleId=publicEntries.find(row=>row.languages?.includes(lang()))?.fixture_id ?? null;
  }
  function lazy(target,label,task) {
    const box=el('details','pd-fold'), summary=el('summary','pd-summary',label), body=el('div','');
    box.append(summary,body);target.append(box);
    let loaded=false;
    const run=async()=>{
      if (!box.open || loaded) return;
      loaded=true;body.replaceChildren(el('p','pd-status',tr('loading')));
      try { await task(body); }
      catch (_) {
        if (!body.isConnected) return;
        const retry=el('button','pd-retry',tr('matchlist.retryDossier'));
        retry.type='button'; retry.addEventListener('click',()=>{loaded=false;run();});
        body.replaceChildren(el('p','pd-status',tr('matchlist.dossierLoadError')),retry);
      }
    };
    box.addEventListener('toggle',run);
    return body;
  }
  function tacticalSample(id) {
    const reportLang=root.PoseidonPublicEditorial?.language(lang());
    return !!reportLang && publicEntries.some(row=>row.fixture_id===id && row.languages?.includes(reportLang));
  }
  const editorialRuns=new WeakMap();
  async function editorial(panel,row) {
    const publicB=root.PoseidonPublicEditorial;
    const savedDay=edition,language=lang(),ticket={};
    editorialRuns.set(panel,ticket);
    if (tacticalSample(row.fixture_id)) {
      const match=await publicB.forEntry({day:savedDay,...row},publicB.language(language),activeBundle?.tactical ?? null);
      if (!panel.isConnected || editorialRuns.get(panel)!==ticket || savedDay!==edition || language!==lang() || !tacticalSample(row.fixture_id)) return;
      if (match) {
        publicB.renderRow(panel,match,language);
        if (!verified() || access()!=='pro') return;
      }
    }
    originalEditorial(panel,row);
  }
  function articles() {
    if (!verified() || (access()!=='pro' && privateFeed.sursa!=='web-free')) throw new Error('Access unavailable');
    const day=edition;
    if (!articleRequest) {
      const request=(async()=>{
        const response=await (privateFeed.sursa==='web-free' ? members().getWebFree('analize',AbortSignal.timeout(9000)) :
          members().getProtected('/api/analize/'+day,AbortSignal.timeout(9000)));
        if (!response.ok) throw new Error('Editorial unavailable');
        const payload=await response.json();
        if (payload.date!==day || !Array.isArray(payload.items)) throw new Error('Invalid edition');
        return payload;
      })();
      articleRequest=request;
      request.catch(()=>{if(articleRequest===request) articleRequest=null;});
    }
    return articleRequest;
  }
  async function showPicks(container,language) {
    const day=edition,revision=memberRevision;
    const current=()=>verified() && access()==='pro' && revision===memberRevision && day===edition &&
      language===lang() && filter==='pro' && container.isConnected && q('#day-fixtures')===container;
    try {
      const [data,report]=await Promise.all([articles(),root.loadProReport()]);
      if (!current()) return;
      const byId=new Map();
      for (const item of data.items) {
        const id=item?.match?.fixture_id;
        byId.set(id,byId.has(id)?null:item);
      }
      for (const line of container.querySelectorAll('.pro-verdict')) {
        const id=Number(line.dataset.pick);
        const pick=primaryLine(byId.get(id),rowsById.get(id),report,language);
        line.replaceChildren(el('span','',pick?.market||copy(13)));
        if (pick) line.append(el('b','',pick.probability || (pick.raw ? copy(10)+' · '+pick.raw : copy(11))));
      }
    } catch {
      if(current()) for(const line of container.querySelectorAll('.pro-verdict')) line.textContent=tr('dashboard.data.unavailable');
    }
  }
  function originalEditorial(panel,row) {
    const sample=sampleId===row.fixture_id, exists=proIds?.has(row.fixture_id);
    if (!sample && exists===false) {panel.append(el('p','pd-note',tr('today.noPro')));return;}
    const paid=verified() && (access()==='pro' || privateFeed.sursa==='web-free');
    if (!sample && !paid) {
      if (exists && access()!=='pro' && !members()?.webFreeDay?.()) {
        const cta=el('a','pd-cta',copy(9)+' →');
        cta.href='https://www.patreon.com/checkout/PoseidonPredictions?rid=28975836';
        cta.target='_blank';cta.rel='noopener noreferrer';
        Object.assign(cta.dataset,{conversion:'plan-outbound',conversionTier:'pro',conversionSource:'locked-match'});
        const offer=el('div','pro-direct');
        const price=el('poseidon-patreon-price');
        if (filter==='pro') {
          panel.classList.add('pro-first');
          panel.parentElement.prepend(panel);
          offer.append(cta,price);
        } else offer.append(price,cta);
        panel.append(offer);
        root.PoseidonConversion?.observeLockedOffers?.(panel,edition);
      }
      return;
    }
    const publicSample=sample && !(paid && access()==='pro');
    lazy(panel,publicSample ? tr('redesign.edition.badge') : tr('today.editorial'),async body=>{
      const active=()=>body.isConnected && edition===dayOf(row.match_date) && (publicSample || (verified() && access()===checkedAccess));
      let item;
      if (publicSample) {
        const payload=await root.PoseidonDossier.samplePayload(edition);
        if (payload?.date===edition && payload.item?.match?.fixture_id===row.fixture_id) item=payload.item;
      } else {
        const data=await articles();
        item=root.proAnalysisForFixture(data,edition,row.fixture_id,access()==='pro');
      }
      if (!active()) return;
      if (!item || Date.parse(item.match?.match_date)!==Date.parse(row.match_date)) {
        body.textContent=tr('today.noPro');return;
      }
      const preferred=lang(), analysis=root.proAnalysisText(item,preferred);
      if (!analysis?.text && (publicSample || access()!=='pro' || !root.isSaturdaySelection(item,edition))) throw new Error('Editorial unavailable');
      const report=el('article','pd-article'); report.lang=analysis.lang;
      report.innerHTML=root._md(analysis.text); // Existing renderer escapes editorial input first.
      body.replaceChildren(report);
      if (!publicSample && access()==='pro') {
        void root.PoseidonDossier.tacticalRevision(body,item,edition,preferred,active);
      }
      if (analysis.text && analysis.lang!==preferred) {
        const language=new Intl.DisplayNames([preferred],{type:'language'}).of(analysis.lang);
        body.prepend(el('p','pd-note',tr('dashboard.analysis.fallback').replace('{language}',language)));
      }
    });
  }
  function details(panel,row) {
    const paid=availablePrivate(row);
    const match=paid || (row.free ? row.forecast : null);
    const slot=el('div','pd-editorial');slot.id='editorial-'+row.fixture_id;
    if (!row.forecast) {panel.append(el('p','pd-note',tr('today.missing')),slot);editorial(slot,row);return;}
    const cells=el('dl','pd-cells');
    for (const [label,key] of [['over_2_5','prob_over_2_5'],['btts','prob_btts'],['ht_over_0_5','prob_ht_over_0_5']]) {
      const col=el('div','pd-cell'), value=match?.[key];
      const locked=!match && !access();
      col.append(el('dt','',tr('dashboard.market.'+label)),el('dd',locked?'pd-locked':'', locked ? tr('today.locked') : valid(value)?formatP(value):'—'));
      cells.append(col);
    }
    panel.append(cells);
    if (match) {
      lazy(panel,tr('filters.allmarket'),async body=>{
        const tmp=el('div','');
        tmp.innerHTML=root.renderMatch(match,'',!!paid,'overview',false);
        const report=tmp.querySelector('.match-report');
        if (!report) throw new Error('Invalid markets');
        report.querySelector('.report-summary')?.remove();
        body.replaceChildren(report);
      });
      const publicId=row.free && root.PoseidonDossier.publicFixtureIds(feed).has(row.fixture_id);
      if (paid || publicId) lazy(panel,tr('today.stats'),async body=>{
        body.className='pd-history-content';
        await root.PoseidonDossier.inlineStatistics(body,row,edition,lang(),!!publicId,()=>body.isConnected && (!!publicId || !!availablePrivate(row)));
      });
    } else if (access()) {
      panel.append(el('p','pd-note',tr(memberRequest?'loading':'dashboard.data.unavailable')));
    } else {
      const cta=el('a','pd-cta visitor-unlock',tr('today.unlock'));
      cta.href='meciuri.html?lang='+encodeURIComponent(lang())+'#abonament-basic';
      cta.dataset.fixture=String(row.fixture_id);
      cta.dataset.conversion='plan-intent';cta.dataset.conversionSource='locked-match';cta.dataset.conversionTier='basic';
      panel.append(cta);
    }
    panel.append(slot);editorial(slot,row);
  }
  let fraction,clock;
  const formatP=p=>fraction.format(p).replace(/[\s\u00a0\u202f]+(?=%)/g,'');
  function fixture(row) {
    const shell=el('div','fixture-shell'),button=el('button','fixture-toggle');
    button.type='button';button.dataset.fixture=row.fixture_id;
    const id='match-'+row.fixture_id, expanded=openId===row.fixture_id;
    button.id=id;button.setAttribute('aria-expanded',String(expanded));
    button.setAttribute('aria-controls',id+'-panel');
    const label=el('span','match-label'),time=el('time','match-time',row.status==='TBD'?'—':clock.format(Date.parse(row.match_date)));
    time.dateTime=row.match_date;
    const timeWrap=el('span','time-wrap');timeWrap.append(time);
    if (Object.hasOwn(statusKeys,row.status) && section(row,Date.now(),finals)==='other') timeWrap.append(el('small','status-text',tr('today.'+statusKeys[row.status])));
    const names=el('span','team-names');names.append(el('span','',row.home_team),el('span','versus','–'),el('span','',row.away_team));
    const teams=el('span','match-teams');teams.append(names);
    const resultNote=el('small','result-note');
    resultNote.dataset.resultFor=String(row.fixture_id);showResult(resultNote,row);teams.append(resultNote);
    if (row.free) teams.append(el('small','free-note',tr('today.freeDossier')));
    const showP=predicted(row);
    if (!showP) teams.append(el('small','missing-note',tr('today.missing')));
    label.append(timeWrap,teams);button.append(label);
    for (const [i,key] of oneXTwo.entries()) {
      const value=showP?formatP(row.forecast[key]):'—',mark=['1','X','2'][i];
      const cell=el('span','pct'), inlineLabel=el('span','inline-outcome',mark);
      inlineLabel.setAttribute('aria-hidden','true');
      cell.append(inlineLabel,el('b','pct-value',value));
      cell.setAttribute('aria-label',mark+' '+value);
      button.append(cell);
    }
    const arrow=el('span','disclosure');arrow.setAttribute('aria-hidden','true');button.append(arrow);
    if(filter==='pro' && verified() && access()==='pro'){
      const line=el('span','pro-verdict',tr('loading'));
      line.dataset.pick=String(row.fixture_id);button.append(line);
    }
    const panel=el('div','match-detail pd-panel');panel.id=id+'-panel';panel.hidden=!expanded;
    panel.setAttribute('aria-labelledby',id);
    shell.append(button,panel);return shell;
  }
  function refreshPanel() {
    if (!openId) return;
    const row=rows.find(m=>m.fixture_id===openId), panel=doc.getElementById('match-'+openId+'-panel');
    if (!panel || !row || panel.hidden) return;
    panel.replaceChildren();
    details(panel,row);
    root.PoseidonConversion?.observeLockedOffers?.(panel,edition);
  }
  function updateProButton() {
    q('#pro-fixtures').textContent=labels()[0]+(filterProIds ? ' · '+filterProIds.size : '');
  }
  // Closing an earlier panel removes its entire height above the tapped row.
  // Correct the residual displacement after layout, including native scroll anchoring.
  function keepPosition(button, top, opening) {
    if (!button?.isConnected) return;
    const rect=button.getBoundingClientRect();
    if (opening) {
      const viewport=root.visualViewport;
      const start=viewport?.offsetTop || 0;
      const end=start+(viewport?.height || root.innerHeight);
      const header=doc.querySelector('.home-nav-bar')?.getBoundingClientRect();
      const inset=header && header.top<=start+1 ? Math.max(start,header.bottom) : start;
      const heading=button.closest('.day-section')?.querySelector('.section-heading');
      const bar=heading && root.getComputedStyle(heading).position==='sticky' ? heading.offsetHeight : 0;
      top=Math.max(inset+bar+8,Math.min(top,end-rect.height-112));
    }
    const delta=rect.top-top;
    if (Math.abs(delta)>=1) root.scrollBy({top:delta,behavior:'instant'});
  }
  function render(preserve=true) {
    const anchor=preserve && openId ? doc.getElementById('match-'+openId) : null;
    const prior=anchor?.getBoundingClientRect();
    const now=Date.now(),language=lang(),state=q('[data-edition-status]');
    fraction=new Intl.NumberFormat(language,{style:'percent',maximumFractionDigits:1});
    clock=new Intl.DateTimeFormat(language,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone});
    const day=edition || today(), date=q('[data-home-date]');
    date.dateTime=day;
    date.textContent=new Intl.DateTimeFormat(language,{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:zone}).format(Date.parse(day+'T12:00:00Z'));
    const title=q('#today-title');
    title.dataset.i18n=edition && edition!==today() ? 'today.latest':'today.title';
    title.textContent=tr(title.dataset.i18n);
    const count=n=>tr(n===1?'matchlist.oneMatch':'matchlist.matchCount',n);
    const overview=feed && edition ? editionSummary(rows,language) : null;
    const totals=q('[data-home-count]'),freeButton=q('#free-fixtures');
    totals.replaceChildren();
    if (overview) {
      for (const [number,label] of [overview.scheduled,overview.predictions]) {
        const part=el('span');
        part.append(el('strong','',number),' '+label);
        totals.append(part);
      }
    }
    freeButton.removeAttribute('data-i18n');freeButton.textContent=overview?.dossiers ?? tr('matchlist.free');
    const previous=!!edition && edition!==today();
    sampleId=publicEntries.find(row=>row.languages?.includes(language))?.fixture_id ?? null;
    configure();
    const passing=row=>smartMatch(row,settings,availablePrivate(row),section(row,now,finals));
    const filtered=Object.keys(settings).length ? rows.filter(passing) : rows;
    updateProButton();q('#elapsed-fixtures').textContent=resultText()[0];
    q('#pro-filter-sample').hidden = filter !== 'pro' || !filterProIds?.has(sampleId) || !filtered.includes(rowsById.get(sampleId)) ||
      !matchesQuery(rowsById.get(sampleId),fold(q('#team-query').value));
    for (const name of ['all','free','pro','elapsed']) q('#'+name+'-fixtures').setAttribute('aria-pressed',String(filter===name));
    state.hidden=!!feed && !previous;
    const message=previous?'visitor.home.previousEdition':readyDay!==today()?'loading':'dashboard.data.unavailable';
    state.dataset.i18n=message;state.textContent=tr(message);
    const result=q('#day-fixtures'),fragment=doc.createDocumentFragment(),groups=selections(filtered,q('#team-query').value,filter==='free',now,filter==='pro' ? filterProIds || new Set() : null,filter==='elapsed',finals);
    let shown=0;nextChange=Infinity;
    for (const row of rows) if (section(row,now,finals)==='next') nextChange=Math.min(nextChange,Date.parse(row.match_date));
    for (const [stage,leagues] of Object.entries(groups)) {
      if (!leagues.size) continue;
      const sectionEl=el('section','day-section'),heading=el('div','section-heading');
      sectionEl.dataset.section=stage;
      const size=[...leagues.values()].reduce((s,g)=>s+g.length,0);
      heading.append(el('h2','',tr(stage==='elapsed'?'visitor.home.started':'today.'+stage)),el('span','section-count',size));
      const shortcut=el('button','back-to-search',({ro:'Caută',en:'Search',it:'Cerca',es:'Buscar',fr:'Chercher',id:'Cari'})[language] || 'Search');
      shortcut.type='button';
      shortcut.setAttribute('aria-label',tr('simplify.search.label'));
      shortcut.addEventListener('click',()=>{
        const field=q('#team-query');
        field.focus({preventScroll:true});
        field.scrollIntoView({block:'center',behavior:'instant'});
      });
      heading.append(shortcut);
      sectionEl.append(heading); shown+=size;
      for (const fixtures of leagues.values()) {
        const {country,league}=fixtures[0],card=el('section','league-card'),head=el('div','league-head'),leagueName=el('h3','');
        if (country) {
          const label=el('span','country'),flag=el('span','country-flag',root.PoseidonCountry.flag(country));flag.setAttribute('aria-hidden','true');
          label.append(flag,doc.createTextNode(root.PoseidonCountry.label(country,language)));leagueName.append(label);
        }
        leagueName.append(el('span','league-title',league));head.append(leagueName);
        for (const mark of ['1','X','2']) head.append(el('span','column-key',mark));
        card.append(head,...fixtures.map(fixture));sectionEl.append(card);
      }
      fragment.append(sectionEl);
    }
    if (filter==='pro' && !filterProIds) fragment.append(el('p','empty-state',labels()[1]));
    else if (feed && !shown) fragment.append(el('p','empty-state',filter==='pro' && filterProIds.size===0 ? labels()[2] : tr('dashboard.table.empty')));
    result.replaceChildren(fragment);
    const pending=filter==='pro' && !filterProIds;
    tally.textContent=feed && !pending ? count(shown) : '';
    q('#query-status').textContent=pending ? labels()[1] : tally.textContent;
    if(filter==='pro' && verified() && access()==='pro' && shown) void showPicks(result,language);
    lastLang=language;refreshPanel();
    if (prior && prior.bottom>0 && prior.top<root.innerHeight)
      keepPosition(doc.getElementById(anchor.id),prior.top,false);
  }
  board.addEventListener('click',event=>{
    const button=event.target.closest('button[data-fixture]');
    if (!button) return;
    const id=Number(button.dataset.fixture), top=button.getBoundingClientRect().top;
    if(openId!==null) {
      const old=doc.getElementById('match-'+openId),panel=doc.getElementById('match-'+openId+'-panel');
      old?.setAttribute('aria-expanded','false');
      if(panel){panel.hidden=true;panel.replaceChildren();}
    }
    openId=openId===id?null:id;
    if(openId!==null){button.setAttribute('aria-expanded','true');doc.getElementById(button.getAttribute('aria-controls')).hidden=false;refreshPanel();}
    keepPosition(button,top,openId!==null);
  });
  // Keep only this history entry's public list context, never member data or URL parameters.
  let returning=null;
  const sampleLink=q('[data-visitor-sample-link]');
  sampleLink.addEventListener('click',event=>{
    if (filter!=='pro' || !sampleId || event.defaultPrevented || event.button ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const proReturn={edition,sampleId,criteria:settings,term:q('#team-query').value,top:sampleLink.getBoundingClientRect().top};
    try {root.history.replaceState({...root.history.state,proReturn},'');}
    catch { /* Native navigation remains available if history writes are restricted. */ }
  });
  function restoreList() {
    const saved=root.history.state?.proReturn;
    if (!saved || !edition) return false;
    const state={...root.history.state};
    delete state.proReturn;
    try {root.history.replaceState(state,'');} catch {return false;}
    if (saved.edition!==edition || saved.sampleId!==sampleId || !filterProIds?.has(sampleId) ||
        typeof saved.term!=='string' || !Number.isFinite(saved.top) ||
        !matchesQuery(rowsById.get(sampleId),fold(saved.term))) return false;
    filter='pro';settings=cleanRules(saved.criteria);controlsLang=null;
    q('#team-query').value=saved.term;
    returning=saved;
    return true;
  }
  function restoreSamplePosition() {
    const saved=returning;
    if (!saved || !sampleLink.getClientRects().length) return;
    root.requestAnimationFrame(()=>{
      if (returning!==saved) return;
      returning=null;
      if (saved.edition===edition && saved.sampleId===sampleId && sampleLink.getClientRects().length)
        keepPosition(sampleLink,Math.max(0,Math.min(saved.top,root.innerHeight-sampleLink.offsetHeight)),false);
    });
  }
  for (const name of ['pointerdown','keydown','wheel','touchstart'])
    root.addEventListener(name,()=>{returning=null;},{passive:true});
  for (const name of ['all','free','pro','elapsed']) q('#'+name+'-fixtures').addEventListener('click',()=>{filter=name;render(false);});
  q('#team-query').addEventListener('input',()=>{openId=null;render();});
  function update(data,ready,bundle=null) {
    const currentDay=dayOf(data?.generated_at), changed=data!==feed || bundle!==activeBundle;
    if (changed) {
      if (edition && data!==feed) {
        clearPrivate();checkedAccess='';filterProIds=null;proIds=null;sampleId=null;publicEntries=[];openId=null;
      }
      if (edition!==currentDay) {finals=new Map();resultsRequest=null;nextResultsCheck=0;resultsTimestamp=-Infinity;}
      rows=editionRows(data);rowsById=new Map(rows.map(row=>[row.fixture_id,row]));feed=data;edition=currentDay;activeBundle=bundle;
      applyManifest(bundle);
      restoreList();
      const scores=verifiedFinals(bundle?.results,edition);
      const updated=Date.parse(bundle?.results?.updated_at);
      if (scores && updated>=resultsTimestamp) {finals=scores;resultsTimestamp=updated;}
    }
    const renderNow=changed || readyDay!==ready || lastLang!==lang() || Date.now()>=nextChange;
    readyDay=ready;
    if (renderNow) render();
    restoreSamplePosition();
    syncAccess();loadFinals();
  }
  function tick() {
    syncAccess();loadFinals();
    if (Date.now()>=nextChange || lang()!==lastLang) render();
  }
  root.addEventListener('storage',e=>{if (!e.key || e.key==='poseidon_members_token')syncAccess(true);});
  const resume=()=>{loadFinals(true);tick();};
  root.addEventListener('pageshow',event=>{
    if (event.persisted && restoreList()) {render(false);restoreSamplePosition();}
    resume();
  });
  root.addEventListener('online',resume);
  root.addEventListener('poseidon:dictionary-ready',render);
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden) resume();});
  root.PoseidonToday={update,tick,restoreSamplePosition};
})(typeof window==='undefined'?null:window);
