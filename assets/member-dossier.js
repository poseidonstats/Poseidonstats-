/* Dosarul statistic folosește exclusiv datele servite de zona de membri. */
(function (root) {
  "use strict";
  const siteDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" });
  const labels = {
    ro: {
      open: "Dosarul meciului", member: "Membru", close: "Închide", tabs: ["Echipe", "Goluri", "Reprize", "Cornere"],
      scope: "Meciuri din competiție", scopes: ["Acasă / deplasare", "Toate meciurile"],
      home: "Acasă", away: "În deplasare", match: "meci", matches: "meciuri", metric: "Indicator",
      updated: "Date până la", season: "Sezon", loading: "Se încarcă dosarul…",
      missing: "Dosarul nu este disponibil pentru acest meci.", partial: "Acoperire parțială. Numitorul arată meciurile cu date confirmate din selecția curentă.",
      emptyHistory: "Încă nu avem meciuri confirmate în această competiție și în acest sezon.",
      emptyScope: "Nu avem meciuri confirmate pentru terenul selectat.", emptyHalves: "Nu avem scoruri confirmate la pauză pentru selecția curentă.",
      cornerCoverage: "Meciuri cu date / meciuri selectate. Valorile lipsă sunt marcate cu —.",
      perGame: "/ meci", latest: "Rezultate · cele mai recente primele",
      headers: ["Data", "Adversar", "Scor (echipa prima)"], outcomes: ["Victorii", "Egaluri", "Înfrângeri", "Puncte / meci"],
      goals: ["Goluri marcate", "Goluri primite", "Peste 2,5", "Ambele echipe au marcat", "Fără gol marcat", "Fără gol primit"],
      halves: ["Marcate în prima repriză", "Primite în prima repriză", "Marcate în a doua repriză", "Primite în a doua repriză", "În avantaj la pauză", "La egalitate la pauză", "Condusă la pauză"],
      corners: ["Cornere obținute", "Cornere cedate", "Total în meci"],
      login: "Sesiunea de membru trebuie reînnoită.", retry: "Încearcă din nou peste câteva momente.",
      viewEditorial: "Vezi analiza Pro", editorial: "Analiza Pro", editorialLoading: "Se încarcă analiza…", editorialMissing: "Nu există o analiză Pro publicată pentru acest meci.",
    },
    en: {
      open: "Match stats", member: "Member", close: "Close", tabs: ["Teams", "Goals", "By half", "Corners"],
      scope: "Matches in this competition", scopes: ["Home / away", "All matches"],
      home: "Home", away: "Away", match: "match", matches: "matches", metric: "Metric",
      updated: "Data as of", season: "Season", loading: "Loading match stats…",
      missing: "Match stats are unavailable.", partial: "Partial coverage. The denominator shows matches with confirmed data in this selection.",
      emptyHistory: "There are no confirmed matches in this competition and season yet.",
      emptyScope: "There are no confirmed matches for the selected venue.", emptyHalves: "There are no confirmed half-time scores for this selection.",
      cornerCoverage: "Matches with data / selected matches. Missing values show as —.",
      perGame: "/ match", latest: "Results · most recent first",
      headers: ["Date", "Opponent", "Score (team first)"], outcomes: ["Wins", "Draws", "Losses", "Points / match"],
      goals: ["Goals scored", "Goals conceded", "Over 2.5", "Both teams scored", "Failed to score", "Clean sheets"],
      halves: ["First-half goals scored", "First-half goals conceded", "Second-half goals scored", "Second-half goals conceded", "Ahead at half-time", "Level at half-time", "Behind at half-time"],
      corners: ["Corners won", "Corners conceded", "Match total"],
      login: "Renew your member session.", retry: "Try again in a moment.",
      viewEditorial: "View Pro report", editorial: "Pro match report", editorialLoading: "Loading the Pro report…", editorialMissing: "No Pro report was published for this match.",
    },
    es: {
      open: "Ficha del partido", member: "Miembro", close: "Cerrar", tabs: ["Equipos", "Goles", "Por parte", "Córneres"],
      scope: "Partidos en esta competición", scopes: ["Local / visitante", "Todos los partidos"],
      home: "Local", away: "Visitante", match: "partido", matches: "partidos", metric: "Indicador",
      updated: "Datos hasta", season: "Temporada", loading: "Cargando la ficha…",
      missing: "La ficha de este partido no está disponible.", partial: "Cobertura parcial. El denominador indica los partidos seleccionados con datos confirmados.",
      emptyHistory: "Aún no hay partidos confirmados en esta competición y temporada.",
      emptyScope: "No hay partidos confirmados en la sede seleccionada.", emptyHalves: "No hay resultados confirmados al descanso para esta selección.",
      cornerCoverage: "Partidos con datos / partidos seleccionados. Los valores ausentes se muestran con —.",
      perGame: "/ partido", latest: "Resultados · más recientes primero",
      headers: ["Fecha", "Rival", "Marcador (equipo primero)"], outcomes: ["Victorias", "Empates", "Derrotas", "Puntos / partido"],
      goals: ["Goles a favor", "Goles en contra", "Más de 2,5", "Ambos equipos marcaron", "Sin marcar", "Portería a cero"],
      halves: ["Goles a favor en la primera parte", "Goles en contra en la primera parte", "Goles a favor en la segunda parte", "Goles en contra en la segunda parte", "En ventaja al descanso", "Empate al descanso", "En desventaja al descanso"],
      corners: ["Córneres a favor", "Córneres en contra", "Total en el partido"],
      login: "Renueva tu sesión de miembro.", retry: "Inténtalo de nuevo en unos instantes.",
      viewEditorial: "Ver análisis Pro", editorial: "Análisis Pro", editorialLoading: "Cargando el análisis…", editorialMissing: "No se ha publicado un análisis Pro para este partido.",
    },
    it: {
      open: "Scheda della partita", member: "Membro", close: "Chiudi", tabs: ["Squadre", "Gol", "Per tempo", "Corner"],
      scope: "Partite in questa competizione", scopes: ["Casa / trasferta", "Tutte le partite"],
      home: "In casa", away: "In trasferta", match: "partita", matches: "partite", metric: "Indicatore",
      updated: "Dati aggiornati al", season: "Stagione", loading: "Caricamento della scheda…",
      missing: "La scheda non è disponibile per questa partita.", partial: "Copertura parziale. Il denominatore indica le partite selezionate con dati confermati.",
      emptyHistory: "Nessuna partita confermata in questa competizione e stagione.",
      emptyScope: "Nessuna partita confermata per il campo selezionato.", emptyHalves: "Nessun risultato confermato all’intervallo per questa selezione.",
      cornerCoverage: "Partite con dati / partite selezionate. I valori mancanti sono indicati con —.",
      perGame: "/ partita", latest: "Risultati · dal più recente",
      headers: ["Data", "Avversario", "Risultato (squadra per prima)"], outcomes: ["Vittorie", "Pareggi", "Sconfitte", "Punti / partita"],
      goals: ["Gol fatti", "Gol subiti", "Oltre 2,5", "Entrambe a segno", "Nessun gol fatto", "Nessun gol subito"],
      halves: ["Gol fatti nel primo tempo", "Gol subiti nel primo tempo", "Gol fatti nel secondo tempo", "Gol subiti nel secondo tempo", "In vantaggio all’intervallo", "In parità all’intervallo", "In svantaggio all’intervallo"],
      corners: ["Corner a favore", "Corner concessi", "Totale nella partita"],
      login: "Rinnova la sessione da membro.", retry: "Riprova tra qualche istante.",
      viewEditorial: "Vedi analisi Pro", editorial: "Analisi Pro", editorialLoading: "Caricamento dell’analisi…", editorialMissing: "Nessuna analisi Pro è stata pubblicata per questa partita.",
    },
    fr: {
      open: "Fiche du match", member: "Membre", close: "Fermer", tabs: ["Équipes", "Buts", "Par mi-temps", "Corners"],
      scope: "Matchs dans cette compétition", scopes: ["Domicile / extérieur", "Tous les matchs"],
      home: "Domicile", away: "Extérieur", match: "match", matches: "matchs", metric: "Indicateur",
      updated: "Données au", season: "Saison", loading: "Chargement de la fiche…",
      missing: "La fiche de ce match est indisponible.", partial: "Couverture partielle. Le dénominateur indique les matchs sélectionnés aux données confirmées.",
      emptyHistory: "Aucun match confirmé dans cette compétition et cette saison.",
      emptyScope: "Aucun match confirmé sur le terrain sélectionné.", emptyHalves: "Aucun score à la mi-temps confirmé pour cette sélection.",
      cornerCoverage: "Matchs avec données / matchs sélectionnés. Les valeurs manquantes sont indiquées par —.",
      perGame: "/ match", latest: "Résultats · du plus récent au plus ancien",
      headers: ["Date", "Adversaire", "Score (équipe en premier)"], outcomes: ["Victoires", "Nuls", "Défaites", "Points / match"],
      goals: ["Buts marqués", "Buts encaissés", "Plus de 2,5", "Les deux équipes ont marqué", "Aucun but marqué", "Aucun but encaissé"],
      halves: ["Buts marqués en première mi-temps", "Buts encaissés en première mi-temps", "Buts marqués en seconde mi-temps", "Buts encaissés en seconde mi-temps", "En tête à la pause", "À égalité à la pause", "Menée à la pause"],
      corners: ["Corners obtenus", "Corners concédés", "Total dans le match"],
      login: "Renouvelez votre session de membre.", retry: "Réessayez dans quelques instants.",
      viewEditorial: "Voir l’analyse Pro", editorial: "Analyse Pro", editorialLoading: "Chargement de l’analyse…", editorialMissing: "Aucune analyse Pro n’a été publiée pour ce match.",
    },
    id: {
      open: "Ringkasan pertandingan", member: "Anggota", close: "Tutup", tabs: ["Tim", "Gol", "Per babak", "Sepak pojok"],
      scope: "Pertandingan dalam kompetisi ini", scopes: ["Kandang / tandang", "Semua pertandingan"],
      home: "Kandang", away: "Tandang", match: "pertandingan", matches: "pertandingan", metric: "Indikator",
      updated: "Data per", season: "Musim", loading: "Memuat ringkasan…",
      missing: "Ringkasan tidak tersedia untuk pertandingan ini.", partial: "Cakupan sebagian. Penyebut menunjukkan jumlah pertandingan terpilih dengan data terkonfirmasi.",
      emptyHistory: "Belum ada pertandingan terkonfirmasi pada kompetisi dan musim ini.",
      emptyScope: "Tidak ada pertandingan terkonfirmasi untuk lokasi terpilih.", emptyHalves: "Tidak ada skor paruh waktu terkonfirmasi untuk pilihan ini.",
      cornerCoverage: "Pertandingan dengan data / pertandingan terpilih. Data yang tidak tersedia ditandai dengan —.",
      perGame: "/ laga", latest: "Hasil · terbaru dulu",
      headers: ["Tanggal", "Lawan", "Skor (tim lebih dulu)"], outcomes: ["Menang", "Seri", "Kalah", "Poin / laga"],
      goals: ["Gol dicetak", "Gol kebobolan", "Di atas 2,5", "Kedua tim mencetak gol", "Tanpa gol", "Tanpa kebobolan"],
      halves: ["Gol dicetak pada babak pertama", "Gol kebobolan pada babak pertama", "Gol dicetak pada babak kedua", "Gol kebobolan pada babak kedua", "Unggul saat jeda", "Imbang saat jeda", "Tertinggal saat jeda"],
      corners: ["Sepak pojok didapat", "Sepak pojok lawan", "Total dalam laga"],
      login: "Perbarui sesi keanggotaan.", retry: "Coba lagi sebentar.",
      viewEditorial: "Lihat analisis Pro", editorial: "Analisis Pro", editorialLoading: "Memuat analisis…", editorialMissing: "Belum ada analisis Pro untuk pertandingan ini.",
    },
  };
  const keys = ["teams", "goals", "halves", "corners"];
  let verifiedPredictions = null;
  let guestPredictionDay = null;
  const publicGet = (path, signal) => fetch(root.PoseidonMembers.MEMBERS_API + path, {
    credentials: "omit", cache: "no-store", signal,
  });
  const sampleRequests = new Map();
  const sampleRenders = new WeakMap();
  const catalogDays = new Map();
  let current = null;
  let dialog, nativeDialog, readingPage;
  let readingEntry = 0;
  const matchListReadings = new Map();
  let publicPredictions;

  const words = (lang = document.documentElement.lang) => labels[lang] || labels.en;
  const integer = x => Number.isSafeInteger(x) && x >= 0;
  const text = (tag, value, cls) => {
    const el = document.createElement(tag);
    if (value !== undefined) el.textContent = value;
    if (cls) el.className = cls;
    return el;
  };
  const timed = value => {
    if (typeof value !== "string" || !value) return NaN;
    const utc = /(?:Z|[+-]\d\d:?\d\d)$/i.test(value) ? value : value + "Z";
    return Date.parse(utc.replace(" ", "T"));
  };
  const esc = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  const tier = () => root.PoseidonMembers?.tier();
  const guestDay = () => root.PoseidonMembers?.webFreeDay?.();
  const authorized = () => !!verifiedPredictions && (guestPredictionDay
    ? guestPredictionDay === guestDay() && !tier() : ["basic", "pro"].includes(tier()));
  const canPro = state => state.guest ? guestDay() === state.day : tier() === "pro";
  function request(state, resource, memberPath) {
    const members = root.PoseidonMembers;
    const signal = state.controller?.signal;
    return state.guest ? members.getWebFree(resource, signal) : members.getProtected(memberPath, signal);
  }

  function setPredictions(data, guestDay = null) {
    if (guestPredictionDay !== guestDay) catalogDays.clear();
    guestPredictionDay = guestDay;
    verifiedPredictions = Array.isArray(data?.matches) ? data : null;
    if (!verifiedPredictions) {
      catalogDays.clear();
      if (dossierIsOpen() && !current?.publicAccess) {
        if (dialog === readingPage?.surface) expireReading(current);
        else dialog.close();
      }
    }
    root.dispatchEvent(new Event("poseidon:member-predictions"));
  }

  const dossierIsOpen = () => !!dialog && (dialog.open || dialog === readingPage?.surface);
  const listPosition = () => ({x:root.scrollX,y:root.scrollY});

  function clearReadingEntry() {
    if (!root.history.state?.poseidonDossierReading) return;
    const {poseidonDossierReading, ...state} = root.history.state;
    root.history.replaceState(state,"");
  }

  function returnToMatch() {
    if (!readingPage || readingPage.closing) return;
    readingPage.closing = true;
    root.history.back();
  }

  // A history entry switches views inside the existing URL. It carries no report or session data.
  function openReading(source, position, returnFocus, matchListState) {
    if (!root.matchMedia("(max-width: 767px)").matches || readingPage) return null;
    const entry = matchListState?.readingEntry || `${Date.now()}-${++readingEntry}`;
    if (matchListState?.readingEntry) {
      if (root.history.state?.poseidonDossierReading !== entry) return null;
    } else {
      try { root.history.pushState({...root.history.state,poseidonDossierReading:entry},""); }
      catch (_) { return null; }
    }
    if (matchListState) matchListReadings.set(entry, {
      fixture:matchListState.fixture, kickoff:matchListState.kickoff, position
    });
    const restoration = root.history.scrollRestoration;
    root.history.scrollRestoration = "manual";
    const page = text("main",undefined,"dossier-reading-page");
    const toolbar = text("div",undefined,"dossier-reading-toolbar");
    const back = text("button");
    const arrow = text("span","←");
    const backLabel = text("span",matchListState ? tt("matchlist.back",label("backMatch")) : label("backMatch"));
    arrow.setAttribute("aria-hidden","true");
    back.type = "button";
    back.addEventListener("click",returnToMatch);
    back.append(arrow,backLabel);
    toolbar.append(back);
    const surface = text("article",undefined,source.className + " dossier-reading-surface");
    surface.lang = source.lang || document.documentElement.lang;
    page.setAttribute("aria-label",source.getAttribute("aria-label") || label("heading"));
    surface.append(...source.childNodes);
    const originalHeading = surface.querySelector(".edition-heading h3, [data-dossier-title]");
    const heading = text("h1");
    if (originalHeading) {
      for (const attr of originalHeading.attributes) heading.setAttribute(attr.name,attr.value);
      heading.append(...originalHeading.childNodes);
      originalHeading.replaceWith(heading);
    }
    page.append(toolbar,surface);
    document.body.append(page);
    readingPage = {entry,page,back,backLabel,surface,source,heading,originalHeading,position,returnFocus,restoration};
    document.body.classList.add("dossier-reading-active");
    back.focus({preventScroll:true});
    root.scrollTo(0,0);
    return surface;
  }

  function leaveReading() {
    const view = readingPage;
    if (!view) return;
    readingPage = null;
    if (nativeDialog.open) nativeDialog.close();
    if (view.originalHeading) {
      view.originalHeading.append(...view.heading.childNodes);
      view.heading.replaceWith(view.originalHeading);
    }
    view.source.append(...view.surface.childNodes);
    view.page.remove();
    document.body.classList.remove("dossier-reading-active");
    const trigger = view.returnFocus();
    trigger?.focus({preventScroll:true});
    const restore = () => root.scrollTo(view.position.x,view.position.y);
    restore();
    root.history.scrollRestoration = view.restoration;
    root.requestAnimationFrame(()=>{
      if (readingPage) return;
      if (trigger?.hasAttribute("data-dossier-list") &&
          [document.body,document.getElementById("dashboard")].includes(document.activeElement)) {
        trigger.focus({preventScroll:true});
      }
      restore();
    });
  }

  function expiredCopy(state) {
    return state.guest ? tt("webfree.ended","Accesul gratuit de azi s-a încheiat.") : state.copy.login;
  }

  function expireReading(state) {
    if (!state || current !== state || state.expired || dialog !== readingPage?.surface) return;
    state.expired = true;
    state.controller.abort();
    state.item = state.dossier = state.statistics = state.editorialLookup = null;
    const message = text("p",expiredCopy(state),"dossier-note");
    message.setAttribute("role","status");
    dialog.querySelector("[data-dossier-title]").textContent = label("heading");
    dialog.querySelector("[data-dossier-body]").replaceChildren(message);
    readingPage.back.focus({preventScroll:true});
    root.scrollTo(0,0);
  }

  function checkReadingAccess() {
    if (current?.guest && guestDay() !== current.day) expireWebFree();
    else if (current && dialog === readingPage?.surface) {
      const allowed = current.publicAccess ? publicFixtureIds(publicPredictions).has(current.fixture)
        : current.fromPro ? canPro(current) : authorized();
      if (!allowed) expireReading(current);
    }
  }

  function expireWebFree() {
    if (current?.guest && dossierIsOpen()) {
      if (dialog === readingPage?.surface) expireReading(current);
      else {
        const state = current;
        dialog.close();
        finishMember(state)?.focus({preventScroll:true});
      }
    }
    if (guestPredictionDay) setPredictions(null);
    else root.dispatchEvent(new Event("poseidon:member-predictions"));
  }

  async function loadCatalog(day) {
    if (!authorized() || (guestPredictionDay && day !== guestPredictionDay) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const now = Date.now(), cached = catalogDays.get(day);
    if (cached && cached.expiry > now) return;
    const entry = { expiry: now + 60_000, matches: cached?.matches || [] };
    catalogDays.set(day,entry);
    try {
      const response = await request({guest: Boolean(guestPredictionDay)}, "dosare", "/api/dosare/" + day);
      const data = response.ok ? await response.json() : null;
      if (catalogDays.get(day) !== entry || !authorized()) return;
      entry.matches = data?.date === day && Array.isArray(data.matches) ? data.matches : [];
      root.dispatchEvent(new Event("poseidon:dossier-catalog"));
    } catch (_) {
      entry.expiry = now + 10_000;
    }
  }

  function catalog(day) {
    if (!authorized() || (guestPredictionDay && day !== guestPredictionDay)) return [];
    const fromIndex = catalogDays.get(day)?.matches || [];
    const known = new Set(fromIndex.map(m=>m.fixture_id));
    const now = Date.now();
    const justStarted = verifiedPredictions.matches.filter(match=>{
      const time = timed(match.match_date);
      return time <= now && siteDay.format(new Date(time)) === day && !known.has(match.fixture_id);
    }).map(({ fixture_id, match_date, home_team, away_team, country, league }) => ({
      fixture_id, match_date, home_team, away_team, country, league, dossier_only:true,
    }));
    return [...fromIndex,...justStarted];
  }

  function publicFixtureIds(data) {
    const none = new Set();
    const generated = timed(data?.generated_at);
    if (!Number.isFinite(generated) || generated > Date.now() || !Array.isArray(data?.matches)) return none;
    const edition = siteDay.format(generated);

    const free = data.matches.filter(match => match?.free === true);
    if (free.length === 0 || free.length > 5 || data.freemium?.free !== free.length) return none;
    const ids = new Set(free.map(match => match.fixture_id));
    if (ids.size !== free.length || free.some(match => {
      const kickoff = timed(match.match_date);
      return !Number.isSafeInteger(match.fixture_id) || match.fixture_id <= 0 || match.locked ||
        !Number.isFinite(kickoff) || siteDay.format(kickoff) !== edition;
    })) return none;
    for (const id of ids) {
      if (data.matches.filter(match => match?.fixture_id === id).length !== 1) ids.delete(id);
    }
    return ids;
  }

  function setPublicPredictions(data) {
    publicPredictions = Array.isArray(data?.matches) ? data : null;
  }

  function button(match, offerPublic = false, options = {}) {
    const kickoff = timed(match.match_date);
    const fid = Number(match.fixture_id);
    if (!Number.isSafeInteger(fid) || fid < 1 || !Number.isFinite(kickoff)) return "";
    const member = authorized() && (!guestPredictionDay || siteDay.format(kickoff) === guestPredictionDay);
    const publicAccess = !member && offerPublic && match.free === true && !match.locked
      && publicFixtureIds(publicPredictions).has(fid) && siteDay.format(kickoff) === siteDay.format(timed(publicPredictions.generated_at));
    if (!member && !publicAccess) return "";
    const title = (match.home_team || "") + " – " + (match.away_team || "");
    const dedicated = options.list && root.matchMedia?.("(max-width: 767px)").matches;
    return `<button type="button" class="dossier-open${options.list ? ' match-team-label' : ''}" data-dossier-fixture="${fid}" data-dossier-kickoff="${new Date(kickoff).toISOString()}"${publicAccess ? ' data-dossier-public="true"' : ""}${options.list ? ' data-dossier-list="true"' : ''}${
      dedicated ? '' : ' aria-haspopup="dialog" aria-controls="member-dossier"'} aria-label="${esc(words().open + " · " + title)}">${options.list ? esc(title) : words().open}</button>`;
  }

  const sum = values => values.reduce((total, value) => total + value, 0);
  const count = (matches, predicate) => matches.filter(predicate).length;
  const rate = (matches, predicate) => ({ value: matches.length ? count(matches, predicate) + " / " + matches.length : "—" });
  function average(matches, get, number, total = matches.length) {
    const values = matches.map(get).filter(integer);
    const coverage = values.length === total && total > 0 ? "" : values.length + " / " + total;
    return { value: values.length ? number.format(sum(values) / values.length) : "—",
      note: coverage };
  }
  function goalTotal(matches, get, number, copy) {
    if (!matches.length) return { value: "—" };
    const total = sum(matches.map(get));
    return { value: total, note: number.format(total / matches.length) + " " + copy.perGame };
  }

  function rowValues(kind, group, number, c) {
    const m = group.matches;
    if (kind === "teams") {
      return [
        rate(m, x => x.scored > x.conceded), rate(m, x => x.scored === x.conceded), rate(m, x => x.scored < x.conceded),
        { value: m.length ? number.format((3 * count(m,x=>x.scored>x.conceded) + count(m,x=>x.scored===x.conceded)) / m.length) : "—" },
      ];
    }
    if (kind === "goals") {
      return [
        goalTotal(m,x=>x.scored,number,c), goalTotal(m,x=>x.conceded,number,c),
        rate(m,x=>x.scored+x.conceded>2), rate(m,x=>x.scored>0&&x.conceded>0),
        rate(m,x=>x.scored===0), rate(m,x=>x.conceded===0),
      ];
    }
    if (kind === "halves") {
      return [
        goalTotal(m,x=>x.halfScored,number,c), goalTotal(m,x=>x.halfConceded,number,c),
        goalTotal(m,x=>x.scored-x.halfScored,number,c), goalTotal(m,x=>x.conceded-x.halfConceded,number,c),
        rate(m,x=>x.halfScored>x.halfConceded), rate(m,x=>x.halfScored===x.halfConceded), rate(m,x=>x.halfScored<x.halfConceded),
      ];
    }
    const withCoverage = (get) => {
      const result = average(m, get, number);
      return { ...result, note: result.note || `${m.length} / ${m.length}` };
    };
    return [
      withCoverage(x=>x.cornersFor), withCoverage(x=>x.cornersAgainst),
      withCoverage(x=>integer(x.cornersFor)&&integer(x.cornersAgainst) ? x.cornersFor+x.cornersAgainst : null),
    ];
  }

  function headerRow(table, columns) {
    const row = table.createTHead().insertRow();
    for (const [title, note] of columns) {
      const th = text("th", title);
      th.scope = "col";
      if (note) th.append(text("small", note));
      row.append(th);
    }
  }

  function compare(groups, state) {
    const { kind, all, copy: c, number } = state;
    const table = text("table", undefined, "dossier-table");
    table.setAttribute("role", "table");
    const coverage = group => {
      const location = all ? "" : (group.home ? c.home : c.away) + " · ";
      const n = group.matches.length, total = group.total;
      const halves = kind === "halves";
      const noun = (halves ? total : n) === 1 ? c.match : c.matches;
      return location + (halves ? `${n} / ${total}` : n) + " " + noun;
    };
    headerRow(table, [[c.metric], ...groups.map(group => [group.name, coverage(group)])]);
    table.tHead.setAttribute("role", "rowgroup");
    table.tHead.rows[0].setAttribute("role", "row");
    for (const cell of table.tHead.rows[0].cells) cell.setAttribute("role", "columnheader");
    const values = groups.map(group => rowValues(kind,group,number,c));
    const body = table.createTBody();
    body.setAttribute("role", "rowgroup");
    const names = { teams:c.outcomes, goals:c.goals, halves:c.halves, corners:c.corners };
    names[kind].forEach((name, i) => {
      const row = body.insertRow(), th = text("th", name);
      row.setAttribute("role", "row");
      th.setAttribute("role", "rowheader");
      th.scope = "row";
      row.append(th);
      values.forEach((team, index) => {
        const { value, note } = team[i];
        const cell = row.insertCell();
        cell.setAttribute("role", "cell");
        const teamName = text("span", groups[index].name, "dossier-comparison-team");
        teamName.setAttribute("aria-hidden", "true");
        cell.append(teamName, String(value));
        if (note) cell.append(text("small",note));
      });
    });
    return table;
  }

  function results(group, state) {
    const c = state.copy, table = text("table", undefined, "dossier-results-table");
    table.createCaption().textContent = group.name;
    headerRow(table,c.headers.map(label=>[label]));
    const body = table.createTBody();
    for (const m of group.matches) {
      const row = body.insertRow();
      const date = text("time", state.date.format(new Date(m.date.slice(0,10) + "T12:00:00Z")));
      date.dateTime = m.date.slice(0,10);
      row.insertCell().append(date);
      const opponent = row.insertCell();
      opponent.textContent = m.opponent;
      if (state.all) opponent.append(text("small",m.home ? c.home : c.away));
      row.insertCell().textContent = m.scored + "–" + m.conceded;
    }
    return table;
  }

  function switchTab(state, kind, focus = false) {
    state.kind = kind;
    const { pane, tabs, data, copy } = state;
    const tab = [...tabs.children].find(el => el.dataset.dossierTab === kind);
    for (const item of tabs.children) {
      item.setAttribute("aria-selected", String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    }
    pane.setAttribute("aria-labelledby",tab.id);
    pane.replaceChildren();
    const groups = data.teams.map(team => {
      const available = team.matches.filter(m => state.all || m.home === team.home);
      const matches = kind === "halves" ? available.filter(m => integer(m.halfScored) && integer(m.halfConceded)) : available;
      return { ...team, matches, total: available.length };
    });
    if (kind !== "corners" && groups.every(team => !team.matches.length)) {
      const allEmpty = data.teams.every(team => !team.matches.length);
      pane.append(text("p", allEmpty ? copy.emptyHistory
        : groups.every(team => !team.total) ? copy.emptyScope : copy.emptyHalves, "dossier-note"));
      if (focus) tab.focus({ preventScroll: true });
      return;
    }
    pane.append(compare(groups,state));
    if (kind === "halves" && groups.some(team => team.matches.length !== team.total)) {
      pane.append(text("p",copy.partial,"dossier-note"));
    }
    if (kind === "corners") pane.append(text("p",copy.cornerCoverage,"dossier-note"));
    if (kind === "teams") {
      const grid = text("div",undefined,"dossier-results");
      grid.append(...groups.map(group=>results(group,state)));
      if (state.foldResults) {
        const details = text("details",undefined,"sample-dossier-results");
        details.append(text("summary",copy.latest),grid);
        pane.append(details);
      } else {
        pane.append(text("h3",copy.latest,"dossier-results-title"),grid);
      }
    }
    if (focus) tab.focus({ preventScroll: true });
  }

  function mountStatistics(body, data, lang, prefix, previous, foldResults = false) {
    const c = words(lang);
    const locale = lang === "en" ? "en-GB" : lang;
    const state = {
      all:previous?.all ?? false, data, copy:c, foldResults,
      number:new Intl.NumberFormat(locale,{ minimumFractionDigits:2, maximumFractionDigits:2 }),
      date:new Intl.DateTimeFormat(locale,{ day:"numeric",month:"short",timeZone:"Europe/Bucharest" }),
    };
    const tabs = text("div",undefined,"dossier-tabs");
    state.tabs = tabs;
    tabs.setAttribute("role","tablist");
    tabs.setAttribute("aria-label",c.open);
    const hasCorners = data.teams.some(team => team.matches.some(m => integer(m.cornersFor) || integer(m.cornersAgainst)));
    (hasCorners ? keys : keys.slice(0,3)).forEach((key,i) => {
      const tab = text("button",c.tabs[i]);
      tab.type = "button";
      tab.id = prefix + "-tab-" + key;
      tab.dataset.dossierTab = key;
      tab.setAttribute("role","tab");
      tab.setAttribute("aria-controls",prefix + "-panel");
      tab.addEventListener("click",()=>switchTab(state,key,true));
      tabs.append(tab);
    });
    tabs.addEventListener("keydown",ev=>{
      const items = [...tabs.children], i = items.indexOf(ev.target);
      if (i < 0) return;
      const next = { ArrowLeft:(i+items.length-1)%items.length, ArrowRight:(i+1)%items.length, Home:0, End:items.length-1 }[ev.key];
      if (next === undefined) return;
      ev.preventDefault();
      switchTab(state,items[next].dataset.dossierTab,true);
    });
    const fieldset = text("fieldset",undefined,"dossier-scope");
    fieldset.append(text("legend",c.scope));
    c.scopes.forEach((label,i)=>{
      const item = text("label");
      const input = text("input");
      input.type = "radio";
      input.name = prefix + "-scope";
      input.checked = state.all === (i === 1);
      input.addEventListener("change",()=>{
        state.all = i === 1;
        switchTab(state,state.kind);
      });
      item.append(input, document.createTextNode(label));
      fieldset.append(item);
    });
    const panel = text("section");
    panel.id = prefix + "-panel";
    state.pane = panel;
    panel.dataset.dossierPanel = "";
    panel.setAttribute("role","tabpanel");
    panel.tabIndex = 0;
    body.append(tabs,fieldset,panel);
    switchTab(state,previous?.kind || "teams");
    return state;
  }

  function dossierMatches(data, fixture, day, kickoff) {
    const start = timed(data?.match_date);
    return Number(data?.fixture_id) === fixture && Number.isFinite(start)
      && siteDay.format(new Date(start)) === day && (kickoff === undefined || start === kickoff)
      && timed(data?.as_of) < start
      && Array.isArray(data.teams) && data.teams.length === 2
      && data.teams[0]?.home === true && data.teams[1]?.home === false
      && data.teams.every(team => typeof team?.name === "string" && Array.isArray(team.matches));
  }

  function show(state, status) {
    const {copy:c, dossier:data, item} = state;
    const body = dialog.querySelector("[data-dossier-body]");
    state.status = status;
    const title = data?.teams.map(team=>team.name) || [item?.match?.home,item?.match?.away];
    dialog.querySelector("[data-dossier-title]").textContent = title.filter(Boolean).join(" – ") || state.matchLabel || state.predictionLabel || c.open;
    body.replaceChildren();
    const readingPro = state.readingPro ?? state.fromPro;
    if (readingPro && item?.match) {
      body.append(text("p",matchMetadata(item,state.lang),"dossier-note"));
    } else if (data) {
      body.append(text("p",dossierMetadata(data,state.lang,c),"dossier-note"));
    } else if (item?.match?.league) {
      body.append(text("p",item.match.league,"dossier-note"));
    }
    dialog.classList.toggle("dossier-basic-view",!readingPro);
    if (!readingPro) {
      body.prepend(text("h3",label("stats"),"dossier-basic-title"));
      const feed = authorized() ? verifiedPredictions : publicFixtureIds(publicPredictions).has(state.fixture) ? publicPredictions : null;
      const match = feed?.matches?.find(m => m.fixture_id === state.fixture && timed(m.match_date) === timed(data?.match_date));
      let probabilities = match && [match.prob_home,match.prob_draw,match.prob_away];
      if (!probabilities && state.publicSnapshot && state.archiveMatch) {
        const m = state.archiveMatch;
        if ([m.p_home,m.p_draw,m.p_away].every(n=>Number.isFinite(n) && n>=0 && n<=100)) probabilities = [m.p_home,m.p_draw,m.p_away].map(n=>n/100);
      }
      if (data && probabilities?.every(n=>Number.isFinite(n) && n>=0 && n<=1)) {
        const values = text("div",undefined,"dossier-1x2");
        values.setAttribute("aria-label",label("oneXtwo"));
        const percent = new Intl.NumberFormat(state.lang,{style:"percent",maximumFractionDigits:1});
        ["1","X","2"].forEach((key,i)=>{
          const line = text("span",key + " ");
          line.append(text("strong",percent.format(probabilities[i])));
          values.append(line);
        });
        body.append(text("h4",label("oneXtwo")),values);
      }
    }
    if (state.editorialMissing && canPro(state)) {
      body.append(text("p",c.editorialMissing,"dossier-note"));
    } else if (!state.publicAccess && !state.basicOnly && canPro(state) && (state.fixture || item)) {
      const anchor = document.createComment("Pro analysis");
      body.append(anchor);
      showEditorial(state, anchor);
    }
    if (readingPro && (state.fixture || item)) return;
    if (data) {
      const stats = text("div");
      body.append(stats);
      state.statistics = mountStatistics(stats,data,dialog.lang,"member-dossier",state.statistics);
    } else {
      const message = text("p",state.fromMatchList && status === "missing"
        ? tt("matchlist.archiveDossierUnavailable","Dosar indisponibil în arhivă")
        : state.fromMatchList && status === "retry"
          ? tt("matchlist.dossierLoadError","Dosarul nu a putut fi încărcat.")
          : c[status] || c.missing,"dossier-note");
      message.setAttribute("role","status");
      body.append(message);
      if (state.fromMatchList && status === "retry") {
        const retry = text("button",tt("matchlist.retryDossier","Încearcă din nou"),"edition-read-member");
        retry.type = "button";
        retry.setAttribute("data-dossier-retry","");
        retry.addEventListener("click",()=>{
          if (!stillOpen(state)) return;
          state.status = null;
          retry.disabled = true;
          message.textContent = state.copy.loading;
          void fetchDossier(state,message);
        });
        body.append(retry);
      }
    }
  }

  function matchMetadata(item, lang) {
    const match = item.match;
    const kickoff = timed(match.match_date ?? item.provenance?.original_kickoff_utc);
    const date = Number.isFinite(kickoff) ? new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang,
      {day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",
        timeZone:"Europe/Bucharest",timeZoneName:"short"}).format(kickoff) : "";
    const country = root.PoseidonCountry?.label?.(match.country,lang) || match.country;
    return [match.league,country,date].filter(Boolean).join(" · ");
  }

  function dossierMetadata(data,lang,c) {
    if (!data) return "";
    const cutoff = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang,
      { day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",
        timeZone:"Europe/Bucharest",timeZoneName:"short" });
    const asOf = timed(data.as_of);
    return [data.league, data.season && c.season + " " + data.season,
      Number.isFinite(asOf) && c.updated + " " + cutoff.format(asOf)].filter(Boolean).join(" · ");
  }

  const stillOpen = state => current === state && !state.expired && dossierIsOpen()
    && (state.guest ? guestDay() === state.day
      : state.publicAccess || (state.fromPro ? canPro(state) : authorized()));

  async function lookupEditorial(state) {
    try {
      const response = await request(state, "analize", "/api/analize/" + state.day);
      if (response.status === 401 || response.status === 403) return { status: "login" };
      if (response.status === 404) return {};
      if (!response.ok) return { status: "retry" };
      const payload = await response.json();
      if (!Array.isArray(payload?.items) || (payload.date && payload.date !== state.day)) return { status: "retry" };
      return { item: proAnalysisForFixture(payload,state.day,state.fixture,!state.guest && tier()==="pro") };
    } catch (_) {
      return { status: "retry" };
    }
  }

  const fallback = {
    basicSummary:"Dosarul Basic compară meciurile gazdelor acasă cu deplasările oaspeților și arată câte meciuri intră în fiecare eșantion.",
    badge:"Exemplu public · Pro", pick:"Pronostic editorial", probability:"Probabilitatea modelului",
    league:"Frecvență în ligă", history:"Istoric selecții Pro", outcomes:"{hits} confirmate, {misses} ratate",
    verdict:"Verdict", arguments:"Argumente", limitations:"Ce poate contrazice analiza",
    samples:"Eșantionul editorial cuprinde {home} meciuri acasă și {away} în deplasare.", verification:"Verificarea rezultatului", original:"Textul integral publicat înainte de meci",
    read:"Citește analiza completă", heading:"Dosar Pro", basic:"Vezi dosarul Basic", stats:"Dosarul statistic Basic",
    oneXtwo:"Probabilități 1 / X / 2", back:"Înapoi la analiza Pro", backMatch:"Înapoi la meci",
    matchEstimate:"Estimarea modelului pentru acest meci.",
    resultLoading:"Se caută rezultatul publicat…", resultPending:"Rezultat în așteptarea verificării",
    resultConfirmed:"Rezultat confirmat", selectionConfirmed:"Selecție confirmată", selectionMissed:"Selecție ratată",
    resultUnavailable:"Date despre rezultat indisponibile", resultError:"Rezultatul nu a putut fi încărcat",
  };
  const label = key => tt("redesign.edition." + key,fallback[key]);
  const metric = (name,value,detail,explanation = "") => `<div class="edition-metric"><span>${esc(name)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small>${explanation ? `<small>${esc(explanation)}</small>` : ""}</div>`;
  function originalReading(html,lang) {
    const original = text("details",undefined,"edition-original");
    original.append(text("summary",label("original")));
    const reading = text("div");
    reading.lang = lang;
    reading.innerHTML = html;
    original.append(reading);
    return original;
  }

  const saturdayCopy = {
    "ro": {
      "title": "Fișă tactică Pro",
      "verdict": "Pronostic editorial",
      "unavailable": "Selecție indisponibilă",
      "model": "Estimarea modelului",
      "no_model": "Modelul nu are o estimare arhivată pentru această selecție.",
      "no_context": "Contextul tactic nu a putut fi confirmat din surse premeci.",
      "late": "Fișa tactică nu a fost gata înainte de start.",
      "schedule": "Ora sau starea meciului nu a putut fi confirmată la timp.",
      "unverified": "Contextul tactic rămâne neconfirmat.",
      "not_ready": "Nu este disponibilă o fișă tactică verificată pentru acest meci.",
      "original": "Explicația originală",
      "result": "Verificarea rezultatului",
      "open_result": "Deschide verificarea din dosar",
      "reference": "Frecvență în competiție, fără cele două echipe",
      "no_reference": "Reper indisponibil",
      "matches": "meciuri",
      "team_games": "observații echipă–meci",
      "context": "Ce aduce Pro",
      "watch": "Ce urmărim",
      "risk": "Riscul principal",
      "details": "Detalii și surse",
      "activation": "Publicarea fișei tactice",
      "first": "Publicarea pronosticului original",
      "romanian": "Context tactic în română"
    },
    "en": {
      "title": "Pro tactical report",
      "verdict": "Editorial pick",
      "unavailable": "Selection unavailable",
      "model": "Model estimate",
      "no_model": "No model estimate was archived for this selection.",
      "no_context": "The tactical context could not be verified using pre-match sources.",
      "late": "The tactical report was not ready before kick-off.",
      "schedule": "The kick-off time or match status could not be confirmed in time.",
      "unverified": "The tactical context remains unconfirmed.",
      "not_ready": "A verified tactical supplement is unavailable for this match.",
      "original": "Original analysis",
      "result": "Result review",
      "open_result": "Open the result review",
      "reference": "Competition frequency, excluding both teams",
      "no_reference": "Competition reference unavailable",
      "matches": "matches",
      "team_games": "team-match observations",
      "context": "Tactical context",
      "watch": "What to watch",
      "risk": "Main risk",
      "details": "Details and sources",
      "activation": "Tactical report published",
      "first": "Original prediction published",
      "romanian": "Tactical context in Romanian"
    },
    "es": {
      "title": "Ficha táctica Pro",
      "verdict": "Pronóstico editorial",
      "unavailable": "Selección no disponible",
      "model": "Estimación del modelo",
      "no_model": "No se archivó una estimación del modelo para esta selección.",
      "no_context": "No se pudo verificar el contexto táctico con fuentes previas al partido.",
      "late": "La ficha táctica no estaba lista antes del inicio.",
      "schedule": "No se pudo confirmar a tiempo la hora o el estado del partido.",
      "unverified": "El contexto táctico sigue sin confirmar.",
      "not_ready": "No hay una ficha táctica verificada para este partido.",
      "original": "Análisis original",
      "result": "Verificación del resultado",
      "open_result": "Abrir la revisión del resultado",
      "reference": "Frecuencia en la competición, sin los dos equipos",
      "no_reference": "Referencia de la competición no disponible",
      "matches": "partidos",
      "team_games": "observaciones equipo-partido",
      "context": "Contexto táctico",
      "watch": "Qué observar",
      "risk": "Riesgo principal",
      "details": "Detalles y fuentes",
      "activation": "Publicación de la ficha táctica",
      "first": "Publicación del pronóstico original",
      "romanian": "Contexto táctico en rumano"
    },
    "it": {
      "title": "Scheda tattica Pro",
      "verdict": "Pronostico editoriale",
      "unavailable": "Selezione non disponibile",
      "model": "Stima del modello",
      "no_model": "Nessuna stima del modello archiviata per questa selezione.",
      "no_context": "Il contesto tattico non è stato verificato con fonti precedenti alla partita.",
      "late": "La scheda tattica non era pronta prima del calcio d’inizio.",
      "schedule": "L’orario o lo stato della partita non sono stati confermati in tempo.",
      "unverified": "Il contesto tattico resta da confermare.",
      "not_ready": "Non è disponibile una scheda tattica verificata per questa partita.",
      "original": "Analisi originale",
      "result": "Verifica del risultato",
      "open_result": "Apri la verifica del risultato",
      "reference": "Frequenza nella competizione, escluse le due squadre",
      "no_reference": "Riferimento della competizione non disponibile",
      "matches": "partite",
      "team_games": "osservazioni squadra-partita",
      "context": "Contesto tattico",
      "watch": "Cosa osservare",
      "risk": "Rischio principale",
      "details": "Dettagli e fonti",
      "activation": "Pubblicazione della scheda tattica",
      "first": "Pubblicazione del pronostico originale",
      "romanian": "Contesto tattico in romeno"
    },
    "fr": {
      "title": "Fiche tactique Pro",
      "verdict": "Pronostic éditorial",
      "unavailable": "Sélection indisponible",
      "model": "Estimation du modèle",
      "no_model": "Aucune estimation du modèle archivée pour cette sélection.",
      "no_context": "Le contexte tactique n’a pas pu être vérifié avant le match.",
      "late": "La fiche tactique n’était pas prête avant le coup d’envoi.",
      "schedule": "L’horaire ou le statut du match n’a pas pu être confirmé à temps.",
      "unverified": "Le contexte tactique reste à confirmer.",
      "not_ready": "Aucune fiche tactique vérifiée n’est disponible pour ce match.",
      "original": "Analyse originale",
      "result": "Vérification du résultat",
      "open_result": "Ouvrir la vérification du résultat",
      "reference": "Fréquence dans la compétition, hors matchs des deux équipes",
      "no_reference": "Référence de compétition indisponible",
      "matches": "matchs",
      "team_games": "observations équipe-match",
      "context": "Contexte tactique",
      "watch": "À surveiller",
      "risk": "Risque principal",
      "details": "Détails et sources",
      "activation": "Publication de la fiche tactique",
      "first": "Publication du pronostic initial",
      "romanian": "Contexte tactique en roumain"
    },
    "id": {
      "title": "Laporan taktik Pro",
      "verdict": "Prediksi editorial",
      "unavailable": "Pilihan tidak tersedia",
      "model": "Estimasi model",
      "no_model": "Tidak ada estimasi model yang diarsipkan untuk pilihan ini.",
      "no_context": "Konteks taktik belum terverifikasi dari sumber sebelum laga.",
      "late": "Laporan taktik belum siap sebelum pertandingan dimulai.",
      "schedule": "Waktu mulai atau status laga belum terkonfirmasi tepat waktu.",
      "unverified": "Konteks taktik masih belum terkonfirmasi.",
      "not_ready": "Laporan taktik terverifikasi belum tersedia untuk laga ini.",
      "original": "Analisis asli",
      "result": "Verifikasi hasil",
      "open_result": "Buka verifikasi hasil",
      "reference": "Frekuensi kompetisi, tanpa kedua tim",
      "no_reference": "Acuan kompetisi tidak tersedia",
      "matches": "pertandingan",
      "team_games": "observasi tim per pertandingan",
      "context": "Konteks taktik",
      "watch": "Yang perlu diamati",
      "risk": "Risiko utama",
      "details": "Rincian dan sumber",
      "activation": "Publikasi laporan taktik",
      "first": "Publikasi prediksi asli",
      "romanian": "Konteks taktik dalam bahasa Rumania"
    }
  };

  function presentTactical(target,item,day,lang,isCurrent) {
    if (day === "2026-12-05") return saturdayTactical(target,item,lang,isCurrent);
    return tacticalRevision(target,item,day,lang,isCurrent);
  }

  // Construct the basic report from the original authenticated edition, even if its supplement is absent.
  async function saturdayTactical(target,item,lang,isCurrent) {
    const allowed = () => tier() === "pro" && target.isConnected && isCurrent();
    if (!allowed()) return;
    const fid = item?.match?.fixture_id;
    if (!Number.isSafeInteger(fid)) return;
    const w=saturdayCopy[lang] || saturdayCopy.en;
    const picks = item.provenance?.inputs?.picks?.filter(p => p.rol === "Principal");
    const pick = picks?.length === 1 ? picks[0] : null;
    const hasModel = Number.isFinite(pick?.p) && pick.p >= 0 && pick.p <= 100;
    const percent = new Intl.NumberFormat(lang,{maximumFractionDigits:2,style:"percent"});
    const time = new Intl.DateTimeFormat(lang,{timeZone:"Europe/Bucharest",timeZoneName:"short",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
    const lead=text("section",undefined,"edition-paragraph"), notes=text("div"), supplement=text("div");
    lead.dataset.fixtureId=String(fid);
    lead.dataset.tacticalState="limited";
    const translated = root.PoseidonProReport?.structuredSelection(picks,lang,true,item.match)?.market;
    const verdict=text("strong",translated || pick?.piata || w.unavailable);
    if (!translated && pick?.piata) verdict.lang="ro";
    lead.append(text("h4",w.title),text("p",w.verdict),verdict,
      text("p",hasModel ? w.model+" · "+percent.format(pick.p/100) : w.no_model));
    const originalTime=Date.parse(item.site_published_at_utc);
    if (Number.isFinite(originalTime)) lead.append(text("small",w.first+" · "+time.format(originalTime)));
    const primaryLeague=pick?.context?.competitie;
    const validCounts=league=>Number.isSafeInteger(league?.n) && league.n>0 &&
      Number.isSafeInteger(league.k) && league.k>=0 && league.k<=league.n;
    const leagueLine=league=>{
      const unit=league.unit==="observații echipă–meci"?w.team_games:w.matches;
      return w.reference+" · "+percent.format(league.k/league.n)+" ("+league.k+"/"+league.n+" "+unit+")";
    };
    const sourceUnit=pick?.key?.startsWith("team_goals_") && pick.context?.split_teren!==true ? "observații echipă–meci" : "meciuri";
    const inputs=item.provenance?.inputs;
    const comparison=inputs?.cifre?.competitie?.[pick?.key];
    const agrees=inputs?.selection_mode==="contextual" && validCounts(primaryLeague) && validCounts(comparison) &&
      primaryLeague.n===comparison.n && primaryLeague.k===comparison.k;
    const originalLeague=agrees ? {...primaryLeague,unit:sourceUnit} : null;
    const reference=text("p",originalLeague ? leagueLine(originalLeague) : w.no_reference);
    lead.append(reference);
    notes.append(text("p",w.not_ready));
    const original=text("details",undefined,"edition-original");
    original.append(text("summary",w.original));
    const result=target.querySelector("details.dossier-review")?.closest("section");
    if (result && result !== target) result.remove();
    original.append(...target.childNodes);
    if (!root.proAnalysisText(item,lang)?.text) original.append(text("p",w.unavailable));
    target.append(lead,notes,supplement,original);
    if (result && result !== target) target.append(result);
    else {
      const review=text("section",undefined,"edition-paragraph"), open=text("button",w.open_result,"edition-read-member");
      open.type="button";
      open.addEventListener("click",()=>{if (allowed()) openPro(open,item,"2026-12-05");});
      review.append(text("h4",w.result),open);target.append(review);
    }
    // The full report renderer holds the same archived market translations as the Pro area.
    if (!translated && pick?.piata && lang !== "ro") {
      loadProReport().then(api=>{
        if (!allowed() || !verdict.isConnected) return;
        const market=api.structuredSelection(picks,lang,true,item.match)?.market;
        if (market) {verdict.lang=lang;verdict.textContent=market;}
      }).catch(()=>{});
    }
    try {
      const response=await root.PoseidonMembers.getProtected("/api/analize/2026-12-05?fisa=b",AbortSignal.timeout(9000));
      if (!response.ok || !allowed()) return;
      const payload=await response.json(), r=payload?.revisions?.[fid];
      if (!allowed() || !lead.isConnected || payload?.day !== "2026-12-05" || payload.preview || !pick ||
          !r || r.schema!==1 || !item.provenance.prediction_id || r.prediction_id !== item.provenance.prediction_id || r.market !== pick.key) return;
      if (r.status === "limited") {
        const reasons=new Set(Array.isArray(r.reason_codes) ? r.reason_codes : []);
        const valid=["no_context","late","schedule","unverified","not_ready"].filter(code=>reasons.has(code));
        if (valid.length) notes.replaceChildren(...valid.map(code=>text("p",w[code])));
        else if (reasons.has("no_model") && !hasModel) notes.replaceChildren(text("p",w.unverified));
        return;
      }
      const published=Date.parse(payload.published_at), kickoff=Date.parse(item.match.match_date);
      const reviewed=Date.parse(r.reviewed_at), prepared=Date.parse(r.prepared_at);
      if (r.status && r.status !== "complete" || !hasModel || r.model_probability_pct !== pick.p || r.verdict !== pick.piata ||
          Date.parse(r.kickoff)!==kickoff || (item.site_published_at_utc != null && !(originalTime<=published)) ||
          !(reviewed<=prepared && prepared<=published && published<kickoff && published<=Date.now()) ||
          ![r.context,r.watch,r.risk].every(value=>typeof value==="string" && value.trim()) ||
          !Array.isArray(r.sources) || !r.sources.length || !r.sources.every(s=>s?.title && s.date && /^https:\/\//.test(s.url))) return;
      const league=r.league;
      const qualified=league?.criteria==="competition_excluding_both_teams" && validCounts(league) &&
        ["meciuri","observații echipă–meci"].includes(league.unit);
      if (league && (!qualified || (originalLeague && (league.k!==originalLeague.k || league.n!==originalLeague.n || league.unit!==sourceUnit)))) return;
      reference.textContent=qualified ? leagueLine(league) : w.no_reference;
      notes.replaceChildren();
      const context=text("section",undefined,"edition-paragraph");
      context.lang="ro";
      const ro=saturdayCopy.ro;
      context.append(text("h4",ro.context),text("p",r.context),text("h4",ro.watch),text("p",r.watch),text("h4",ro.risk),text("p",r.risk));
      if (lang==="ro") supplement.append(context);
      else {
        const article=text("details",undefined,"edition-original");
        article.append(text("summary",w.romanian),context);supplement.append(article);
      }
      const details=text("details",undefined,"edition-original");
      details.append(text("summary",w.details),text("p",w.activation+" · "+time.format(published)));
      if (qualified) {
        const period=[league.from,league.to].filter(Boolean).join(" – ") || [league.season,league.cutoff].filter(Boolean).join(" · ");
        if (period) details.append(text("p",period));
      }
      for (const source of r.sources) {
        const link=text("a",source.title),row=text("p");link.href=source.url;
        row.append(link,document.createTextNode(" · "+source.date));details.append(row);
      }
      supplement.append(details);
      lead.dataset.tacticalState="complete";
    } catch {
      // The authenticated original and its result remain available during an outage.
    }
  }

  // Optional web-only supplement to the archived 4 December edition.
  async function tacticalRevision(target,item,day,lang,isCurrent) {
    const allowed = () => day === "2026-12-04" && tier() === "pro" && target.isConnected && isCurrent();
    if (!allowed()) return;
    const originals = [...target.childNodes];
    const fid = item?.match?.fixture_id;
    const picks = item?.provenance?.inputs?.picks?.filter(pick => pick.rol === "Principal");
    if (!Number.isSafeInteger(fid) || picks?.length !== 1) return;
    try {
      const preview = new URLSearchParams(location.search).get("previzualizare") === "fisa-b-0412";
      const route = "/api/analize/2026-12-04?fisa=b" + (preview ? "&preview=1" : "");
      const response = await root.PoseidonMembers.getProtected(route,AbortSignal.timeout(9000));
      if (!response.ok || !allowed()) return;
      const payload = await response.json();
      const r = payload.revisions?.[fid];
      const p = picks[0], league = r?.league;
      const originalTime = Date.parse(item.site_published_at_utc), checked = Date.parse(r?.reviewed_at);
      const published = Date.parse(payload.published_at), kickoff = Date.parse(item.match.match_date);
      if (!allowed() || (payload.preview === true && !preview) || payload.day !== day || r?.schema !== 1 || r.lang !== "ro" ||
          !(originalTime <= checked && checked <= published && published < kickoff) ||
          r.prediction_id !== item.provenance.prediction_id || r.market !== p.key || r.verdict !== p.piata ||
          !Number.isFinite(p.p) || r.model_probability_pct !== p.p || p.p < 0 || p.p > 100 ||
          league?.criteria !== "competition_excluding_both_teams" || !Number.isSafeInteger(league.n) || league.n <= 0 ||
          !Number.isSafeInteger(league.k) || league.k < 0 || league.k > league.n ||
          ![league.from, league.to, league.unit, r.context, r.watch, r.risk].every(s => typeof s === "string" && s.trim()) ||
          !Array.isArray(r.sources) || !r.sources.length || !r.sources.every(s => s?.title && s.date && /^https:\/\//.test(s.url))) return;
      const section = text("section",undefined,"edition-paragraph");
      section.lang = "ro";
      const percent = new Intl.NumberFormat("ro-RO",{maximumFractionDigits:1,style:"percent"});
      const time = new Intl.DateTimeFormat("ro-RO",{timeZone:"Europe/Bucharest",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
      if (payload.preview === true) section.append(text("p","Previzualizare privată"));
      section.append(text("h4","Fișă tactică Pro"),text("strong",r.verdict),
        text("p","Model Poseidon · "+percent.format(p.p/100)),
        text("p","Restul competiției, fără meciurile celor două echipe · "+percent.format(league.k/league.n)+
          " ("+league.k+"/"+league.n+"). Comparația nu dovedește un avantaj predictiv."),
        text("h4","Ce aduce Pro"),text("p",r.context),text("h4","Ce urmărim"),text("p",r.watch),
        text("h4","Riscul principal"),text("p",r.risk));
      const details=text("details",undefined,"edition-original");
      details.append(text("summary","Detalii și surse"),text("p","Perioada reperului: "+league.from+" – "+league.to+" · "+league.unit+"."),
        text("p","Verdict publicat la "+time.format(originalTime)+". "+(payload.preview === true ? "Activare programată" : "Activarea ediției tactice")+" la "+time.format(published)+" (ora Bucureștiului)."));
      for (const s of r.sources) {
        const row=text("p"), link=text("a",s.title);
        link.href=s.url;
        row.append(link,document.createTextNode(" · "+s.date));
        details.append(row);
      }
      section.append(details);
      if (lang !== "ro") {
        const labels={en:"Tactical report in Romanian",fr:"Fiche tactique en roumain",it:"Scheda tattica in romeno",es:"Ficha táctica en rumano",id:"Laporan taktik dalam bahasa Rumania"};
        const option=text("details",undefined,"edition-original");
        option.append(text("summary",labels[lang] || labels.en),section);
        target.prepend(option);
        return;
      }
      const result=target.querySelector("details.dossier-review")?.closest("section");
      const archive=text("details",undefined,"edition-original");
      archive.append(text("summary","Analiza originală și datele arhivate"));
      if (result && result !== target) result.remove();
      for (const node of originals) if (node.parentNode===target && node!==result) archive.append(node);
      target.prepend(section);
      if (result && result!==target) section.after(result);
      else {
        const note=text("section",undefined,"edition-paragraph");
        const open=text("button","Deschide verificarea din dosar","edition-read-member");
        open.type="button";
        open.addEventListener("click",()=>{ if (allowed()) openPro(open,item,day); });
        note.append(text("h4","Verificarea rezultatului"),open);
        section.after(note);
      }
      target.append(archive);
    } catch {
      // The published original is already visible if the optional supplement fails.
    }
  }

  async function showEditorial(state, anchor) {
    const c = state.copy;
    let target;
    try {
      const { item, status } = state.item ? { item: state.item } : await (state.editorialLookup ??= lookupEditorial(state));
      if (!anchor.isConnected || !stillOpen(state) || !canPro(state)) return;
      if (status) {
        const message = text("p",c[status],"dossier-note dossier-editorial-status");
        message.setAttribute("role","status");
        anchor.replaceWith(message);
        return;
      }
      if (!item?.analysis?.trim() && (state.guest || state.publicAccess || tier()!=="pro" || !isSaturdaySelection(item,state.day))) {
        if (state.readingPro ?? state.fromPro) {
          const message = text("p",c.editorialMissing,"dossier-note");
          message.setAttribute("role","status");
          anchor.replaceWith(message);
        }
        return;
      }
      state.item = item;
      if (!(state.readingPro ?? state.fromPro)) {
        const read = text("button",state.fromPro ? label("back") : c.viewEditorial,"edition-read-member");
        read.type = "button";
        read.addEventListener("click",()=>{
          if (!stillOpen(state) || !canPro(state)) return;
          state.readingPro = true;
          state.focusReturn = "basic";
          if (dialog === nativeDialog) openMemberReading(state);
          show(state,state.status);
          (dialog === readingPage?.surface ? readingPage.back : dialog.querySelector("[data-dossier-close]")).focus();
        });
        anchor.replaceWith(read);
        if (state.focusReturn === "pro") { state.focusReturn = null; read.focus(); }
        return;
      }
      const editorial = text("details",undefined,"dossier-analysis");
      editorial.open = true;
      const summary = text("summary",c.editorial,"dossier-open");
      summary.dataset.dossierEditorial = "";
      target = text("section",c.editorialLoading,"dossier-editorial");
      target.id = "dossier-editorial";
      target.setAttribute("aria-live","polite");
      editorial.append(summary,target);
      anchor.replaceWith(editorial);
      const report = await loadProReport();
      if (!target.isConnected || !stillOpen(state) || !canPro(state)) return;
      const analysis = proAnalysisText(item,state.lang);
      const html = _md(analysis.text);
      target.classList.add("edition-member");
      target.innerHTML = report.dossierReport(html,item,state.dossier,state.day,state.lang,analysis.lang,false,{compact:false,label,metric});
      target.append(originalReading(html,analysis.lang));
      if (!state.guest && !state.publicSample && !state.publicAccess) {
        void presentTactical(target,item,state.day,state.lang,()=>stillOpen(state) && canPro(state));
      }
      if (state.dossier) {
        const basic = text("button",label("basic"),"edition-basic");
        basic.type = "button";
        basic.addEventListener("click",()=>{
          if (!stillOpen(state) || !canPro(state)) return;
          state.readingPro = false;
          state.focusReturn = "pro";
          show(state,state.status);
          if (dialog === readingPage?.surface) root.scrollTo(0,0);
          else dialog.scrollTop = 0;
        });
        target.append(text("p",label("basicSummary"),"edition-basic-summary"),basic);
        if (state.focusReturn === "basic") { state.focusReturn = null; basic.focus(); }
      } else {
        target.append(text("p",c.missing,"dossier-note"));
      }
      for (const selector of state.openDetails || []) target.querySelector(selector)?.setAttribute("open", "");
      watchResult(target,state,report);
      if (analysis.text && analysis.lang !== state.lang) {
        const english = analysis.lang === "en";
        const language = tt(english ? "dashboard.language.english" : "dashboard.language.romanian", english ? "English" : "română");
        const notice = tt("dashboard.analysis.fallback","Textul analizei este disponibil în {language}.").replace("{language}",language);
        target.prepend(text("p",notice,"dossier-note"));
      }
    } catch (_) {
      if (target?.isConnected && stillOpen(state) && canPro(state)) target.textContent = c.retry;
    }
  }

  async function archivedMatch(response,state,preferredLanguage) {
    const archive = new DOMParser().parseFromString(await response.text(),"text/html");
    const day = archive.querySelector("[data-archive-day]");
    if (!day || day.dataset.archiveDay !== state.day) return archive;
    const fixture = "m" + Number(state.fixture);
    const option = day.querySelector('option[value="' + fixture + '"]');
    if (!option || !/^\d+$/.test(option.dataset.page)) return archive;
    const language = ["ro","en","es","it","fr","id"].includes(preferredLanguage) ? preferredLanguage : "en";
    if (language === "ro" && option.dataset.page === "1") return archive;
    const path = "analize/pagini/" + state.day + "/" + language + "-" + option.dataset.page
      + ".json?v=" + encodeURIComponent(day.dataset.revision);
    const chunk = await fetch(path,{credentials:"omit",signal:state.controller.signal});
    if (!chunk.ok) throw Error("Archive page unavailable");
    day.querySelector("[data-archive-cards]").innerHTML = await chunk.json();
    return archive;
  }

  function watchResult(target,state,report) {
    const review = target.querySelector(".dossier-review[data-review-lookup]");
    if (!review || !state.fixture) return;
    const panel = review.querySelector("[data-dossier-review-content]");
    const path = `analize/${state.day}.html`;
    const id = "m" + state.fixture;
    async function load() {
      if (!review.open && (!state.publicSample || Date.now() < state.kickoff)) return;
      if (review.dataset.requested) return;
      review.dataset.requested = "true";
      panel.setAttribute("aria-busy","true");
      const lang = state.lang;
      const labels = report.archiveReviewLabels(lang);
      try {
        const response = await fetch(path,{credentials:"omit",signal:state.controller.signal});
        if (!response.ok) return;
        const archive = await archivedMatch(response,state,lang);
        if ((state.publicSample ? state.controller.signal.aborted : !stillOpen(state)) || !target.isConnected || state.lang !== lang) return;
        if (archive.querySelector(".intro h1 [data-date]")?.dataset.date !== state.day) return;
        const candidates = [...archive.querySelectorAll(`.pro-archive-match[id="${id}"] article.pro-card-full, article[id="${id}"]`)]
          .filter(card => card.querySelector(".pro-verificare"));
        const selected = [lang,"en","ro"].map(code => candidates.find(card => (card.closest("[data-lang]")?.dataset.lang || "ro") === code)).find(Boolean);
        const score = selected?.querySelector("[data-i18n='arhiva.rezfinal']")?.textContent.match(/\b\d+\s*[-–]\s*\d+\b/)?.[0];
        if (!score) return;
        const line = text("p",labels.final + " " + score.replace(/\s*[-–]\s*/,"–"));
        const link = text("a",labels.open);
        link.href = path + "?lang=" + encodeURIComponent(lang) + "#" + id;
        panel.replaceChildren(line,link);
        const inputs = state.item?.provenance?.inputs;
        if (inputs?.selection_mode === "contextual") {
          const picks = report.contextualSelections(inputs.picks,lang,state.item.match);
          appendContextualResults(panel,contextualSettlements(selected,picks));
        }
        if (state.publicSample || target.classList.contains("edition-member")) {
          review.querySelector("summary").textContent = line.textContent;
        }
      } catch (_) { /* Keep the localized availability message on a missing archive. */ }
      finally { panel.removeAttribute("aria-busy"); }
    }
    review.addEventListener("toggle",load);
    load();
  }

  function archiveSampleResult(archive,state) {
    if (archive.querySelector(".intro h1 [data-date]")?.dataset.date !== state.day) return null;
    const id = "m" + state.fixture;
    const candidates = [...archive.querySelectorAll(`.pro-archive-match[id="${id}"] article.pro-card-full, article[id="${id}"]`)];
    const archiveLanguage = card => card.closest("[data-lang]")?.dataset.lang || "ro";
    const card = [state.sourceLang,"en","ro"].map(lang=>candidates.find(item=>archiveLanguage(item)===lang)).find(Boolean);
    const score = card?.querySelector("[data-i18n='arhiva.rezfinal']")?.textContent.match(/\b\d+\s*[-–]\s*\d+\b/)?.[0];
    if (!score) return null;

    // Only the archive's principal row can settle the editorial selection.
    const rows = [...card.querySelectorAll(".pro-verificare .audit-table tbody tr")]
      .filter(row=>row.cells[0]?.querySelector('[data-archive-role="principal"]'));
    const row = rows.length===1 && rows[0];
    const normalize = value => value?.trim().replace(/\s+/g," ").replace(/(\d),(\d)/g,"$1.$2");
    const selection = state.selection;
    const sameMarket = state.contextual
      ? row?.dataset?.proMarketKey === selection?.key
      : normalize(row?.cells?.[1]?.textContent) === normalize(selection?.market);
    let outcome;
    if (row && selection && archiveLanguage(card)===state.sourceLang
      && sameMarket
      && reviewProbability(row.cells[2]?.textContent)===reviewProbability(selection.probability)) {
      const markers = row.cells[3]?.querySelectorAll("[data-i18n^='arhiva.semn.']");
      const marker = markers?.length===1 && markers[0].dataset.i18n;
      if (marker==="arhiva.semn.da") outcome = "selectionConfirmed";
      if (marker==="arhiva.semn.nu") outcome = "selectionMissed";
    }
    const alternatives = state.contextual ? contextualSettlements(card,state.contextualPicks).slice(1) : [];
    return {score:score.replace(/\s*[-–]\s*/,"–"),outcome,alternatives};
  }

  function reviewProbability(value) {
    return value?.trim().replace(/\s+/g,"").replace(",",".")
      .replace(/(\.\d*?[1-9])0+%$/, "$1%").replace(/\.0+%$/, "%");
  }

  function contextualSettlements(card,picks) {
    const rows = [...card.querySelectorAll(".pro-verificare .audit-table tbody tr[data-pro-market-key]")];
    return picks.map((pick,index)=>{
      const role = index===0 ? "principal" : "alternative";
      const candidates = rows.filter(row=>row.dataset.proMarketKey===pick.key &&
        row.cells[0]?.querySelector(`[data-archive-role="${role}"]`) &&
        reviewProbability(row.cells[2]?.textContent)===reviewProbability(pick.probability));
      const markers = candidates.length===1 ? candidates[0].cells[3]?.querySelectorAll("[data-i18n^='arhiva.semn.']") : null;
      const marker = markers?.length===1 && markers[0].dataset.i18n;
      const outcome = marker==="arhiva.semn.da" ? "selectionConfirmed"
        : marker==="arhiva.semn.nu" ? "selectionMissed" : "resultUnavailable";
      return {market:pick.market,outcome};
    });
  }

  function appendContextualResults(panel,results) {
    if (!results.length) return;
    const list = text("ul",undefined,"edition-market-results");
    for (const result of results) list.append(text("li",result.market+" · "+label(result.outcome)));
    panel.append(list);
  }

  async function watchSampleResult(surfaces,state,history,report) {
    if (Date.now() < state.kickoff) return;
    const panels = surfaces.map(surface=>surface.querySelector("[data-sample-result]"));
    const rows = Array.isArray(history?.days) && history.days.find(day=>day?.date===state.day)?.matches;
    const matches = Array.isArray(rows) ? rows.filter(match=>match?.fixture_id===state.fixture) : [];
    const pending = matches.length===1 && matches[0].ft_h==null && matches[0].ft_a==null
      && Array.isArray(matches[0].picks) && matches[0].picks.some(pick=>pick?.outcome==="PENDING");
    const path = `analize/${state.day}.html`;
    let result, status = pending ? "resultPending" : "resultUnavailable";
    try {
      const response = await fetch(path,{credentials:"omit",signal:state.controller.signal});
      if (response.ok) {
        const archive = await archivedMatch(response,state,state.sourceLang);
        result = archiveSampleResult(archive,state);
        if (result) status = "resultConfirmed";
      } else if (response.status!==404 && response.status!==410) {
        status = "resultError";
      }
    } catch (_) {
      status = "resultError";
    }
    if (state.controller.signal.aborted) return;
    for (const [index,panel] of panels.entries()) {
      if (!panel?.isConnected) continue;
      panel.dataset.resultState = status;
      panel.textContent = label(status) + (result ? " · " + result.score : "");
      if (!result) continue;
      if (result.outcome) panel.append(text("span",label(result.outcome),"edition-selection-outcome"));
      const link = text("a",report.archiveReviewLabels(state.lang).open,"edition-result-link");
      link.href = path + "?lang=" + encodeURIComponent(state.lang) + "#m" + state.fixture;
      panel.after(link);
      if (index>0 && result.alternatives.length) {
        const review = text("div");
        appendContextualResults(review,result.alternatives);
        panel.after(review);
      }
    }
  }

  // The homepage embeds the same validated Basic dossier and tabs as the catalog.
  async function inlineStatistics(target, match, day, lang, allowPublic, isCurrent) {
    const fixture = match.fixture_id, kickoff = timed(match.match_date);
    const isPublic = allowPublic && publicFixtureIds(publicPredictions).has(fixture);
    const guest = guestPredictionDay === day && authorized();
    const permitted = () => isPublic ? publicFixtureIds(publicPredictions).has(fixture) : authorized();
    if (!isCurrent() || !permitted()) return;
    const controller = new AbortController();
    const deadline = root.setTimeout(() => controller.abort(),8000);
    try {
      const path = `/api/dosar/${day}/${fixture}`;
      const response = await (isPublic ? publicGet(path,controller.signal) :
        request({guest,controller}, "dosar/" + fixture,path));
      const data = response.ok ? await response.json() : null;
      if (!isCurrent() || !permitted()) return;
      if (!dossierMatches(data,fixture,day,kickoff)) {
        if (response.status !== 404) throw new Error("Dossier unavailable");
        target.textContent = words(lang).missing;
        return;
      }
      target.replaceChildren();
      mountStatistics(target,data,lang,"home-dossier-" + fixture,null,true);
    } finally { root.clearTimeout(deadline); }
  }

  async function fetchDossier(state, message) {
    try {
      const path = `/api/dosar/${state.day}/${state.fixture}`;
      const response = await (state.publicAccess
        ? fetch(root.PoseidonMembers.MEMBERS_API + path, {
            credentials: "omit", cache: "no-store", signal: state.controller.signal,
          })
        : request(state, "dosar/" + state.fixture, path));
      if (!stillOpen(state)) return;
      if (state.publicAccess && (response.status === 401 || response.status === 403)) {
        show(state,state.fromMatchList ? "retry" : "missing");
        return;
      }
      if (response.status === 401 || response.status === 403) {
        state.status = "login";
        message.textContent = state.copy.login;
        return;
      }
      const data = response.ok ? await response.json() : null;
      if (!stillOpen(state)) return;
      if (dossierMatches(data,state.fixture,state.day,state.kickoff)) state.dossier = data;
      show(state,(state.fromMatchList ? state.dossier : response.ok) || response.status === 404 ? "missing" : "retry");
    } catch (_) {
      if (stillOpen(state)) show(state,"retry");
    }
  }

  async function fetchCardMatch(state,message) {
    try {
      const response = await request(state, "analize", "/api/analize/" + state.day);
      if (!stillOpen(state)) return;
      if (response.status === 401 || response.status === 403) {
        state.status = "login";
        message.textContent = state.copy.login;
        return;
      }
      if (!response.ok && response.status !== 404) throw new Error("Pro archive unavailable");
      const payload = response.ok ? await response.json() : null;
      if (!stillOpen(state)) return;
      const items = payload?.date === state.day && Array.isArray(payload.items) ? payload.items : [];
      const matches = items.filter(item => [item.match?.home,item.match?.away].join(" – ") === state.matchLabel);
      if (matches.length === 1) state.item = matches[0];
      const fixture = Number(state.item?.match?.fixture_id);
      if (Number.isSafeInteger(fixture) && fixture>0) {
        state.fixture = fixture;
        return fetchDossier(state,message);
      }
      show(state,state.item ? "missing" : "editorialMissing");
    } catch (_) {
      if (stillOpen(state)) show(state,"retry");
    }
  }

  function start(state) {
    if (!nativeDialog || dossierIsOpen()) return false;
    current?.controller.abort();
    const lang = document.documentElement.lang;
    Object.assign(state,{ lang, copy:words(lang), controller:new AbortController(), position:state.position || listPosition() });
    current = state;
    dialog = nativeDialog;
    if (state.fromPro) dialog.classList.remove("dossier-basic-view");
    dialog.lang = labels[lang] ? lang : "en";
    const match = state.item?.match;
    const title = [match?.home,match?.away].filter(Boolean).join(" – ");
    dialog.querySelector("[data-dossier-title]").textContent = title || state.matchLabel || state.predictionLabel || state.copy.open;
    const close = dialog.querySelector("[data-dossier-close]");
    close.textContent = state.copy.close;
    const message = text("p",state.copy.loading);
    message.setAttribute("role","status");
    dialog.querySelector("[data-dossier-body]").replaceChildren(message);
    if (!(state.fromPro || state.fromMatchList) || !openMemberReading(state)) {
      dialog.showModal();
      close.focus({preventScroll:true});
    }
    dialog.scrollTop = 0;
    if (state.publicSnapshot) show(state,"missing");
    else if (state.matchLabel) fetchCardMatch(state,message);
    else if (state.fixture) fetchDossier(state,message);
    else show(state,"missing");
    return true;
  }

  function finishMember(state) {
    if (!state || current !== state) return null;
    current = null;
    root.clearInterval(state.accessMonitor);
    state.controller.abort();
    nativeDialog.querySelector("[data-dossier-body]").replaceChildren();
    dialog = nativeDialog;
    const byId = state.trigger.id && document.getElementById(state.trigger.id);
    const equivalent = state.matchLabel
      ? [...(state.focusRoot?.querySelectorAll("[data-pro-match]") || [])]
        .find(link => link.dataset.proMatch === state.matchLabel && link.dataset.proDay === state.day)
      : state.focusRoot?.querySelector(`[data-dossier-fixture="${state.fixture}"]`);
    return state.trigger.isConnected ? state.trigger : byId || equivalent;
  }

  function openMemberReading(state) {
    const page = openReading(nativeDialog,state.position,()=>finishMember(state),state.fromMatchList ? state : null);
    if (!page) return false;
    dialog = page;
    if (nativeDialog.open) nativeDialog.close();
    state.accessMonitor = root.setInterval(checkReadingAccess,1000);
    return true;
  }

  function open(trigger, saved = null) {
    const kickoff = timed(trigger.dataset.dossierKickoff), fixture = Number(trigger.dataset.dossierFixture);
    if (!Number.isSafeInteger(fixture) || fixture < 1 || !Number.isFinite(kickoff)) return;
    const day = siteDay.format(kickoff);
    const publicAccess = trigger.dataset.dossierPublic === "true" && publicFixtureIds(publicPredictions).has(fixture)
      && day === siteDay.format(timed(publicPredictions.generated_at));
    if (!publicAccess && (!authorized() || (guestPredictionDay && day !== guestPredictionDay))) return;
    const guest = !publicAccess && guestPredictionDay === day;
    const focusRoot = trigger.closest("#dashboard-predictions, #matches, [data-visitor-matches]");
    const fromMatchList = trigger.hasAttribute("data-dossier-list");
    return start({ fixture,kickoff,trigger,focusRoot,day,publicAccess,guest,fromMatchList,
      predictionLabel:fromMatchList ? trigger.textContent : null, basicOnly:trigger.hasAttribute("data-dossier-basic"),
      ...(saved ? {readingEntry:root.history.state.poseidonDossierReading,position:saved.position} : {}) });
  }

  function openPredictionStats(trigger, match, editorialMissing) {
    if (!authorized() || !verifiedPredictions.matches.includes(match) || match.locked) return false;
    const fixture = Number(match.fixture_id), kickoff = timed(match.match_date);
    if (!Number.isSafeInteger(fixture) || fixture < 1 || !Number.isFinite(kickoff)) return false;
    const day = siteDay.format(kickoff);
    const predictionLabel = [match.home_team,match.away_team].filter(Boolean).join(" – ");
    const guest = guestDay() === day;
    if (!guest && tier() !== "pro") return false;
    return start({ trigger,fixture,kickoff,day,guest,predictionLabel,editorialMissing });
  }

  function openPro(trigger, item, day) {
    const guest = guestDay() === day;
    if ((!guest && tier() !== "pro") || (!item?.analysis && (guest || !isSaturdaySelection(item,day))) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const fixture = Number(item.match?.fixture_id);
    return start({ trigger,item,day,guest,fromPro:true,fixture:Number.isSafeInteger(fixture) && fixture>0 ? fixture : null });
  }

  function openProForMatch(trigger,day,matchLabel) {
    if (tier() !== "pro" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !matchLabel) return false;
    const focusRoot = trigger.closest("[data-dashboard-pro-summary], #dashboard-analyses");
    return start({ trigger,day,matchLabel,focusRoot,fromPro:true });
  }

  function samplePayload(day) {
    if (!sampleRequests.has(day)) {
      const controller = new AbortController();
      const deadline = root.setTimeout(() => controller.abort(),8000);
      const request = publicGet("/api/exemplu/" + day,controller.signal).then(response => {
        if (!response.ok) throw new Error("Public sample unavailable");
        return response.json();
      }).catch(error => {
        sampleRequests.delete(day);
        throw error;
      }).finally(() => root.clearTimeout(deadline));
      sampleRequests.set(day,request);
    }
    return sampleRequests.get(day);
  }

  function publicArticleLink(url) {
    const link = text("a",tt("matchlist.readFreePro","Citește analiza Pro gratuită"),"edition-open");
    link.dataset.sampleArticle = "";
    link.href = url;
    return link;
  }

  function updateFallbackArticle(fallback, lang, url) {
    const variant = Array.from(fallback.querySelectorAll("[data-lang]")).find(el => el.dataset.lang === lang);
    const detail = variant?.querySelector("details.dossier-context");
    if (!detail) return;
    const existing = variant.querySelector("[data-sample-article]");
    if (url) {
      if (existing) existing.href = url;
      else detail.before(publicArticleLink(url));
    } else existing?.remove();
    detail.hidden = Boolean(url);
  }

  async function mountPublicSample(target, source, lang, predictions, history, trigger = null, articleURL = null) {
    if (predictions) publicPredictions = predictions;
    sampleRenders.get(target)?.controller.abort();
    // The full, generated disclosure remains usable when the public API is unavailable.
    const fallback = target.querySelector('[data-dashboard-pro-fallback]');
    target.querySelector('.edition-preview')?.remove();
    if (fallback) fallback.hidden = false;
    const fixture = Number(source?.dataset.sampleFixture), day = source?.dataset.sampleDay;
    if (fallback) updateFallbackArticle(fallback,lang,
      Number(fallback.dataset.sampleFixture) === fixture && fallback.dataset.sampleDay === day ? articleURL : null);
    if (!Number.isSafeInteger(fixture) || fixture < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const controller = new AbortController();
    const state = { controller, publicSample:true, fixture, day, lang };
    sampleRenders.set(target,state);
    try {
      const [payload, report] = await Promise.all([samplePayload(day),loadProReport()]);
      if (controller.signal.aborted || !target.isConnected || payload.date !== day || payload.item?.match?.fixture_id !== fixture) return;
      const item = payload.item;
      const kickoff = timed(item.match.match_date);
      if (!Number.isFinite(kickoff) || siteDay.format(kickoff) !== day
          || timed(item.provenance?.original_kickoff_utc) !== kickoff) return;
      state.kickoff = kickoff;
      const analysis = proAnalysisText(item,lang);
      if (!analysis.text) return;
      const data = dossierMatches(payload.dossier,fixture,day,kickoff) ? payload.dossier : null;
      const copy = words(lang);
      const card = trigger ? null : text("article",undefined,"sample-dossier edition-preview");
      const full = text("dialog",undefined,"sample-dossier edition-dialog");
      const title = [item.match.home,item.match.away].join(" – ");
      full.setAttribute("aria-label",label("heading") + " · " + title);
      const close = text("button",copy.close,"edition-close");
      close.type = "button";
      close.addEventListener("click",()=>full.close());
      const show = trigger || text("button",tt("dashboard.analysis.preview.read","Vezi analiza"),"edition-open");
      show.type = "button";
      if (!root.matchMedia("(max-width: 767px)").matches) show.setAttribute("aria-haspopup","dialog");
      else show.removeAttribute("aria-haspopup");
      show.onclick = () => {
        if (!openReading(full,listPosition(),()=>show.isConnected ? show : target.querySelector(".edition-open"))) {
          full.showModal();
        }
      };
      full.addEventListener("close",()=>show.focus({preventScroll:true}));
      const html = _md(analysis.text);
      state.sourceLang = analysis.lang;
      const inputs = item.provenance?.inputs;
      state.contextual = inputs?.selection_mode === "contextual";
      state.contextualPicks = state.contextual ? report.contextualSelections(inputs.picks,lang,item.match) : [];
      state.selection = state.contextual
        ? state.contextualPicks[0]
        : report.sections(html).selection;
      const meta = matchMetadata(item,lang);
      for (const surface of card ? [card,full] : [full]) {
        const compact = surface === card;
        const header = text("header",undefined,"edition-heading");
        if (compact) header.append(text("h3",title));
        else header.append(text("span",label("heading"),"edition-kicker"),text("h3",title),text("p",meta),close);
        const editorial = text("div",undefined,"edition-content");
        editorial.innerHTML = report.dossierReport(html,item,data,day,lang,analysis.lang,true,{compact,label,metric});
        surface.append(header,editorial);
        if (!compact && analysis.lang !== lang) {
          const english = analysis.lang === "en";
          const language = tt(english ? "dashboard.language.english" : "dashboard.language.romanian", english ? "English" : "română");
          header.append(text("p",tt("dashboard.analysis.fallback","Textul analizei este disponibil în {language}.").replace("{language}",language)));
        }
      }
      full.append(originalReading(html,analysis.lang));
      const match = predictions?.matches?.find(m => m.fixture_id === fixture && timed(m.match_date) === kickoff);
      const offerPublic = publicFixtureIds(predictions).has(fixture);
      const nativeAction = data && match && button(match,offerPublic);
      let basic;
      if (nativeAction) {
        const holder = text("div");
        holder.innerHTML = nativeAction;
        basic = holder.firstElementChild;
        basic.textContent = label("basic");
        basic.setAttribute("aria-label",label("basic") + " · " + title);
        basic.dataset.dossierBasic = "";
      } else if (data) {
        basic = text("button",label("basic"));
        basic.setAttribute("aria-haspopup","dialog");
        basic.setAttribute("aria-controls","member-dossier");
        basic.addEventListener("click",()=>start({trigger:basic,fixture,day,kickoff,publicAccess:true,publicSnapshot:true,dossier:data,archiveMatch:item.match}));
      }
      if (basic) {
        basic.type = "button";
        basic.classList.add("edition-basic");
        full.append(text("p",label("basicSummary"),"edition-basic-summary"),basic);
      } else {
        full.append(text("p",copy.missing,"edition-unavailable"));
      }
      if (card) card.append(articleURL ? publicArticleLink(articleURL) : show,full);
      if (fallback?.querySelector('details[open]') || fallback?.contains(document.activeElement)) return;
      if (trigger) target.replaceChildren(full);
      else target.append(card);
      if (fallback) fallback.hidden = true;
      watchSampleResult([full],state,history,report);
      return state.selection;
    } catch (_) { /* The generator's selected public sample remains available. */ }
  }

  function switchLanguage(lang) {
    if (!current || !dossierIsOpen() || current.lang === lang) return;
    const state = current;
    state.lang = lang;
    state.copy = words(lang);
    dialog.lang = labels[lang] ? lang : "en";
    const close = dialog.querySelector("[data-dossier-close]");
    close.textContent = state.copy.close;
    if (dialog === readingPage?.surface) readingPage.backLabel.textContent = state.fromMatchList
      ? tt("matchlist.back",label("backMatch")) : label("backMatch");
    if (state.expired || !state.status || state.status === "login") {
      const message = dialog.querySelector("[data-dossier-body] [role='status']");
      if (message) message.textContent = state.expired ? expiredCopy(state) : state.copy[state.status || "loading"];
      if (!state.item && !state.matchLabel && !state.predictionLabel) dialog.querySelector("[data-dossier-title]").textContent = state.copy.open;
      return;
    }
    const offset = dialog.scrollTop;
    const focused = document.activeElement;
    const tab = focused?.dataset.dossierTab;
    state.editorialOpen = dialog.querySelector(".dossier-analysis")?.open;
    state.openDetails = ["[data-pro-history]", ".dossier-review"].filter(selector => dialog.querySelector(selector)?.open);
    show(state,state.status);
    if (!focused?.isConnected) (tab ? dialog.querySelector(`[data-dossier-tab="${tab}"]`) : close)?.focus({preventScroll:true});
    dialog.scrollTop = offset;
  }

  function mount() {
    dialog = nativeDialog = document.getElementById("member-dossier");
    if (!nativeDialog) return;
    clearReadingEntry(); // A reload cannot reconstruct a private view from history.
    root.addEventListener("popstate",()=>{
      const entry = root.history.state?.poseidonDossierReading;
      if (readingPage && entry !== readingPage.entry) leaveReading();
      if (readingPage || !entry) return;
      const saved = matchListReadings.get(entry);
      if (saved && root.matchMedia("(max-width: 767px)").matches) {
        const trigger = [...document.querySelectorAll('#dashboard-predictions [data-dossier-list], [data-visitor-matches] [data-dossier-list]')]
          .find(button => Number(button.dataset.dossierFixture) === saved.fixture && timed(button.dataset.dossierKickoff) === saved.kickoff
            && button.getClientRects().length);
        if (trigger && open(trigger,saved)) return;
      }
      clearReadingEntry();
    });
    root.addEventListener("pageshow",checkReadingAccess);
    root.addEventListener("storage",checkReadingAccess);
    document.addEventListener("click",event=>{
      const trigger = event.target.closest("button[data-dossier-fixture]");
      if (trigger) open(trigger);
    });
    document.addEventListener("keydown",event=>{
      if (readingPage && !nativeDialog.open && event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        returnToMatch();
      }
    });
    nativeDialog.querySelector("[data-dossier-close]").addEventListener("click",()=>nativeDialog.close());
    nativeDialog.addEventListener("cancel",event=>{
      if (current?.fromPro && current.readingPro === false) {
        event.preventDefault();
        current.readingPro = true;
        current.focusReturn = "basic";
        show(current,current.status);
      }
    });
    nativeDialog.addEventListener("close",()=>{
      if (!current || dialog !== nativeDialog || nativeDialog.open) return;
      finishMember(current)?.focus({preventScroll:true});
    });
  }

  root.PoseidonDossier = {
    setPredictions, setPublicPredictions, predictions:()=>authorized() ? verifiedPredictions : null, publicFixtureIds, button, copy:words,
    tacticalRevision:presentTactical, inlineStatistics, loadCatalog, catalog, openPro, openProForMatch, openPredictionStats, switchLanguage, expireWebFree,
    guestPredictionDay:()=>authorized() ? guestPredictionDay : null,
    mountPublicSample, samplePayload,
    recentDays:()=>[siteDay.format(new Date(Date.now()-86_400_000)),siteDay.format(new Date())],
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",mount);
  else mount();
})(window);
