/* The public report is selected by the edition's public sample index. */
(function (root) {
  'use strict';
  const words={
    ro:{badge:'Exemplu public · Fișă tactică Pro',model:'Probabilitatea Poseidon',league:'Reper istoric în ligă',
      read:'Citește fișa tactică completă',close:'Estimarea este apropiată de frecvența ligii. Diferența nu demonstrează un avantaj predictiv.',
      distinct:'Reperul descrie rezultatele istorice ale ligii.'},
    en:{badge:'Public example · Pro tactical report',model:'Poseidon probability',league:'Historical league frequency',
      read:'Read the full tactical report',close:'The estimate is close to the observed league frequency. This difference does not establish a predictive advantage.',
      distinct:'The benchmark describes historical results in this league.'},
  };
  const make=(tag,value,cls)=>{
    const el=document.createElement(tag);
    if(value!==undefined) el.textContent=value;
    if(cls) el.className=cls;
    return el;
  };
  const zone='Europe/Bucharest', calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone});
  const supports=lang=>Object.hasOwn(words,lang);
  const language=lang=>supports(lang)?lang:'en';
  const fallbackLabels={es:'Ficha en inglés',it:'Scheda in inglese',fr:'Fiche en anglais',id:'Laporan dalam bahasa Inggris'};
  const freeExampleLabels={ro:'Exemplu gratuit · Pro',en:'Free example · Pro',es:'Ejemplo gratuito · Pro',it:'Esempio gratuito · Pro',fr:'Exemple gratuit · Pro',id:'Contoh gratis · Pro'};
  function translatedBadge(lang,card=false) {
    const reportLang=language(lang);
    const label=card ? (freeExampleLabels[lang] || freeExampleLabels.en) : words[reportLang].badge;
    const badge=make('small',label,'sample-b-badge');
    badge.lang=card ? lang : reportLang;
    if (reportLang!==lang) {
      const note=make('span',' · '+(fallbackLabels[lang] || 'English'));
      note.lang=Object.hasOwn(fallbackLabels,lang)?lang:'en';
      badge.append(note);
    }
    return badge;
  }
  const nonempty=s=>typeof s==='string' && !!s.trim();
  const validSource=s=>nonempty(s?.date) && Number.isFinite(Date.parse(s.date)) && nonempty(s.title?.ro) && nonempty(s.title?.en) && /^https:\/\//.test(s.url);
  let requestedDay='',retryAfter=0,request=null;
  function verified(data,entry,lang) {
    if (!data || !supports(lang) || data.day!==entry.day || data.fixture_id!==entry.fixture_id ||
        !Number.isSafeInteger(data.fixture_id) || data.fixture_id<1 ||
        data.home!==entry.home_team || data.away!==entry.away_team || data.league!==entry.league ||
        ![data.home,data.away,data.league].every(nonempty) || Date.parse(data.kickoff)!==Date.parse(entry.match_date) ||
        ![data.kickoff,data.original_at,data.revision_at,data.league_from,data.league_to].every(x=>Number.isFinite(Date.parse(x))) ||
        calendar.format(Date.parse(data.kickoff))!==data.day || Date.parse(data.original_at)>Date.parse(data.revision_at) ||
        Date.parse(data.revision_at)>=Date.parse(data.kickoff) || Date.parse(data.revision_at)>Date.now() ||
        Date.parse(data.league_from)>Date.parse(data.league_to) || Date.parse(data.league_to)>Date.parse(data.kickoff) ||
        !Number.isFinite(data.model_pct) || data.model_pct<0 || data.model_pct>100 || !Number.isSafeInteger(data.league_n) ||
        !Number.isSafeInteger(data.league_hits) || data.league_n<1 || data.league_hits<0 || data.league_hits>data.league_n ||
        !Array.isArray(data.sources) || !data.sources.length || !data.sources.every(validSource)) return false;
    return ['ro','en'].every(l=>['verdict','context','watch','risk'].every(k=>nonempty(data.copy?.[l]?.[k])));
  }
  async function forEntry(entry,lang,frozen) {
    if (!entry || !supports(lang)) return null;
    if (frozen!==undefined) return verified(frozen,entry,lang) ? frozen : null;
    if (entry.day!==calendar.format(Date.now())) return null;
    if (requestedDay!==entry.day || Date.now()>=retryAfter || !request) {
      requestedDay=entry.day;retryAfter=Date.now()+60000;
      request=fetch('data/public-editorial-b.json',{credentials:'omit',cache:'no-cache',signal:AbortSignal.timeout(3000)})
        .then(response=>response.ok ? response.json() : null).catch(()=>null);
    }
    const data=await request;
    return verified(data,entry,lang) ? data : null;
  }
  function link(data,lang) {
    const a=make('a',words[lang].read+' →','visitor-sample-action sample-b-link');
    a.href='analize/meci/'+data.fixture_id+'/'+lang+'.html';
    a.dataset.conversion='sample';a.dataset.conversionSource='dashboard';
    return a;
  }
  function metrics(data,lang) {
    const w=words[lang],dl=make('dl',undefined,'sample-b-metrics');
    const pct=new Intl.NumberFormat(lang,{maximumFractionDigits:1,style:'percent'});
    for (const [label,p] of [[w.model,data.model_pct/100],[w.league,data.league_hits/data.league_n]]) {
      const col=make('div'), stat=make('dd',pct.format(p));
      if (label===w.league) stat.append(make('small',' ('+data.league_hits+'/'+data.league_n+')'));
      col.append(make('dt',label),stat);dl.append(col);
    }
    return dl;
  }
  function renderRow(panel,data,locale) {
    const lang=language(locale),inside=make('div',undefined,'sample-b-inline'), copy=data.copy[lang];
    inside.lang=lang;
    inside.append(translatedBadge(locale),make('strong',copy.verdict,'sample-b-row-verdict'),
      metrics(data,lang),make('p',copy.watch),link(data,lang));
    panel.append(inside);
  }
  function renderCard(card,data,locale) {
    const lang=language(locale),w=words[lang], copy=data.copy[lang];
    const fmt=new Intl.DateTimeFormat(lang,{timeZone:zone,year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'});
    let article=card.querySelector('.sample-b-feature');
    if (!article) {article=make('div',undefined,'sample-b-feature');card.prepend(article);}
    const roundedLeague=Math.round(100*data.league_hits/data.league_n);
    article.lang=lang;
    article.replaceChildren(translatedBadge(locale,true),make('h2',data.home+' – '+data.away),make('p',data.league+' · '+fmt.format(Date.parse(data.kickoff))),
      make('strong',copy.verdict,'sample-b-verdict'),metrics(data,lang),make('p',roundedLeague===Math.round(data.model_pct)?w.close:w.distinct,'sample-b-limit'),
      make('p',copy.context),link(data,lang));
    card.classList.add('sample-b-active');
  }
  function clearCard(card) {
    card.classList.remove('sample-b-active');
    card.querySelector('.sample-b-feature')?.remove();
  }
  root.PoseidonPublicEditorial={language,forEntry,renderRow,renderCard,clearCard};
})(window);
