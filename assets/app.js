/* POSEIDON site — vanilla JS, citește JSON-uri, render. */

const PRED_URL = "data/predictions.json";
const CALIB_URL = "data/calibration.json";
const FORWARD_URL = "data/forward.json";
const HISTORY_URL = "data/history.json";
const SCORECARD_URL = "data/scorecard.json";
const I18N_URL = "assets/i18n.json?release=20261215-renew";

// Scorecard skill per piață (din backtest OOS), folosit pentru contextul piețelor.
let SCORECARD = {};                       // key -> card (label, tier, threshold, skill_stars, lift_pp, hit)
const PICK_PROB = {                       // cheie scorecard -> probabilitatea din match
  "1x2_home":    m => m.prob_home,
  "1x2_away":    m => m.prob_away,
  "dc_1x":       m => m.prob_1x,
  "dc_x2":       m => m.prob_x2,
  "dc_12":       m => m.prob_12,
  "over_1_5":    m => m.prob_over_1_5,
  "over_2_5":    m => m.prob_over_2_5,
  "under_3_5":   m => (m.prob_over_3_5 != null ? 1 - m.prob_over_3_5 : null),
  "ht_over_0_5": m => m.prob_ht_over_0_5,
};
const PICK_LABEL = {                       // label scurt pt badge
  "1x2_home": "1", "1x2_away": "2", "dc_1x": "1X", "dc_x2": "X2", "dc_12": "12",
  "over_1_5": "Over 1.5", "over_2_5": "Over 2.5", "under_3_5": "Under 3.5", "ht_over_0_5": "HT O0.5",
};
const PICK_FILTER = {                       // cheie scorecard -> valoarea filtrului „Piață"
  "over_1_5": "over_1_5", "over_2_5": "over_2_5", "under_3_5": "under_3_5",
  "ht_over_0_5": "ht_over_0_5", "1x2_home": "1x2", "1x2_away": "1x2",
  "dc_1x": "dc_1x", "dc_x2": "dc_x2", "dc_12": "dc_12",
};

// 24 oct 2026 (audit): ziua României a unui moment ISO UTC („…Z”); „azi” pe site = ziua României, nu ziua UTC
const ziRO = iso => { try { return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" }); } catch (e) { return String(iso || "").slice(0, 10); } };

/* ============== i18n ============== */
let I18N = null;
let LANG = "ro";

const LIMBI_SITE = ["ro", "en", "es", "it", "fr", "id"];  // 14 oct 2026: + franceza (19 % din vizitatori), + indoneziana (intrarea în Asia, decizia ei)
function requestedLanguage() {
  const code = new URLSearchParams(location.search).get("lang");
  return LIMBI_SITE.includes(code) ? code : null;
}

function updateRouteLanguage(language) {
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  history.replaceState(history.state, "", url);
}

function detectLang() {
  const explicit = requestedLanguage();
  if (explicit) return explicit;
  let saved;
  try { saved = localStorage.getItem("poseidon_lang"); } catch (e) {}
  if (saved && LIMBI_SITE.includes(saved)) return saved;
  const bl = (navigator.language || "ro").slice(0,2).toLowerCase();
  if (LIMBI_SITE.includes(bl)) return bl;
  return "en";  // 14 oct 2026: limbile pe care nu le avem (turcă, greacă…) cad pe engleză, nu pe română
}

function t(key) {
  if (!I18N) {
    return (LANG === "en" && typeof window !== "undefined" && window.PoseidonVisitor?.englishText?.(key)) || key;
  }
  return (I18N[LANG] && I18N[LANG][key]) || (I18N.ro && I18N.ro[key]) || key;
}

function updateNavigationLanguage() {
  if (!requestedLanguage()) return;
  // Carry an explicit page language across internal navigation without overwriting a saved preference.
  const links = document.querySelectorAll('header a[href], footer a[href], nav a[href], a[data-i18n="footer.terms"], a[data-i18n="footer.privacy"]');
  for (const link of links) {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#") || link.hasAttribute("hreflang")) continue;
    const url = new URL(link.href);
    if (url.origin !== location.origin || !(url.pathname === "/" || url.pathname.endsWith(".html"))) continue;
    url.searchParams.set("lang", LANG);
    link.setAttribute("href", url.pathname + url.search + url.hash);
  }
}

function _loc() { return LANG === "en" ? "en-GB" : LANG === "es" ? "es-ES" : LANG === "it" ? "it-IT" : LANG === "fr" ? "fr-FR" : LANG === "id" ? "id-ID" : "ro-RO"; }
function applyI18n() {
  // 7 oct 2026: variante pe limbă generate pe server ([data-lang] în [data-lang-grup]); fără varianta aleasă rămâne româna
  document.querySelectorAll("[data-lang]").forEach(el => { el.hidden = el.getAttribute("data-lang") !== LANG; });
  // 14 oct 2026: fără varianta în limba aleasă → engleza, apoi româna (vizitatorii francezi/turci vedeau analiza în română)
  document.querySelectorAll("[data-lang-grup]").forEach(g => { if (!g.querySelector('[data-lang="' + LANG + '"]')) { const alt = g.querySelector('[data-lang="en"]') || g.querySelector('[data-lang="ro"]'); if (alt) alt.hidden = false; } });
  if (!I18N) return;
  for (let trecere = 0; trecere < 2; trecere++) document.querySelectorAll("[data-i18n]").forEach(el => {   // a 2-a trecere: DOAR span-urile injectate prin {variabile}
    if (trecere === 1 && !(el.parentElement && el.parentElement.closest("[data-i18n]"))) return;
    const key = el.getAttribute("data-i18n");
    let v = t(key); if (v === key) return;
    // 7 oct 2026: variabile {x} (data-i18n-vars, JSON) — aceeași convenție ca i18n-lite pe paginile generate
    const vars = el.getAttribute("data-i18n-vars");
    if (vars) { try { const o = JSON.parse(vars.replace(/&#39;/g, "'")); Object.keys(o).forEach(n => { v = v.split("{" + n + "}").join(o[n]); }); } catch (e) {} }
    el.innerHTML = v;
  });
  // date în limba aleasă
  try {
    const fmt = new Intl.DateTimeFormat(_loc(), { day: "numeric", month: "long", year: "numeric" });
    document.querySelectorAll("[data-date]").forEach(el => { const dd = el.getAttribute("data-date"); if (/^\d{4}-\d{2}-\d{2}$/.test(dd)) el.textContent = fmt.format(new Date(dd + "T12:00:00Z")); });
  } catch (e) {}
  document.querySelectorAll("[data-i18n-attr]").forEach(el => {
    // format: "attr:key,attr:key"
    el.getAttribute("data-i18n-attr").split(",").forEach(pair => {
      const [attr, key] = pair.split(":");
      el.setAttribute(attr.trim(), t(key.trim()));
    });
  });
  const pageTitle = document.querySelector("title[data-page-title]");
  if (pageTitle) {
    const key = pageTitle.dataset.pageTitle;
    const translated = t(key);
    if (translated !== key) {
      pageTitle.textContent = /\bPOSEIDON\b/i.test(translated) ? translated
        : key === "page.title.home" ? `POSEIDON — ${translated}` : `${translated} | POSEIDON`;
    }
  }
  const leaguePath = LANG === "en" ? "en/predictions/index.html" : "predictii/index.html";
  document.querySelectorAll('a[data-i18n="nav.ligi"]').forEach(link => {
    const href = link.getAttribute("href");
    const path = href?.match(/^((?:\.\.?\/)*|\/)(?:en\/predictions|predictii)\/index\.html([?#].*)?$/);
    if (path) link.setAttribute("href", path[1] + leaguePath + (path[2] || ""));
  });
  document.documentElement.lang = LANG;
}

let _i18nGataResolve = null;
const I18N_READY = new Promise(r => { _i18nGataResolve = r; });
// așteaptă i18n.json cel mult 2,5 s — dacă initI18n nu rulează (pagină fără auto-init), randarea nu rămâne blocată
function i18nGata() { return I18N ? Promise.resolve() : Promise.race([I18N_READY, new Promise(r => setTimeout(r, 2500))]); }
let loadingDictionary = false;
let dictionaryStartedAt;
let dictionaryRetry;
async function initI18n() {
  if (I18N || loadingDictionary) return;
  LANG = detectLang();
  loadingDictionary = true;
  dictionaryStartedAt ??= Date.now();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 600));
      const dictionary = await fetchJSON(I18N_URL);
      if (LIMBI_SITE.every(lang => typeof dictionary?.[lang]?.["lang.name"] === "string")) {
        I18N = dictionary;
        break;
      }
    }
  } finally {
    loadingDictionary = false;
  }
  if (!I18N) {
    // Keep retrying a temporary HTTP error even when the browser stays online.
    if (LANG === "en" && window.PoseidonVisitor?.englishText && !document.hidden && !dictionaryRetry) {
      dictionaryRetry = setTimeout(() => {
        dictionaryRetry = null;
        if (!document.hidden) void initI18n();
      }, 5000);
    }
    return;
  }
  if (_i18nGataResolve) _i18nGataResolve();
  LANG = detectLang();
  applyI18n();
  updateNavigationLanguage();
  puneRezumatInCaseta();
  mountLangSwitcher();
  window.dispatchEvent(new Event("poseidon:dictionary-ready"));
  if (Date.now() - dictionaryStartedAt >= 2500) refreshTranslatedViews();
  // Cifrele vii se injectează DUPĂ i18n (applyI18n rescrie innerHTML pe [data-i18n])
  loadLiveStats().then(injectLiveStats);
}

function mountLangSwitcher() {
  const nav = document.querySelector("#home-nav, header nav");
  if (!nav || nav.querySelector(".lang-switcher")) return;
  const wrap = document.createElement("span");
  wrap.className = "lang-switcher";
  const FLAGS = { ro:"🇷🇴", en:"🇬🇧", es:"🇪🇸", it:"🇮🇹", fr:"🇫🇷", id:"🇮🇩" };
  const compact = !!document.querySelector('[data-today-board]');
  wrap.innerHTML = `<select class="lang-select" aria-label="Language">
    ${LIMBI_SITE.map(l => {
      const name = I18N?.[l]?.["lang.name"] || l.toUpperCase();
      return `<option value="${l}" aria-label="${name}" lang="${l}" ${l===LANG?"selected":""}>${FLAGS[l]} ${compact?l.toUpperCase():name}</option>`;
    }).join("")}
  </select>`;
  nav.appendChild(wrap);
  wrap.querySelector("select").addEventListener("change", e => {
    LANG = e.target.value;
    try { localStorage.setItem("poseidon_lang", LANG); } catch (error) {}
    updateRouteLanguage(LANG);
    applyI18n();
    updateNavigationLanguage();
    window.PoseidonDossier?.switchLanguage(LANG);
    puneRezumatInCaseta();
    injectLiveStats(); // re-injectare după ce applyI18n a rescris [data-i18n]
    refreshTranslatedViews();
  });
}

function refreshTranslatedViews() {
  if (document.getElementById("matches")) renderHome();
  if (document.getElementById("days-list")) renderIstoric();
  if (document.getElementById("calibration-tables")) renderTrackRecord();
  if (document.getElementById("sim-gen-result")) renderSimulator();
}

// Auto-init pe TOATE paginile (cu i18n.json fetch)
if (typeof window !== "undefined") {
  document.addEventListener("DOMContentLoaded", initI18n);
  window.addEventListener("online", initI18n);
  window.addEventListener("pageshow", initI18n);
}

// 28 sept 2026 — zona de membri: membrii (Basic/Pro, login Patreon) primesc setul complet de la worker;
// fără token sau fără API configurat → fișierul public (5 gratuite + restul cu lacăt), exact ca înainte.
let PRED_SURSA = "public";
let PRED_CU_TOKEN = false;   // prima încărcare a pornit deja cu token → plasa de siguranță de la DOMContentLoaded nu mai redesenează (evita 2× 2 MB)
async function loadPredictions(isCurrent, edition, publicEdition) {
  const M = (typeof window !== "undefined") ? window.PoseidonMembers : null;
  if (M && M.MEMBERS_API) {
    PRED_CU_TOKEN = Boolean(M.tier());
    const guestDay = !PRED_CU_TOKEN && M.webFreeDay?.();
    if (guestDay) {
      try {
        const response = await M.getWebFree("predictions");
        const data = response.ok ? await response.json() : null;
        const sameSession = () => M.webFreeDay() === guestDay && !M.tier();
        if (sameSession() && Array.isArray(data?.matches)) {
          return { sursa: "web-free", data: {
            ...data, matches: data.matches.filter(match => ziRO(match.match_date) === guestDay),
          }, sameSession };
        }
      } catch (_) { /* Keep the regular homepage available. */ }
    }
    return M.incarca(PRED_URL, isCurrent, edition, publicEdition);
  }
  return { sursa: "public", data: publicEdition===undefined ? await fetchJSON(PRED_URL) : publicEdition };
}

let PRED_NEEDS_LOGIN = false;
function showPredictionSource({ sursa, eroare }) {
  PRED_SURSA = sursa;
  const M = (typeof window !== "undefined") ? window.PoseidonMembers : null;
  if (M && M.MEMBERS_API) {
    const tier = M.tier();
    document.body.classList.toggle("is-member", Boolean(tier));
    document.body.classList.toggle("tier-basic", tier === "basic");
    document.body.classList.toggle("tier-pro", tier === "pro");
    if (tier) {
      // 7 oct 2026 (Andreea, logată: „tot scrolez mult până la meciuri”): membrul nu are nevoie de prezentare.
      // body.is-member + tier-basic/tier-pro → CSS ascunde intro/dovadă; Basic: exemplul Pro (upsell) coboară SUB lista de meciuri.
      try {
        const mt = document.getElementById("matches");
        if (tier === "basic") { const ex = document.getElementById("exemplu-pro-source"); if (ex && mt && mt.parentNode) mt.parentNode.insertBefore(ex, mt.nextSibling); }
        // reperele zilei coboară sub listă: membrul vrea lista imediat (analize Pro → filtre pliate → meciuri)
        const rep = document.getElementById("repere-azi"); if (rep && mt && mt.parentNode) mt.parentNode.insertBefore(rep, mt.nextSibling);
      } catch (e) {}
    }
    if (tier) {
      if (PRED_NEEDS_LOGIN) M.refreshBar?.(false);
      PRED_NEEDS_LOGIN = false;
    } else if (eroare === 401 || eroare === 403) {
      PRED_NEEDS_LOGIN = true;
      M.refreshBar?.(true);
    }
    const previous = document.querySelector(".membru-eroare");
    const dataUnavailable = tier && sursa === "public" && eroare;
    if (PRED_NEEDS_LOGIN || dataUnavailable) {
      const anchor = document.getElementById("dashboard-table-status") || document.getElementById("match-count");
      if (anchor) {
        const notice = previous || document.createElement("p");
        if (!previous) {
          notice.className = "membru-eroare";
          notice.setAttribute("role", "status");
          anchor.insertAdjacentElement("afterend", notice);
        }
        notice.textContent = PRED_NEEDS_LOGIN
          ? tt("members.sessionEnded", "Sesiunea de membru s-a încheiat. Intră din nou cu Patreon.")
          : tt("membru.eroare", "Ești membru, dar datele complete nu s-au încărcat (cod {cod}). Reîncarcă peste câteva minute; dacă persistă, scrie-ne pe Discord, #discutii.").replace("{cod}", eroare);
      }
    } else {
      previous?.remove();
    }
    // 29 sept — diagnostic: browserul spune worker-ului ce sursă a afișat (apare în `wrangler tail`); fără header, fără preflight
    try { fetch(`${M.MEMBERS_API}/api/ping?sursa=${sursa}&tier=${tier || "none"}&v=${SCRIPT_V}`, { mode: "no-cors", cache: "no-store" }).catch(() => {}); } catch {}
  }
}
const SCRIPT_V = "20261014c";
// 7 oct 2026 — evenimente în GoatCounter (fără cookie, fără date personale): clicuri pe butoanele de abonament/trial/login și
// dacă vizitatorul a ajuns la secțiunea de abonament. Răspund la „250 de vizite și niciun abonat”: nu ajung la ofertă, sau ajung și pleacă?
function _gcEvent(nume) {
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: nume, title: nume, event: true }); } catch (e) {}
}
function _instaleazaUrmarireClicuri() {
  if (window.PoseidonConversion) { window.PoseidonConversion.mount(); return; }
  if (document.querySelector('script[src^="assets/conversion.js"]')) return; // local funnel failed: keep homepage tracking closed
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("a"); if (!a) return;
    const h = a.getAttribute("href") || ""; const c = a.className || "";
    if (h.includes("patreon.com")) _gcEvent("click/patreon/" + (c.includes("plan-btn-pro") ? "pro" : c.includes("plan-btn-basic") ? "basic" : c.includes("pro-cta") ? "pro-inline" : "alt"));
    else if (c.includes("oferta-btn-pro")) _gcEvent("click/oferta-sus/pro");          // 14 oct 2026: oferta scurtă de sub antet
    else if (c.includes("oferta-btn-basic")) _gcEvent("click/oferta-sus/basic");
    else if (c.includes("oferta-link-exemplu")) _gcEvent("click/oferta-sus/exemplu");
    else if (c.includes("trial-banner")) _gcEvent("click/trial-banner");
    else if (c.includes("unlock-btn-basic")) _gcEvent("click/unlock-basic");   // 14 oct 2026: Basic e buton, numărat separat
    else if (c.includes("unlock-btn")) _gcEvent("click/unlock-btn");
    else if (c.includes("rezumat-pro-link")) _gcEvent("click/exemplu-pro");    // 14 oct 2026: din rezumat la cardul întreg
    else if (c.includes("members-login")) _gcEvent("click/login-patreon");
    else if (c.includes("members-sub")) _gcEvent("click/members-sub");
    else if (h.includes("track-record")) _gcEvent("click/track-record");
    else if (h.includes("analize/")) _gcEvent("click/arhiva-pro");
  }, { passive: true });
  const sec = document.getElementById("abonament");
  if (sec && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { _gcEvent("vazut/abonament"); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(sec);
  }
  // 14 oct 2026: secțiunea are ~3.000 px pe telefon, 30 % din ea nu încăpea niciodată pe un ecran de 700 px → contorul nu pornea
  // (2 „văzut” la 79 de vizite). Numărăm capul cardului (un rând), când e pe jumătate vizibil.
  const ex = document.getElementById("exemplu-pro");
  if (ex && "IntersectionObserver" in window) {
    const io2 = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { _gcEvent("vazut/exemplu-pro"); io2.disconnect(); } }, { threshold: 0.5 });
    io2.observe(ex);
  }
  const of = document.getElementById("oferta-sus");  // 14 oct 2026: câți văd oferta de sub antet (ar trebui aproape toți)
  if (of && "IntersectionObserver" in window) {
    const io3 = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { _gcEvent("vazut/oferta-sus"); io3.disconnect(); } }, { threshold: 0.5 });
    io3.observe(of);
  }
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _instaleazaUrmarireClicuri); else _instaleazaUrmarireClicuri();
}
// Home wires its own menu in home-dashboard.js.
if (typeof document !== "undefined") {
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const menu = event.target.closest?.(".secondary-modern header nav .nav-more[open]");
    if (!menu) return;
    event.preventDefault();
    menu.open = false;
    menu.querySelector("summary").focus({ preventScroll: true });
  });
}
// Only the selected prediction expands. The dossier button is a separate action.
if (typeof document !== "undefined") {
  function toggleMatchReport(header) {
    const card = header.closest(".match-report");
    const open = !card.classList.contains("open");
    const previous = document.querySelector("#matches .match-report.open");
    if (previous && previous !== card) {
      previous.classList.remove("open");
      previous.querySelector(".match-header").setAttribute("aria-expanded", "false");
    }
    card.classList.toggle("open", open);
    header.setAttribute("aria-expanded", String(open));
  }
  document.addEventListener("click", (ev) => {
    const header = ev.target.closest?.("#matches .match-report .match-header");
    if (header) toggleMatchReport(header);
  });
  document.addEventListener("keydown", (ev) => {
    if (!["Enter", " "].includes(ev.key)) return;
    const header = ev.target.closest?.("#matches .match-report .match-header");
    if (!header) return;
    ev.preventDefault();
    toggleMatchReport(header);
  });
}
// 7 oct 2026 — pe telefon filtrele stau pliate sub un buton „Filtre ▾” (6 selectoare = un ecran întreg înainte de meciuri)
function _pliazaFiltre() {
  const filters = document.querySelector("section.filters");
  if (!filters || filters.previousElementSibling?.classList?.contains("filtre-toggle")) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "filtre-toggle";
  filters.id ||= "prediction-filters";
  button.setAttribute("aria-controls", filters.id);
  const label = document.createElement("span");
  label.dataset.i18n = "filters.toggle";
  label.textContent = tt("filters.toggle", "Filtre");
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  button.append(label, arrow);
  const update = open => {
    button.setAttribute("aria-expanded", String(open));
    arrow.textContent = open ? " ▴" : " ▾";
  };
  update(filters.classList.contains("deschis"));
  button.addEventListener("click", () => update(filters.classList.toggle("deschis")));
  filters.parentNode.insertBefore(button, filters);
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _pliazaFiltre); else _pliazaFiltre();
}
// 7 oct 2026 — buton plutitor „⚽ Meciurile de azi” pe telefon: sare direct la listă; dispare când lista e deja pe ecran
function _butonSalt() {
  const mt = document.getElementById("match-count"); if (!mt || document.getElementById("salt-meciuri")) return;
  const b = document.createElement("a"); b.id = "salt-meciuri"; b.href = "#match-count"; b.className = "salt-meciuri";
  b.setAttribute("data-i18n", "salt.meciuri"); b.textContent = tt("salt.meciuri", "⚽ Meciurile de azi"); document.body.appendChild(b);
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { b.classList.toggle("ascuns", es.some(e => e.isIntersecting)); }, { rootMargin: "0px 0px -60% 0px" });
    io.observe(mt);
  }
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", _butonSalt); else _butonSalt();
}

// 29 sept — plasă de siguranță: dacă la DOMContentLoaded există token valid, dar lista a fost desenată din fișierul public
// (tokenul a ajuns târziu, script vechi din cache etc.), desenăm din nou cu datele de membru.
if (typeof window !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    const M = window.PoseidonMembers;
    if (M && M.MEMBERS_API && M.tier() && !PRED_CU_TOKEN && PRED_SURSA === "public" && document.getElementById("matches")) renderHome();
  });
}

async function fetchJSON(url) {
  try {
    const options = { cache: "no-cache" };
    if (typeof I18N_URL !== "undefined" && url === I18N_URL && typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      options.signal = AbortSignal.timeout(8000);
    }
    const r = await fetch(url, options);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    console.error("Fetch failed:", url, e);
    return null;
  }
}

function pctClass(p) {
  if (p >= 0.70) return "high";
  if (p <= 0.30) return "low";
  return "";
}
function fmtPct(p) {
  if (p == null || isNaN(p)) return "—";
  return Math.round(p * 100) + "%";
}
const decimalFormats = new Map();
function fmtNum(n, d = 2) {
  const value = Number(n);
  if (n == null || !Number.isFinite(value)) return "—";
  const locale = _loc();
  const key = `${locale}:${d}`;
  if (!decimalFormats.has(key)) {
    decimalFormats.set(key, new Intl.NumberFormat(locale, {
      minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false,
    }));
  }
  return decimalFormats.get(key).format(value);
}

/* ============== Cifre vii (sursă unică: JSON-urile publicate) ==============
   Cifrele VII (ligi calibrate, jurnal live) se citesc din calibration.json /
   forward.json și se injectează în elementele [data-stat]. Fetch eșuat →
   rămâne fallback-ul static din HTML. Cifra de BACKTEST (65.250) e fereastră
   ÎNCHISĂ și rămâne STATICĂ în text — nu o lega niciodată dinamic aici. */
let LIVE_STATS = null;

async function loadLiveStats() {
  if (LIVE_STATS) return LIVE_STATS;
  const [calib, fwd] = await Promise.all([fetchJSON(CALIB_URL), fetchJSON(FORWARD_URL)]);
  const s = {};
  if (calib && Array.isArray(calib.leagues) && calib.leagues.length) {
    const cal = calib.leagues.filter(l => l.calibrated).length;
    s["leagues-cal"] = String(cal);
    s["leagues"] = cal + "/" + calib.leagues.length;
  }
  if (fwd && fwd.n_total != null) {
    s["fwd-frozen"] = String(fwd.n_total);
    s["fwd-resolved"] = String(fwd.n_resolved ?? 0);
  }
  LIVE_STATS = s;
  return s;
}

function injectLiveStats() {
  if (!LIVE_STATS) return;
  document.querySelectorAll("[data-stat]").forEach(el => {
    const v = LIVE_STATS[el.getAttribute("data-stat")];
    if (v != null) el.textContent = v;
  });
}

/* ============== Empty state onest (zero loader infinit) ==============
   Jurnalul forward a pornit pe 2 iunie 2026. Când datele lipsesc sau fetch-ul
   eșuează, scepticul primește un răspuns concret, nu "Se încarcă...". */
const FORWARD_START = "2026-06-02";

function tt(key, fallbackRo) {
  // t() cu fallback explicit RO — render-ele pot rula înainte ca i18n.json să fie încărcat
  const v = t(key);
  return v === key ? fallbackRo : v;
}

function honestEmptyHtml(frozen) {
  const days = Math.max(1, Math.floor((Date.now() - new Date(FORWARD_START + "T00:00:00Z").getTime()) / 86400000));
  let txt;
  if (frozen != null) {
    txt = tt("empty.fwd.full",
      "Jurnalul live a început pe <strong>2 iunie 2026</strong>. Până acum: {days} zile, {frozen} predicții înghețate. Tabelul se populează pe măsură ce se joacă meciurile.")
      .replace("{days}", days).replace("{frozen}", frozen);
  } else {
    txt = tt("empty.fwd.basic",
      "Jurnalul live a început pe <strong>2 iunie 2026</strong> ({days} zile). Tabelul se populează pe măsură ce se joacă meciurile.")
      .replace("{days}", days);
  }
  return `<div class="calibration-card"><p>${txt}</p></div>`;
}

/* ============== FREEMIUM (29 aug 2026) ==============
   Fișierul public conține 5 meciuri complete pe zi (`free: true`) și restul doar cu
   identitatea (`locked: true`): echipe, oră, ligă. Regula de aur aici e că un meci fără
   cifre NU trece niciodată prin renderMatch() — acela citește zeci de câmpuri și ar
   scrie „NaN%" peste tot. isLocked() e deliberat mai larg decât flagul: dacă lipsesc
   probabilitățile, tratăm meciul ca blocat, nu îl randăm gol. */
const LOCKED_PREVIEW = 40;   // câte rânduri blocate desenăm (2775 de noduri ar îneca pagina)

// Numeralul românesc cere „de" când ultimele două cifre sunt 0 sau ≥20:
// „2775 de meciuri", dar „5 meciuri". Fără asta, textele generate ies agramate.
// Celelalte limbi nu au regula, deci primesc numărul simplu.
function nUnits(n) {
  // 7 oct 2026: separator de mii după limbă (2.771 în RO/ES/IT, 2,771 în EN) + „de” în RO doar înaintea unui substantiv
  // (textele care îl folosesc au substantivul imediat după: „2.771 de meciuri în total”, nu „2.771 de în total”)
  const fmt = new Intl.NumberFormat(_loc()).format(n);
  if (LANG !== "ro") return fmt;
  const r = n % 100;
  return (r === 0 || r >= 20) ? `${fmt} de` : fmt;
}

function isLocked(m) {
  return m.locked === true || (m.prob_over_1_5 == null && m.prob_home == null);
}

function countryLabel(country) {
  return typeof window !== "undefined" ? window.PoseidonCountry?.label(country, LANG) ?? country : country;
}

function matchWhen(m) {
  return new Date(m.match_date).toLocaleString(_loc(), {
    weekday: "short", day: "2-digit", month: "short",
    hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest"
  });
}

function renderLockedMatch(m, member = false) {
  const dossier = member && typeof window !== "undefined" ? window.PoseidonDossier?.button(m) || "" : "";
  return `<div class="match match-locked"${dossier ? ` data-fid="${Number(m.fixture_id)}"` : ""}>
    <div class="match-title">
      <div class="match-teams">${esc(m.home_team)} <span class="vs">vs</span> ${esc(m.away_team)}</div>
      <div class="match-meta">
        <span class="liga">${esc(countryLabel(m.country))} · ${esc(m.league)}</span>
        <span class="when">${matchWhen(m)}</span>
      </div>
    </div>
    ${dossier || `<span class="lock-tag" aria-label="${tt("match.locked", "predicție disponibilă pentru abonați")}">🔒</span>`}
  </div>`;
}

// 14 oct 2026 — rezumatul exemplului Pro acolo unde ajung vizitatorii (blocul „deblochează” și caseta de abonament): butoanele paginii
// săreau peste exemplu (antetul → lista de predicții, bannerul și „deblochează” → caseta), deci argumentul nu era nicăieri pe drum.
function rezumatExemplu(clasa = "") {
  const card = document.querySelector("#exemplu-pro-source .pro-card"); if (!card) return "";
  const grup = card.querySelector(`[data-lang="${LANG}"]`) || card.querySelector('[data-lang="en"]') || card.querySelector('[data-lang="ro"]') || card;
  const verdictP = grup.querySelector(".pro-visible p"); if (!verdictP) return "";
  const text = el => (el ? el.textContent : "").replace(/\s+/g, " ").trim();
  let verdict = text(verdictP).replace(/^[^:]{1,24}:\s*/, "");   // fără eticheta „Verdict:” (în orice limbă)
  if (verdict.length > 230) { const t = verdict.slice(0, 230); const p = Math.max(t.lastIndexOf(". "), t.lastIndexOf("! ")); verdict = p > 90 ? t.slice(0, p + 1) : t.trimEnd() + "…"; }
  const cap = text(card.querySelector(".pro-card-head"));
  let verif = ""; const v = grup.querySelector(".pro-verificat");
  if (v) { const c = v.cloneNode(true); c.querySelectorAll("a").forEach(a => a.remove()); verif = text(c); }
  return `<div class="unlock-exemplu ${clasa}">
    <div class="unlock-exemplu-h">${tt("unlock.exemplu.h", "Din arhiva analizelor Pro")}</div>
    ${cap ? `<div class="unlock-exemplu-meci">${esc(cap)}</div>` : ""}
    <p class="unlock-exemplu-verdict">${esc(verdict)}</p>
    ${verif ? `<p class="unlock-exemplu-verif">${esc(verif)}</p>` : ""}
    <a href="#exemplu-pro" class="rezumat-pro-link">${tt("unlock.exemplu.link", "Citește analiza întreagă ↑")}</a>
  </div>`;
}
function puneRezumatInCaseta() {
  const grid = document.querySelector("#abonament-detalii .plan-grid") || document.querySelector("#abonament .plan-grid"); if (!grid) return;
  const section = grid.closest ? grid.closest("section") : null;
  (section || document).querySelectorAll(section ? ".plans-exemplu" : "#abonament-detalii .plans-exemplu, #abonament .plans-exemplu").forEach(e => e.remove());
  const h = rezumatExemplu("plans-exemplu"); if (h) grid.insertAdjacentHTML("beforebegin", h);
}

function renderUnlockCta(nLocked, nLockedAzi = null) {
  // 1 oct 2026 (după-amiază) — Pro în față (decizia Andreei); dimineață: rescris după cele 5 obiecții (evaluare ChatGPT): ce primești concret, dovada ÎNAINTE de preț, 3 pași după plată, anulare
  const n = nUnits(nLocked); const nAzi = nUnits(nLockedAzi == null ? nLocked : nLockedAzi);
  const list = tt("unlock.list", "Analizele scrise ale zilei, verificate a doua zi cu scorul real (Pro) · Toate cele {azi} meciuri de azi și {n} meciuri pe următoarele 7 zile · Toate probabilitățile (1X2, dublă șansă, goluri, GG, pauză, scor) · Simulator și bilete pe tot setul · Selecția zilei pe Discord").replace("{azi}", nAzi).replace("{n}", n)
    .split(" · ").map(x => `<li>${x}</li>`).join("");
  return `<div class="unlock-cta">
    <div class="unlock-txt"><span class="unlock-icon">🔒</span> ${tt("unlock.h", "<strong>Ai văzut cele 5 predicții gratuite ale zilei.</strong> În spatele lacătului, Pro îți dă analizele scrise ale zilei și toate cifrele; Basic, doar cifrele:")}</div>
    <ul class="unlock-list">${list}</ul>
    ${rezumatExemplu()}
    <p class="unlock-proof">${tt("unlock.proof", "Nu plătești pentru o garanție, plătești pentru acces. Predicțiile sunt înghețate înainte de meci, iar rezultatele rămân publice, inclusiv cele ratate. Verifică înainte să plătești:")}
      <a href="track-record.html" class="unlock-proof-btn">${tt("unlock.proof.btn", "Vezi track record-ul")}</a></p>
    <p class="unlock-steps">${tt("unlock.steps", "3 pași: alegi Pro sau Basic pe Patreon → apeși „Intră cu Patreon” aici pe site → accesul se deschide pe loc.")}
      <span class="muted">${tt("unlock.cancel", "Plata se face la Patreon, cu card sau PayPal; anulezi oricând din contul tău Patreon, iar accesul rămâne până la sfârșitul perioadei plătite.")}</span></p>
    <div class="unlock-btns">
      <a href="#abonament" class="unlock-btn">${tt("unlock.btn", "Alege Pro")}</a>
      <a href="#abonament" class="unlock-btn unlock-btn-basic">${tt("unlock.basic.btn", "⭐ Deblochează toate predicțiile — Basic, 5 $/lună")}</a>
    </div>
  </div>`;
}

/* ============== SIMULATOR COMBINATE (29 aug 2026) ==============
   Rulează DOAR pe cele 5 meciuri publicate gratuit — pe site nu putem calcula
   pe setul complet fără să republicăm exact datele pe care le-am încuiat.

   Două moduri: biletul GENERAT (principal) și construitul manual (secundar).

   Regula de afișare, deliberată: biletul generat începe ÎNTOTDEAUNA cu șansa
   compusă, nu cu lista selecțiilor. Un bilet generat automat e cel mai aproape
   de „pont" din tot ce are site-ul; singurul lucru care îl ține de partea bună
   a liniei e că primul număr pe care îl vezi e cât de mică e șansa, nu cât de
   frumos arată combinația.

   Ipoteza de independență e reală și declarată pe pagină: înmulțim
   probabilitățile ca și cum meciurile ar fi independente. Sunt aproape
   independente, nu perfect. */

const SIM_MARKETS = {
  home: ["1", "Victorie gazde"],
  draw: ["X", "Egal"],
  away: ["2", "Victorie oaspeți"],
  dc_1x: ["1X", "Gazdele nu pierd"],
  dc_x2: ["X2", "Oaspeții nu pierd"],
  over_1_5: ["", "Peste 1,5"],
  over_2_5: ["", "Peste 2,5"],
  btts: ["", "Ambele echipe marchează"],
};
const SIM_MARKET_FIELDS = { dc_1x: "1x", dc_x2: "x2" };

function simMarketLabel(market, compact = false) {
  const [symbol, label] = SIM_MARKETS[market];
  return compact && symbol ? symbol : tt(`mk.${market}`, label);
}

function simPct(p, digits = 0) {
  if (!Number.isFinite(p)) return "—";
  return p.toLocaleString(_loc(), { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const SIM = { edition: null, sel: new Map(), free: [], nTotal: 0, varianta: 0, nGen: 3 };

function simFmtOdds(p) {
  if (!p || p <= 0) return "—";
  const c = 1 / p;
  return fmtNum(c, c >= 100 ? 0 : 2);
}

function simReadOdds(inputId) {
  const input = document.getElementById(inputId);
  if (!input) return null;
  const value = input.value.trim();
  const odds = /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(",", ".")) : NaN;
  const valid = Number.isFinite(odds) && odds > 1;
  const invalid = value !== "" && !valid;
  const errorId = `${inputId}-error`;
  let message = document.getElementById(errorId);
  if (invalid) {
    if (!message) {
      message = document.createElement("p");
      message.id = errorId;
      message.className = "sim-warn";
      message.setAttribute("role", "status");
      input.after(message);
    }
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-errormessage", errorId);
    message.hidden = false;
    message.textContent = tt("sim.odds.invalid", "Introdu o cotă mai mare decât 1, de exemplu 2,50.");
  } else {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-errormessage");
    if (message) {
      message.textContent = "";
      message.hidden = true;
    }
  }
  return valid ? odds : null;
}

// renderSimulator() se reapelează la schimbarea limbii; fără garda asta, „Altă variantă"
// ar sări două variante la un click, iar input-ul de cotă ar recalcula de două ori.
function simBind(el, ev, fn) {
  if (!el || el.dataset.simBound === ev) return;
  el.dataset.simBound = ev;
  el.addEventListener(ev, fn);
}

function simNume(m) {
  return `${m.home_team} – ${m.away_team}`;
}

// Piața cu cea mai mare probabilitate calibrată din meci. E o descriere a ieșirii
// modelului, nu o alegere editorială: nu „recomandăm" piața, e pur și simplu maximul.
function simBest(m) {
  let best = null;
  for (const market of Object.keys(SIM_MARKETS)) {
    const p = m[`prob_${SIM_MARKET_FIELDS[market] || market}`];
    if (p != null && (best === null || p > best.prob)) best = { market, prob: p, meci: simNume(m), fix: String(m.fixture_id) };
  }
  return best;
}

// Toate combinațiile de n meciuri din cele disponibile, ordonate DESCRESCĂTOR după
// șansa compusă. Nimic aleatoriu: „altă variantă" înseamnă următoarea ca probabilitate,
// nu o altă tragere la sorți.
function simCombinatii(lista, n) {
  // 7 oct 2026: enumerarea completă (C(L,n)) omora Safari la membri (40 meciuri → miliarde de combinații, pagina se închidea).
  // Peste ~3.000 de combinații luăm variantele ca ferestre glisante pe lista sortată după probabilitate: top-n, apoi decalate cu 1…
  const L = lista.slice().sort((a, b) => b.prob - a.prob);
  let comb = 1; for (let i = 1; i <= n; i++) comb = comb * (L.length - n + i) / i;
  const out = [];
  if (comb <= 3000) {
    (function rec(start, acc) {
      if (acc.length === n) { out.push(acc.slice()); return; }
      for (let i = start; i < L.length; i++) rec(i + 1, acc.concat([L[i]]));
    })(0, []);
  } else {
    for (let k = 0; k + n <= L.length && out.length < 12; k++) out.push(L.slice(k, k + n));
  }
  return out
    .map(sel => ({ sel, p: sel.reduce((a, s) => a * s.prob, 1) }))
    .sort((a, b) => b.p - a.p);
}

/* Randarea unui bilet — folosită de ambele moduri, ca să nu existe două adevăruri. */
function simTicketHtml(sel, cotaIn) {
  let p = 1;
  const pasi = sel.map((s, i) => {
    p *= s.prob;
    return `<tr><td>${i + 1}</td><td><strong>${esc(s.meci)}</strong> — ${esc(simMarketLabel(s.market, true))}
      <span class="muted">(${simPct(s.prob)})</span></td>
      <td class="sim-run">${simPct(p, 1)}</td></tr>`;
  }).join("");
  const unuDin = 1 / p;

  let comparatie = "";
  if (cotaIn && cotaIn > 1) {
    comparatie = `<div class="sim-compare">
      <p>${tt("sim.compare",
        "La cota <strong>{cota}</strong>, casa te plătește ca și cum șansa ar fi <strong>1 din {casa}</strong>. Calibrarea noastră spune <strong>~1 din {noi}</strong>.")
        .replace("{cota}", fmtNum(cotaIn))
        .replace("{casa}", fmtNum(cotaIn, 1))
        .replace("{noi}", fmtNum(unuDin, 1))}</p>
      <p class="sim-warn">${tt("sim.compare.warn", "Diferența dintre cele două numere <strong>nu este un câștig</strong>. Cota casei include marja ei, iar modelul nostru greșește regulat — vezi <a href=\"track-record.html\">track record-ul</a>, unde publicăm și piețele pe care nu prezicem destul de bine. Comparația e aici ca să înțelegi ce plătește casa, nu ca să-ți spună ce să faci.")}</p>
    </div>`;
  }

  return `
    <div class="sim-total">
      <div class="sim-total-p">${simPct(p, 1)}</div>
      <div class="sim-total-lbl">${tt("sim.total",
        "șansa ca <strong>toate cele {n} selecții</strong> să iasă — adică <strong>~1 din {x}</strong>")
        .replace("{n}", sel.length).replace("{x}", fmtNum(unuDin, 1))}</div>
      <div class="sim-total-odds">${tt("sim.fair",
        "Cota care ar corespunde exact acestei probabilități: <strong>{c}</strong>")
        .replace("{c}", simFmtOdds(p))}</div>
    </div>
    <table class="sim-table">
      <thead><tr><th>#</th><th>${tt("sim.th.sel", "Selecție")}</th><th>${tt("sim.th.run", "Șansa cumulată")}</th></tr></thead>
      <tbody>${pasi}</tbody>
    </table>
    <p class="sim-drop">${tt("sim.drop",
      "Fiecare selecție adăugată <strong>scade</strong> șansa totală — de la {prima} cu una singură, la {ultima} cu toate {n}. Asta e aritmetica pe care biletele nu ți-o arată.")
      .replace("{prima}", simPct(sel[0].prob))
      .replace("{ultima}", simPct(p, 1))
      .replace("{n}", sel.length)}</p>
    ${comparatie}`;
}

function simCtaPro() {
  return `<div class="unlock-cta">
    <div class="unlock-txt"><span class="unlock-icon">💎</span> ${tt("sim.cta", "Vrei biletul din 10+ meciuri, ales din toate cele {n} meciuri ale zilei — sau unul construit către o cotă anume, până la 200? Abonații Pro le primesc zilnic pe Discord, fiecare cu șansa reală scrisă alături. La ținte mari de cotă, aceea e de ordinul unu la zeci sau sute, și scrie acolo.")
      .replace("{n}", nUnits(SIM.nTotal))}</div>
    <a href="meciuri.html?lang=${LANG}#abonament" class="unlock-btn">${tt("freemium.cta.btn", "Vezi abonamentele")}</a>
  </div>`;
}

/* ---------- Modul principal: biletul generat ---------- */

function simGenereaza() {
  const out = document.getElementById("sim-gen-result");
  if (!out) return;
  const cota = simReadOdds("sim-gen-odds");
  const cand = SIM.free.map(simBest).filter(Boolean);
  const n = Math.min(SIM.nGen, cand.length);
  if (n < 2) {
    out.innerHTML = `<p class="muted">${tt("sim.few", "Azi sunt sub două meciuri publicate gratuit, deci n-avem ce combina — se întâmplă în pauzele competiționale. Explicația de mai jos rămâne valabilă, iar meciurile revin odată cu etapele.")}</p>`;
    return;
  }
  const variante = simCombinatii(cand, n);
  SIM.varianta = ((SIM.varianta % variante.length) + variante.length) % variante.length;
  const v = variante[SIM.varianta];
  out.innerHTML = simTicketHtml(v.sel, cota)
    + `<p class="sim-varianta">${tt("sim.gen.variant",
        "Varianta {k} din {total}, ordonate descrescător după șansa compusă. Selecțiile sunt piețele cu cea mai mare probabilitate calibrată din fiecare meci — o alegere mecanică, nu o recomandare.")
        .replace("{k}", SIM.varianta + 1).replace("{total}", variante.length)}</p>`
    + simCtaPro();
}

/* ---------- Modul secundar: construit manual ---------- */

function simCard(m) {
  const chips = Object.keys(SIM_MARKETS).map(market => {
    const p = m[`prob_${SIM_MARKET_FIELDS[market] || market}`];
    if (!Number.isFinite(p)) return "";
    const title = esc(simMarketLabel(market)).replace(/"/g, "&quot;");
    const selected = SIM.sel.get(String(m.fixture_id))?.market === market;
    return `<button type="button" class="sim-chip${selected ? " on" : ""}" aria-pressed="${selected}" data-fix="${m.fixture_id}" data-key="${market}"
         data-p="${p}" title="${title}">
         ${esc(simMarketLabel(market, true))} <span class="sim-chip-p">${simPct(p)}</span>
       </button>`;
  }).join("");
  return `<div class="sim-card" data-card="${m.fixture_id}">
    <div class="sim-card-head">
      <strong>${esc(m.home_team)}</strong> – <strong>${esc(m.away_team)}</strong>
      <span class="muted-xs">${esc(countryLabel(m.country))} · ${esc(m.league)} · ${matchWhen(m)}</span>
    </div>
    <div class="sim-chips">${chips}</div>
  </div>`;
}

function simUpdate() {
  const out = document.getElementById("sim-result");
  if (!out) return;
  const cota = simReadOdds("sim-odds");
  const sel = [...SIM.sel.values()];
  if (sel.length < 2) {
    out.innerHTML = `<p class="muted">${tt("sim.empty",
      "Alege cel puțin două selecții, din meciuri diferite, ca să vezi cum se compune șansa.")}</p>`;
    return;
  }
  out.innerHTML = simTicketHtml(sel, cota);
}

async function renderSimulator() {
  const ziRO = iso => { try { return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" }); } catch (e) { return String(iso || "").slice(0, 10); } };  // 24 oct 2026: ziua României (local, ca testele să poată rula funcția izolat)
  await i18nGata();
  const genEl = document.getElementById("sim-gen-result");
  const el = document.getElementById("sim-matches");
  if (!genEl && !el) return;

  const prediction = await loadPredictions();
  if (prediction.sameSession && !prediction.sameSession()) return renderSimulator();
  showPredictionSource(prediction);
  const { data, sursa } = prediction;
  if (!Array.isArray(data?.matches) || data.matches.length === 0) {
    const message = Array.isArray(data?.matches)
      ? tt("sim.nodata", "Fișierul de predicții nu conține meciuri publicate.")
      : tt("sim.load_error", "Predicțiile nu s-au putut încărca. Reîncarcă pagina.");
    const msg = `<p class="muted">${message}</p>`;
    if (genEl) genEl.innerHTML = msg;
    if (el) el.innerHTML = "";
    const manualResult = document.getElementById("sim-result");
    if (manualResult) manualResult.innerHTML = "";
    return;
  }

  const azi = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });   // 24 oct 2026: ziua României, nu UTC
  // 7 oct 2026: pentru MEMBRI setul complet n-are steagul `free` (0 lacăte) → simulatorul lua 0 meciuri și spunea „sub două
  // meciuri gratuite”. Membru = toate meciurile de azi (ora RO) cu probabilități; vizitator = cele 5 gratuite, ca înainte.
  const Mm = (typeof window !== "undefined") ? window.PoseidonMembers : null;
  const aziRO0 = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
  let free;
  if (Mm && Mm.MEMBERS_API && Mm.tier() && sursa === "membru") {
    free = data.matches.filter(m => !isLocked(m) && ziRO(m.match_date) === aziRO0 && m.prob_over_1_5 != null);
    if (free.length < 2) free = data.matches.filter(m => !isLocked(m) && ziRO(m.match_date) >= azi && m.prob_over_1_5 != null).slice(0, 60);
    free.sort((a, b) => (b.prob_over_1_5 || 0) - (a.prob_over_1_5 || 0)); free = free.slice(0, 12);   // cele mai sigure 40, ca lista manuală să rămână parcurgibilă
  } else {
    free = data.matches.filter(m => m.free && ziRO(m.match_date) >= azi);
    if (free.length < 2) free = data.matches.filter(m => m.free);   // pauze: iau tot ce e liber
  }
  const edition = ziRO(data.generated_at || azi + "T12:00:00Z");
  if (SIM.edition !== edition) SIM.sel.clear();
  SIM.edition = edition;
  SIM.free = free;
  const available = new Map(free.map(m => [String(m.fixture_id), m]));
  for (const [id, pick] of SIM.sel) {
    const m = available.get(id);
    const prob = m?.[`prob_${SIM_MARKET_FIELDS[pick.market] || pick.market}`];
    if (Number.isFinite(prob)) SIM.sel.set(id, { ...pick, prob, meci: simNume(m) });
    else SIM.sel.delete(id);
  }
  // 2 oct 2026 — „toate cele {n} meciuri ale zilei” = doar ziua curentă (ora României), nu fereastra de 7 zile
  const aziRO = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
  SIM.nTotal = data.matches.filter(m => ziRO(m.match_date) === aziRO).length || data.matches.length;

  if (free.length < 2) {
    const msg = `<p class="muted">${tt("sim.few", "Azi sunt sub două meciuri publicate gratuit, deci n-avem ce combina — se întâmplă în pauzele competiționale. Explicația de mai jos rămâne valabilă, iar meciurile revin odată cu etapele.")}</p>`;
    if (genEl) genEl.innerHTML = msg + simCtaPro();
    if (el) el.innerHTML = "";
    const r = document.getElementById("sim-result");
    if (r) r.innerHTML = "";
    return;
  }

  // Butoanele „câte selecții" — doar valorile posibile cu meciurile de azi.
  const pick = document.getElementById("sim-gen-count");
  if (pick) {
    const maxN = Math.min(free.length, 10);   // 7 oct 2026: cel mult 10 selecții pe bilet; butoanele nu mai ies din ecran
    SIM.nGen = Math.min(SIM.nGen, maxN);
    pick.innerHTML = Array.from({ length: maxN - 1 }, (_, i) => i + 2)
      .map(n => `<button type="button" class="sim-n ${n === SIM.nGen ? "on" : ""}" data-n="${n}">${n}</button>`)
      .join("");
    simBind(pick, "click", e => {
      const b = e.target.closest(".sim-n");
      if (!b) return;
      SIM.nGen = parseInt(b.dataset.n, 10);
      SIM.varianta = 0;
      pick.querySelectorAll(".sim-n").forEach(x => x.classList.toggle("on", x === b));
      simGenereaza();
    });
  }
  const btn = document.getElementById("sim-gen-btn");
  simBind(btn, "click", () => { SIM.varianta += 1; simGenereaza(); });
  const gOdds = document.getElementById("sim-gen-odds");
  simBind(gOdds, "input", simGenereaza);
  simGenereaza();

  // Modul manual
  if (el) {
    el.innerHTML = free.map(simCard).join("");
    simBind(el, "click", e => {
      const chip = e.target.closest(".sim-chip");
      if (!chip) return;
      const fix = chip.dataset.fix;
      const activ = chip.classList.contains("on");
      // Max o selecție per meci: două rezultate din același meci s-ar exclude
      // reciproc, iar produsul lor ar fi o cifră fără sens.
      el.querySelectorAll(`.sim-chip[data-fix="${fix}"]`).forEach(c => {
        c.classList.remove("on");
        c.setAttribute("aria-pressed", "false");
      });
      if (activ) {
        SIM.sel.delete(fix);
      } else {
        chip.classList.add("on");
        chip.setAttribute("aria-pressed", "true");
        SIM.sel.set(fix, {
          market: chip.dataset.key,
          prob: parseFloat(chip.dataset.p),
          meci: simNume(SIM.free.find(m => String(m.fixture_id) === fix)),
        });
      }
      simUpdate();
    });
    const odds = document.getElementById("sim-odds");
    simBind(odds, "input", simUpdate);
    simUpdate();
  }
}

/* ============== INDEX (predicții) ============== */
let INDEX_CERERE = 0;
let catalogEdition = null, catalogManualDay = false;
async function renderIndex() {
  const request = ++INDEX_CERERE;
  const isCurrent = () => request === INDEX_CERERE;
  const formatDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" });
  const visitor = typeof window!=="undefined" && document.querySelector?.("[data-match-catalog]") ? window.PoseidonVisitor : null;
  const published = visitor ? visitor.publishedPredictions?.() || await visitor.loadPublicPredictions() : undefined;
  if (!isCurrent()) return false;
  const edition = visitor?.editionDay?.();
  const aziRO = edition || formatDay.format(new Date());
  // F3 — încarc și calibration.json pt eligibilitatea per piață (badge data-driven).
  // Fallback grațios: dacă lipsește, MARKET_CERT={} → marketState cade pe PROMOTED (ca înainte).
  let [prediction, calib] = await Promise.all([
    visitor && !edition ? {sursa:"public",data:null} : loadPredictions(isCurrent, edition, published), fetchJSON(CALIB_URL)
  ]);
  await i18nGata();
  if (!isCurrent()) return false;
  const scData = await fetchJSON(SCORECARD_URL);
  if (!isCurrent()) return false;
  if (prediction.sameSession && !prediction.sameSession()) return renderIndex();

  if (edition && prediction.data?.generated_at !== published?.generated_at) prediction={sursa:"public",data:published};
  showPredictionSource(prediction);
  const { data, sursa } = prediction;
  const guest = sursa === "web-free";
  const member = sursa === "membru" || guest;
  if (calib && calib.market_cert) MARKET_CERT = calib.market_cert;
  if (scData && scData.markets) scData.markets.forEach(c => { SCORECARD[c.key] = c; });
  if (typeof window !== "undefined") window.PoseidonDossier?.setPredictions(member ? data : null, guest ? aziRO : null);
  if (!data || !data.matches) {
    document.getElementById("matches").innerHTML =
      `<p class="muted">${tt("match.loading", "Datele se încarcă... Dacă persistă, predicțiile zilei nu sunt încă publicate.")}</p>`;
    return true;
  }
  const matches = data.matches;

  // Populate filters
  const byDay = new Map();
  for (const match of matches) {
    const timestamp = Date.parse(match.match_date);
    if (!Number.isFinite(timestamp)) continue;
    const day = formatDay.format(timestamp);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(match);
  }
  const days = [...byDay.keys()].sort();
  const competitions = globalThis.PoseidonDashboard?.competitionChoices(matches, _loc());
  const leagueOptions = new Map((competitions || []).map(option => [option.value,option]));
  const leagues = competitions ? [...leagueOptions.keys()] : [...new Set(matches.map(m => m.league))].sort();
  const countries = [...new Set(matches.map(m => m.country))].sort();
  const selDay = document.getElementById("filter-day");
  const selLeague = document.getElementById("filter-league");
  const selCountry = document.getElementById("filter-country");
  const selMarket = document.getElementById("filter-market");
  const selMinProb = document.getElementById("filter-minprob");
  const selSort = document.getElementById("filter-sort");
  const chkCalib = document.getElementById("filter-calibrated-only");
  const chkCalibMk = document.getElementById("filter-calibrated-markets");
  if (guest) {
    selMinProb.value = "0";
    for (const option of Array.from(selDay.options)) {
      if (option.value && !byDay.has(option.value)) option.remove();
    }
  }
  const editionChanged=edition && catalogEdition && catalogEdition!==edition;
  const previousDay=selDay.value;
  const setInitialDay = selDay.options.length === 1 && !previousDay && byDay.has(aziRO);
  const followEdition = editionChanged && (!catalogManualDay || previousDay && !byDay.has(previousDay));
  catalogEdition=edition;
  [[selDay, days], [selLeague, leagues], [selCountry, countries]].forEach(([select, values]) => {
    if (editionChanged) {
      const currentOptions=new Set(values);
      for (const option of Array.from(select.options)) {
        if (option.value && !currentOptions.has(option.value)) option.remove();
      }
    } else if (select === selLeague && competitions) {
      for (const option of Array.from(select.options)) {
        if (option.value && !leagueOptions.has(option.value)) option.remove();
      }
    }
    const existing = new Map(Array.from(select.options, option => [option.value, option]));
    for (const value of values) {
      const option = existing.get(value);
      const label = select === selCountry ? countryLabel(value) : select === selLeague ? leagueOptions.get(value)?.label || value : value;
      if (!option) select.add(new Option(label, value));
      else if (select === selCountry || select === selLeague) option.text = label;
    }
  });

  if (setInitialDay || followEdition) {
    selDay.value=aziRO;
    catalogManualDay=false;
  }

  // Pe baza calibrată (afișată). Returnează valoarea pentru piața selectată.
  function probForMarket(m, mk) {
    if (mk === "over_1_5")    return m.prob_over_1_5;
    if (mk === "over_2_5")    return m.prob_over_2_5;
    if (mk === "over_3_5")    return m.prob_over_3_5;
    if (mk === "btts")        return m.prob_btts;
    if (mk === "ht_over_0_5") return m.prob_ht_over_0_5;
    if (mk === "ht_over_1_5") return m.prob_ht_over_1_5;
    if (mk === "1x2")         return Math.max(m.prob_home || 0, m.prob_away || 0);
    if (mk === "dc_1x")       return m.prob_1x;
    if (mk === "dc_x2")       return m.prob_x2;
    if (mk === "dc_12")       return m.prob_12;
    if (mk === "under_2_5")   return m.prob_over_2_5 != null ? 1 - m.prob_over_2_5 : null;
    if (mk === "under_3_5")   return m.prob_over_3_5 != null ? 1 - m.prob_over_3_5 : null;
    // Toate piețele: cea mai mare prob găsită
    return Math.max(
      m.prob_over_1_5 || 0, m.prob_over_2_5 || 0, m.prob_over_3_5 || 0,
      m.prob_btts || 0, m.prob_ht_over_0_5 || 0, m.prob_ht_over_1_5 || 0,
      m.prob_home || 0, m.prob_away || 0
    );
  }

  const lockedAllDays = matches.filter(isLocked).length;
  const lockedToday = (byDay.get(aziRO) || []).filter(isLocked).length;
  const publicDossiers = !member && typeof window !== "undefined"
    ? window.PoseidonDossier?.publicFixtureIds?.(data) : null;

  function update() {
    if (guest && !prediction.sameSession()) { endWebOffer(); return; }
    const fd = selDay.value;
    const competition = leagueOptions.get(selLeague.value);
    const fl = competition?.league || selLeague.value;
    const fc = selCountry.value;
    const fmk = selMarket.value;
    const fmin = parseFloat(selMinProb.value) || 0;
    const calibOnly = chkCalib.checked;
    const dayMatches = fd ? byDay.get(fd) || [] : matches;
    const filtered = dayMatches.filter(m => {
      if (fl && m.league !== fl) return false;
      if (competition && (m.country || '') !== competition.country) return false;
      if (fc && m.country !== fc) return false;
      if (calibOnly && !m.calibrated) return false;
      // Meciul blocat nu are cifre, deci nu poate fi filtrat pe piață sau pe prag.
      // Îl lăsăm să treacă: e catalogul a ceea ce modelul a calculat, nu o afirmație.
      if (fmin > 0 && !isLocked(m)) {
        const p = probForMarket(m, fmk);
        if (p == null || p < fmin) return false;
      }
      return true;
    });
    const deschise = filtered.filter(m => !isLocked(m));
    const blocate = filtered.filter(isLocked);

    const sortMode = selSort.value;
    if (sortMode === "prob_desc") {
      deschise.sort((a, b) => probForMarket(b, fmk) - probForMarket(a, fmk));
    } else if (sortMode === "league") {
      deschise.sort((a, b) => (a.league || "").localeCompare(b.league || "") || a.match_date.localeCompare(b.match_date));
    } else {
      deschise.sort((a, b) => a.match_date.localeCompare(b.match_date));
    }
    // Blocatele merg mereu cronologic: n-avem după ce altceva să le ordonăm onest.
    blocate.sort((a, b) => a.match_date.localeCompare(b.match_date));

    const shown = member ? filtered.length : deschise.length + Math.min(blocate.length, LOCKED_PREVIEW);
    document.getElementById("match-count").textContent = tt("match.count", "{shown} meciuri afișate (din {total} totale).")
      .replace("{shown}", shown).replace("{total}", dayMatches.length);

    const matchesEl = document.getElementById("matches");
    matchesEl.classList.toggle("only-calibrated-markets", !!(chkCalibMk && chkCalibMk.checked));

    // 6 oct 2026 — banda Pro deasupra primului meci (doar pentru nemembri); blocul mare rămâne după cele 5 gratuite. 20 oct 2026: fără probă gratuită (decizia Andreei); clasa „trial-banner” rămâne, pentru CSS și evenimentul GoatCounter.
    let html = blocate.length && !member
      ? `<a href="#abonament" class="trial-banner">${tt("trial.banner", "Analize Pro pentru meciurile selectate")}</a>`
      : "";
    // Citim starea după așteptarea datelor, ca să preluăm și clicurile făcute între timp.
    const openReport = matchesEl.querySelector(".match-report.open[data-fid]:not([data-fid=''])");
    const openFixture = openReport?.dataset.fid;
    const openTab = openReport?.querySelector('[data-report-tab][aria-selected="true"]')?.dataset.reportTab;
    html += deschise.map(m => renderMatch(m, fmk, member,
      String(m.fixture_id) === openFixture ? openTab ?? matchReportTab(fmk) : null,
      publicDossiers?.has(m.fixture_id))).join("");
    if (member) {
      html += blocate.map(m => renderLockedMatch(m, true)).join("");
    } else if (blocate.length) {
      html += renderUnlockCta(lockedAllDays, lockedToday);
      html += blocate.slice(0, LOCKED_PREVIEW).map(m => renderLockedMatch(m)).join("");
      if (blocate.length > LOCKED_PREVIEW) {
        html += `<p class="locked-more muted">` + tt("freemium.more", "… și încă {n} meciuri analizate, nelistate aici.").replace("{n}", nUnits(blocate.length - LOCKED_PREVIEW)) + `</p>`;
      }
    }
    matchesEl.innerHTML = html;
  }

  [selDay, selLeague, selCountry, selMarket, selMinProb, selSort, chkCalib, chkCalibMk].filter(Boolean).forEach(control => {
    control.onchange = () => {if (control===selDay) catalogManualDay=true;update();};
  });
  document.getElementById("filter-reset").onclick = () => {
    selDay.value = ""; catalogManualDay=true; selLeague.value = ""; selCountry.value = "";
    selMarket.value = ""; selMinProb.value = "0.70"; selSort.value = "time";
    chkCalib.checked = false;
    if (chkCalibMk) chkCalibMk.checked = false;
    update();
  };
  update();
  if (typeof window !== "undefined") window.PoseidonVisitor?.resumeBasicMatch?.(sursa === "membru" ? data : null);
  return true;
}

let webOfferTimer;
function checkWebOffer() {
  if (!window.PoseidonMembers?.webFreeDay?.()) endWebOffer();
}

function endWebOffer() {
  const banner = document.getElementById("web-free-banner");
  if (!banner || banner.hidden) return;
  banner.hidden = true;
  clearTimeout(webOfferTimer);
  document.body.classList.remove("web-free-offer");
  ++PRO_CERERE;
  PRO_MECI = PRO_ZI = null;
  document.getElementById("pro-analize").replaceChildren();
  document.getElementById("home-nav-analyses").href = "analize/index.html";
  document.getElementById("home-nav-analyses-archive").hidden = true;
  window.PoseidonDossier?.expireWebFree?.();
  if (PRED_SURSA === "web-free") {
    document.getElementById("matches").replaceChildren();
    document.getElementById("match-count").textContent = "";
    document.getElementById("filter-minprob").value = "0.70";
    const days = document.getElementById("filter-day");
    for (const option of Array.from(days.options)) if (option.value) option.remove();
  }
  renderHome();
}

async function renderHome() {
  const M = window.PoseidonMembers;
  const banner = document.getElementById("web-free-banner");
  if (banner && M?.webFreeDay?.()) {
    banner.hidden = false;
    document.body.classList.add("web-free-offer");
    if (webOfferTimer === undefined) {
      webOfferTimer = setTimeout(endWebOffer, Math.max(0, M.webFreeEnd - Date.now()));
      window.addEventListener("pageshow", checkWebOffer);
      document.addEventListener("visibilitychange", checkWebOffer);
      window.addEventListener("storage", checkWebOffer);
    }
  }
  if (await renderIndex()) await renderProAnalize();
}

function pickBadge(name, prob, stars = 0) {
  if (prob == null) return "";
  const cls = prob >= 0.80 ? "pick-elite" : prob >= 0.70 ? "pick-strong" : "pick-good";
  const st = stars > 0 ? `<span class="skill-dots" aria-hidden="true">${"●".repeat(stars)}</span>` : "";
  const tip = tt("match.pick.tip", "{name}: {prob} · skill {stars}/3 (lift peste base-rate, backtest OOS). Informativ — nu recomandare.").replace("{name}", name).replace("{prob}", fmtPct(prob)).replace("{stars}", stars);
  return `<span class="pick-badge ${cls}" title="${tip}">${name} <b>${fmtPct(prob)}</b>${st}</span>`;
}

function rawNote(raw, cal) {
  if (raw == null || Math.abs(raw - cal) < 0.03) return "";
  return `<span class="raw-note">${tt("match.raw", "brut")} ${fmtPct(raw)}</span>`;
}

/* ============== Marcaj onestitate per piață (F3 — eligibilitate empirică + veto editorial) ==============
   Stratul 1 — ELIGIBILITATE (empiric, din calibration.json.market_cert): o piață e eligibilă dacă
     ≥ pragul (70%, în calibration.json) din ligi (N≥80) au |bias_rel|≤10% pe backtest post-Platt.
     Front-end citește flag-ul `eligible` — NU recalculează; dacă pragul se schimbă în pipeline, badge-ul
     urmează automat (V4). Fallback la PROMOTED dacă calibration.json lipsește.
   Stratul 2 — VETO EDITORIAL: badge ✓ DOAR dacă eligibilă ȘI în PROMOTED_MARKETS.
   3 stări: "certified" (eligibil+promovat) / "eligible" (≥prag, nepromovat) / "below" (<prag).
   ONEST: ⚠️ pe o piață care ARE calibrare = "sub pragul de certificare", NU "fără calibrare".
   (i18n: textele dinamice cu % rămân RO; cheile statice pot fi traduse ulterior.) */
const PROMOTED_MARKETS = ["O1.5", "HT O0.5"];   // veto editorial peste eligibilitate
const LABEL_MKEY = {                             // label din card → cheie din market_cert
  "O1.5": "over_1_5", "O2.5": "over_2_5", "O3.5": "over_3_5",
  "BTTS": "btts", "HT O0.5": "ht_over_0_5", "HT O1.5": "ht_over_1_5",
};
let MARKET_CERT = {};   // populat din calibration.json în renderIndex; {} → fallback pe PROMOTED

function marketState(label) {
  const key = LABEL_MKEY[label];
  if (!key) return "raw";                        // 1X2, 1H/XH/2H, HT BTTS — output brut (fără Platt)
  const c = MARKET_CERT[key];
  const eligible = c ? !!c.eligible : PROMOTED_MARKETS.includes(label);  // fallback fără calib
  const promoted = PROMOTED_MARKETS.includes(label);
  if (eligible && promoted) return "certified";
  if (eligible && !promoted) return "eligible";
  return "below";
}

function warnTipText(kind, pct) {
  if (kind === "raw")
    return tt("market.warn.raw", "Probabilitate brută a modelului, fără re-mapare empirică.");
  if (kind === "eligible")
    return pct != null
      ? tt("market.warn.eligible.pct", "Calibrare validată empiric ({pct}% din ligi în ±10%), dar nepromovată editorial.").replace("{pct}", pct)
      : tt("market.warn.eligible", "Calibrare validată empiric (ligi în ±10%), dar nepromovată editorial.");
  return pct != null
    ? tt("market.warn.below.pct", "Calibrată empiric, dar sub pragul de certificare per-ligă ({pct}% din ligi în ±10%, prag 70%). Poate fi mai puțin fiabilă pe unele ligi.").replace("{pct}", pct)
    : tt("market.warn.below", "Calibrată empiric, dar sub pragul de certificare per-ligă. Poate fi mai puțin fiabilă pe unele ligi.");
}

function warnMark(kind, pct) {
  const tip = warnTipText(kind, pct);
  return `<button type="button" class="market-warn" data-tip="${tip}" title="${tip}" aria-label="${tip}">i</button>`;
}

// Marcaj per piață calibrabilă, derivat din market_cert (3 stări). Certified → fără marcaj (curat).
function marketCertMark(label) {
  const st = marketState(label);
  if (st === "certified") return "";
  const c = MARKET_CERT[LABEL_MKEY[label]];
  return warnMark(st, c ? c.pct_leagues_good : null);
}

// 🆕 29 iun — marcaj de SKILL per piață din scorecard (stele = lift OOS peste base-rate).
// PICK → stele + hit; restul → nimic (afișat calibrat, dar fără pretenție de pick).
function skillMark(key, prob) {
  const c = SCORECARD[key];
  if (!c || c.tier !== "PICK" || !c.skill_stars) return "";
  if (prob == null || prob < c.threshold) return "";   // stele DOAR când piața e pick pe ACEST meci
  const hit = c.hit_at_threshold != null ? fmtPct(c.hit_at_threshold) : "—";
  const tip = tt("match.skill.tip", "Skill {stars}/3 (lift +{lift}pp peste base-rate). Hit istoric OOS: {hit}.").replace("{stars}", c.skill_stars).replace("{lift}", c.lift_pp).replace("{hit}", hit);
  return `<span class="skill-stars" title="${tip}" aria-label="${tip}">${"●".repeat(c.skill_stars)}</span>`;
}

/* Popover singleton — tap pe ⚠️ deschide explicația, tap în afară o închide. */
function ensureWarnPopover() {
  let pop = document.getElementById("warn-popover");
  if (!pop) {
    pop = document.createElement("div");
    pop.id = "warn-popover";
    pop.setAttribute("role", "tooltip");
    pop.style.display = "none";
    document.body.appendChild(pop);
  }
  return pop;
}

let _warnOpenFor = null;
function closeWarnPopover() {
  const trigger = _warnOpenFor;
  if (trigger) {
    document.getElementById("warn-popover").style.display = "none";
    _warnOpenFor = null;
  }
  return trigger;
}
document.addEventListener("click", e => {
  const btn = e.target.closest(".market-warn");
  if (btn) {
    e.preventDefault();
    if (_warnOpenFor === btn) {
      closeWarnPopover();
      return;
    }
    const pop = ensureWarnPopover();
    pop.textContent = btn.getAttribute("data-tip") || "";
    pop.style.display = "block";
    const r = btn.getBoundingClientRect();
    const popW = Math.min(280, window.innerWidth - 24);
    pop.style.maxWidth = popW + "px";
    let left = r.left + window.scrollX + r.width / 2 - popW / 2;
    left = Math.max(12, Math.min(left, window.scrollX + window.innerWidth - popW - 12));
    pop.style.left = left + "px";
    pop.style.top = (r.bottom + window.scrollY + 6) + "px";
    _warnOpenFor = btn;
  } else if (!e.target.closest("#warn-popover")) {
    closeWarnPopover();
  }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || e.defaultPrevented) return;
  const trigger = closeWarnPopover();
  if (!trigger) return;
  e.preventDefault();
  if (trigger.isConnected) trigger.focus({ preventScroll: true });
});

function xgBar(xgH, xgA) {
  const total = xgH + xgA;
  if (!total) return "";
  const hPct = (xgH / total) * 100;
  return `<div class="xg-bar">
    <div class="xg-bar-h" style="width:${hPct}%"></div>
    <div class="xg-bar-a" style="width:${100 - hPct}%"></div>
    <div class="xg-bar-labels">
      <span>${fmtNum(xgH)}</span><span>${fmtNum(xgA)}</span>
    </div>
  </div>`;
}

// 10 iun 2026 — Mapping filter market → label din card (pentru highlight piață filtrată).
// 1x2 = highlight pe TOATE 3 (1, X, 2) fiindcă filtrul prinde oricare.
const MARKET_FILTER_TO_LABEL = {
  over_1_5: ["O1.5"],
  over_2_5: ["O2.5"],
  over_3_5: ["O3.5"],
  under_2_5: ["U2.5"],
  under_3_5: ["U3.5"],
  btts: ["BTTS"],
  ht_over_0_5: ["HT O0.5"],
  ht_over_1_5: ["HT O1.5"],
  "1x2": ["1", "X", "2"],
  dc_1x: ["1X"],
  dc_x2: ["X2"],
  dc_12: ["12"],
};
function isFilteredMarket(label, filterMarket) {
  const targets = MARKET_FILTER_TO_LABEL[filterMarket];
  return targets ? targets.includes(label) : false;
}

// 17 Nov 2026 — approved match report. Presentation only; no probability recalculation.
const MATCH_REPORT_COPY = {
  ro: ["Prezentare", "Goluri", "Prima repriză", "Analiza meciului", "Rezultat final", "Egal", "Goluri așteptate", "Estimarea modelului", "Scor individual probabil", "Dublă șansă", "Ambele marchează", "Peste", "Sub", "Goluri la pauză", "Rezultat la pauză", "Date indisponibile", "Probabilități estimate, nu rezultate garantate. 90 de minute, inclusiv timpul adițional.", "xG model, nu xG calculat din șuturi.", "Date & calibrare"],
  en: ["Overview", "Goals", "First half", "Match analysis", "Match result", "Draw", "Expected goals", "Model estimate", "Most likely individual score", "Double chance", "Both teams to score", "Over", "Under", "First-half goals", "Half-time result", "Data unavailable", "Estimated probabilities, not guaranteed outcomes. 90 minutes, including stoppage time.", "Model expected goals, not shot-based xG.", "Data & calibration"],
  es: ["Resumen", "Goles", "Primera parte", "Análisis del partido", "Resultado final", "Empate", "Goles esperados", "Estimación del modelo", "Marcador individual más probable", "Doble oportunidad", "Ambos marcan", "Más de", "Menos de", "Goles en la primera parte", "Resultado al descanso", "Datos no disponibles", "Probabilidades estimadas, no resultados garantizados. 90 minutos, incluido el descuento.", "Goles esperados del modelo, no xG basado en tiros.", "Datos y calibración"],
  it: ["Panoramica", "Gol", "Primo tempo", "Analisi della partita", "Risultato finale", "Pareggio", "Gol attesi", "Stima del modello", "Singolo risultato più probabile", "Doppia chance", "Entrambe a segno", "Over", "Under", "Gol nel primo tempo", "Risultato all’intervallo", "Dati non disponibili", "Probabilità stimate, non risultati garantiti. 90 minuti, recupero incluso.", "Gol attesi dal modello, non xG basato sui tiri.", "Dati e calibrazione"],
  fr: ["Vue d’ensemble", "Buts", "Première période", "Analyse du match", "Résultat final", "Nul", "Buts attendus", "Estimation du modèle", "Score individuel le plus probable", "Double chance", "Les deux équipes marquent", "Plus de", "Moins de", "Buts en première période", "Résultat à la pause", "Données indisponibles", "Probabilités estimées, sans résultat garanti. 90 minutes, temps additionnel inclus.", "Buts attendus du modèle, pas des xG calculés à partir des tirs.", "Données et calibration"],
  id: ["Ringkasan", "Gol", "Babak pertama", "Analisis pertandingan", "Hasil akhir", "Seri", "Gol yang diharapkan", "Estimasi model", "Skor tunggal paling mungkin", "Peluang ganda", "Kedua tim mencetak gol", "Lebih dari", "Kurang dari", "Gol babak pertama", "Hasil babak pertama", "Data tidak tersedia", "Estimasi probabilitas, bukan jaminan hasil. 90 menit termasuk tambahan waktu.", "Gol yang diharapkan model, bukan xG berdasarkan tembakan.", "Data dan kalibrasi"]
};
let matchReportSequence = 0;
function matchReportTab(filterMarket) {
  if (filterMarket.startsWith("ht_")) return "half";
  return /^(over_|under_|btts)/.test(filterMarket) ? "goals" : "overview";
}
function validMatchProbability(value) { return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1; }
function matchReportComplement(value) { return validMatchProbability(value) ? 1 - value : null; }
function matchReportProbability(value) { return validMatchProbability(value) ? fmtPct(value) : "—"; }
function matchReportMeter(value) {
  return validMatchProbability(value) ? `<div class="report-meter" aria-hidden="true"><span style="width:${value * 100}%"></span></div>` : "";
}
function selectMatchReportTab(button) {
  const report = button.closest(".match-report");
  if (!report) return;
  report.querySelectorAll(".report-tabs [role=tab]").forEach(tab => {
    const selected = tab === button;
    tab.setAttribute("aria-selected", String(selected));
    tab.setAttribute("tabindex", selected ? "0" : "-1");
    report.querySelectorAll(".report-panel").forEach(panel => {
      if (panel.id === tab.getAttribute("aria-controls")) panel.hidden = !selected;
    });
  });
}
if (typeof document !== "undefined") {
  document.addEventListener("click", ev => {
    const tab = ev.target.closest && ev.target.closest(".report-tabs [role=tab]");
    if (tab) selectMatchReportTab(tab);
  });
  document.addEventListener("keydown", ev => {
    const tab = ev.target.closest && ev.target.closest(".report-tabs [role=tab]");
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
    ev.preventDefault();
    const tabs = Array.from(tab.parentElement.querySelectorAll("[role=tab]"));
    const next = ev.key === "Home" ? tabs[0] : ev.key === "End" ? tabs[tabs.length - 1] : tabs[(tabs.indexOf(tab) + (ev.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    selectMatchReportTab(next); next.focus();
  });
}
function renderMatch(m, filterMarket = "", member = false, openTab = null, offerPublicDossier = false) {
  if (isLocked(m)) return renderLockedMatch(m, member);
  const c = MATCH_REPORT_COPY[LANG] || MATCH_REPORT_COPY.en;
  const id = `match-report-${++matchReportSequence}`;
  const active = openTab ?? matchReportTab(filterMarket);
  const calibTag = m.calibrated
    ? `<span class="ok-tag">${tt("match.calibrated", "calibrată")}</span>`
    : `<span class="warn-tag">${tt("match.uncalibrated", "ligă necalibrată")}</span>`;
  const prob = matchReportProbability;
  const number = value => typeof value === "number" && Number.isFinite(value) ? fmtNum(value) : "—";
  const score = (h, a) => Number.isInteger(h) && h >= 0 && Number.isInteger(a) && a >= 0 ? `${h}–${a}` : "—";
  const row = (label, value, key, extra = "") => `<div class="report-market market ${isFilteredMarket(key, filterMarket) ? "market-filtered" : ""}" data-market="${key}"><div class="report-market-line"><span class="label">${esc(label)}</span><strong class="val">${prob(value)}</strong></div>${matchReportMeter(value)}${extra}</div>`;
  const result = (values, labels, keys) => `<div class="report-results">${values.map((v, i) => `<div class="report-result market ${isFilteredMarket(keys[i], filterMarket) ? "market-filtered" : ""}"><span class="label">${esc(labels[i])}</span><strong class="val">${prob(v)}</strong>${keys[i].endsWith("H") ? warnMark("raw") : ""}</div>`).join("")}</div>${values.every(validMatchProbability) ? `<div class="report-split" aria-hidden="true">${values.map(v => `<span style="flex:${v}"></span>`).join("")}</div>` : ""}`;
  const tabs = ["overview", "goals", "half"].map((name, i) => `<button type="button" role="tab" data-report-tab="${name}" id="${id}-${name}" aria-controls="${id}-${name}-panel" aria-selected="${name === active}" tabindex="${name === active ? 0 : -1}">${esc(c[i])}</button>`).join("");
  const panel = name => `class="report-panel" id="${id}-${name}-panel" role="tabpanel" aria-labelledby="${id}-${name}"${active === name ? "" : " hidden"}`;
  const freeTag = m.free ? `<span class="free-tag">${tt("freemium.tag", "GRATUIT AZI")}</span>` : "";
  const xgValid = [m.xg_home, m.xg_away].every(v => typeof v === "number" && Number.isFinite(v) && v >= 0);
  const htBtts = m.prob_ht_btts;
  const dossier = typeof window !== "undefined" ? window.PoseidonDossier?.button(m, offerPublicDossier) || "" : "";
  return `<div class="match match-report ${m.calibrated ? "" : "uncalibrated"} ${m.free ? "match-free" : ""}${openTab === null ? "" : " open"}" data-fid="${Number.isSafeInteger(m.fixture_id) ? m.fixture_id : ""}">
    <div class="report-summary"><div class="match-header" role="button" tabindex="0" aria-expanded="${openTab !== null}" aria-controls="${id}-body">
      <div class="match-title"><div class="match-teams"><span class="team home">${esc(m.home_team)}</span><span class="vs">vs</span><span class="team away">${esc(m.away_team)}</span></div><div class="match-meta"><span class="liga">${esc(countryLabel(m.country))} · ${esc(m.league)}</span><span class="when">${matchWhen(m)}</span>${calibTag}${freeTag}</div></div><span class="match-chev" aria-hidden="true"></span>
    </div>${dossier ? `<div class="match-dossier-action">${dossier}</div>` : ""}</div><div class="match-body" id="${id}-body">
    <nav class="report-tabs" role="tablist" aria-label="${esc(c[3])}">${tabs}</nav>
    <section ${panel("overview")}><div class="report-overview-grid"><div class="report-overview-result"><div class="report-heading"><h3>${esc(c[4])}</h3><span>${tt("match.phase.ft", "Final · 90 min")}</span></div>
    ${result([m.prob_home, m.prob_draw, m.prob_away], [m.home_team, c[5], m.away_team], ["1", "X", "2"])}</div>
    <div class="report-section report-overview-xg"><div class="report-heading"><h3>${esc(c[6])}</h3><span>${esc(c[7])}</span></div><div class="report-xg"><strong>${number(m.xg_home)}<small>${esc(m.home_team)}</small></strong><strong>${number(m.xg_away)}<small>${esc(m.away_team)}</small></strong></div>${xgValid ? xgBar(m.xg_home, m.xg_away) : ""}<p class="report-note">${esc(c[17])}</p><div class="report-score"><strong>${score(m.top_score_h, m.top_score_a)}</strong><div>${esc(c[8])}<small>${prob(m.top_score_prob)}</small></div></div></div></div>
    <div class="report-section"><h3>${esc(c[9])}</h3><div class="report-dc">${row("1X", m.prob_1x, "1X", skillMark("dc_1x", m.prob_1x))}${row("X2", m.prob_x2, "X2", skillMark("dc_x2", m.prob_x2))}${row("12", m.prob_12, "12", skillMark("dc_12", m.prob_12))}</div></div></section>
    <section ${panel("goals")}><div class="report-heading"><h3>${esc(c[1])}</h3><span>${tt("match.phase.ft", "Final · 90 min")}</span></div>
    ${row(`${c[11]} 1.5`, m.prob_over_1_5, "O1.5", marketCertMark("O1.5"))}
    ${row(`${c[11]} 2.5`, m.prob_over_2_5, "O2.5", rawNote(m.prob_over_2_5_raw, m.prob_over_2_5) + marketCertMark("O2.5"))}
    ${row(`${c[11]} 3.5`, m.prob_over_3_5, "O3.5", rawNote(m.prob_over_3_5_raw, m.prob_over_3_5) + marketCertMark("O3.5"))}
    ${row(c[10], m.prob_btts, "BTTS", rawNote(m.prob_btts_raw, m.prob_btts) + marketCertMark("BTTS"))}
    ${row(`${c[12]} 2.5`, matchReportComplement(m.prob_over_2_5), "U2.5", skillMark("under_2_5", matchReportComplement(m.prob_over_2_5)))}
    ${row(`${c[12]} 3.5`, matchReportComplement(m.prob_over_3_5), "U3.5", skillMark("under_3_5", matchReportComplement(m.prob_over_3_5)))}
    </section><section ${panel("half")}><div class="report-heading"><h3>${esc(c[13])}</h3><span>${esc(c[7])}</span></div>
    ${row(`${c[11]} 0.5`, m.prob_ht_over_0_5, "HT O0.5", marketCertMark("HT O0.5"))}
    ${row(`${c[11]} 1.5`, m.prob_ht_over_1_5, "HT O1.5", marketCertMark("HT O1.5"))}
    ${row(c[10], htBtts, "HT BTTS", warnMark("raw"))}
    <div class="report-section"><h3>${esc(c[14])}</h3>${result([m.ht_prob_home, m.ht_prob_draw, m.ht_prob_away], [m.home_team, c[5], m.away_team], ["1H", "XH", "2H"])}<div class="report-score"><strong>${score(m.ht_top_score_h, m.ht_top_score_a)}</strong><div>${esc(c[8])}<small>${prob(m.ht_top_score_prob)}</small></div></div><p class="report-note">${esc(c[6])}: ${number(m.xg_home_ht)} – ${number(m.xg_away_ht)}</p></div>
    </section><footer class="report-foot"><span>${esc(c[18])} · ${calibTag}</span><p>${esc(c[16])}</p></footer>
    </div></div>`;
}

function esc(s) {
  return (s == null) ? "" : String(s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* ============== TRACK RECORD ============== */
function _numePiataBT(name) {
  return String(name || "").replace(" goluri", " " + tt("word.goals", "goluri")).replace("sub-set ligi top calibrate", tt("tr.bt.topsub", "sub-set ligi top calibrate"));
}
function _scopeBT(scope) {
  const n = (String(scope || "").match(/[\d.,]+/) || [""])[0];
  return (/^toate/i.test(String(scope || "")) ? tt("tr.bt.subset.all", "Sub-set: toate cele {n} meciuri.") : tt("tr.bt.subset.top", "Sub-set: {n} meciuri pe sub-set restrâns (calibrare strictă verificată).")).replace("{n}", n);
}
async function renderTrackRecord() {
  await i18nGata();
  const calib = await fetchJSON(CALIB_URL);
  if (!calib) {
    document.getElementById("calibration-tables").innerHTML =
      `<p class="muted">${tt("tr.bt.fallback", "Calibrarea backtest se publică după prima rulare completă.")}</p>`;
  } else {
    const meta = calib.meta || {};
    let html = `<p class="muted">${tt("tr.bt.sample", "Sample: <strong>{n}</strong> meciuri TEST 2026 (ratings înghețate la 31 dec 2025, train/test split strict, zero leakage).").replace("{n}", meta.n_total ? new Intl.NumberFormat(_loc()).format(meta.n_total) : "—")}</p>`;
    for (const market of (calib.markets || [])) {
      html += `<div class="calibration-card" tabindex="0">
        <h4>${_numePiataBT(market.name)}</h4>
        <p class="muted">${_scopeBT(market.scope)} ${tt("tr.bt.real", "Coloana „Real” = procent din meciuri unde evenimentul s-a întâmplat efectiv.")}</p>
        <table>
          <thead>
            <tr><th>${tt("tr.bt.th.bucket", "Interval prob.")}</th><th>N</th><th>${tt("tr.bt.th.real", "Real %")}</th><th>Wlo 95%</th><th>${tt("tr.bt.th.diff", "Diferență")}</th></tr>
          </thead>
          <tbody>
            ${market.buckets.map(b => `<tr>
              <td>${b.range}</td>
              <td>${b.n}${b.low_sample ? ` <span class="muted" title="${tt("tr.bt.lowsample.title", "sub 100 meciuri")}">${tt("tr.bt.lowsample", "sample mic")}</span>` : ''}</td>
              <td>${b.hit_pct.toFixed(1)}%</td>
              <td>${b.wlo_pct.toFixed(1)}%</td>
              <td style="color:${b.low_sample ? '#6b7280' : (Math.abs(b.diff_pp) <= 3 ? '#065f46' : '#991b1b')}">${b.low_sample ? "—" : (b.diff_pp >= 0 ? "+" : "") + b.diff_pp.toFixed(1) + "pp"}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
    }
    document.getElementById("calibration-tables").innerHTML = html;
  }

  // Leagues
  if (calib && calib.leagues) {
    const ok = calib.leagues.filter(l => l.calibrated);
    const bad = calib.leagues.filter(l => !l.calibrated);
    let html = `<div class="calibration-card" tabindex="0">
      <h4>${tt("tr.lg.ok.h", "Ligi calibrate ({n})").replace("{n}", ok.length)}</h4>
      <p class="muted">${tt("tr.lg.ok.p", "Bias între goluri prezise vs reale: ±10%.")}</p>
      <table><thead><tr><th>${tt("tr.lg.th.liga", "Țară / Ligă")}</th><th>N</th><th>Bias</th></tr></thead>
        <tbody>${ok.slice(0, 30).map(l => `<tr>
          <td>${esc(countryLabel(l.country))} / ${esc(l.league)}</td>
          <td>${l.n}</td>
          <td>${l.bias_pp >= 0 ? "+" : ""}${l.bias_pp.toFixed(1)}%</td>
        </tr>`).join("")}</tbody>
      </table>
      ${ok.length > 30 ? `<p class="muted">${tt("tr.lg.more", "… +{n} ligi").replace("{n}", ok.length - 30)}</p>` : ""}
    </div>

    <div class="calibration-card" tabindex="0">
      <h4>${tt("tr.lg.bad.h", "Ligi cu calibrare slabă ({n})").replace("{n}", bad.length)}</h4>
      <p class="muted">${tt("tr.lg.bad.p", "Bias mai mare de ±10% sau sample sub 80 — predicții afișate cu marker de rezervă pe pagina principală.")}</p>
      <table><thead><tr><th>${tt("tr.lg.th.liga", "Țară / Ligă")}</th><th>N</th><th>Bias</th></tr></thead>
        <tbody>${bad.slice(0, 30).map(l => `<tr>
          <td>${esc(countryLabel(l.country))} / ${esc(l.league)}</td>
          <td>${l.n}</td>
          <td>${l.bias_pp >= 0 ? "+" : ""}${l.bias_pp.toFixed(1)}%</td>
        </tr>`).join("")}</tbody>
      </table>
      ${bad.length > 30 ? `<p class="muted">${tt("tr.lg.more", "… +{n} ligi").replace("{n}", bad.length - 30)}</p>` : ""}
    </div>`;
    document.getElementById("leagues-tables").innerHTML = html;
  } else {
    document.getElementById("leagues-tables").innerHTML =
      `<p class="muted">${tt("tr.lg.fallback", "Tabelul per ligă se publică odată cu datele de calibrare — vezi secțiunea de mai sus.")}</p>`;
  }

  // Forward — date reale SAU empty state onest (niciodată loader infinit)
  const fwd = await fetchJSON(FORWARD_URL);
  const fwdHtml = (fwd && fwd.n_resolved > 0)
    ? `<div class="calibration-card" tabindex="0">
        <p class="muted" style="border-left:3px solid #b45309;padding-left:.6em">${tt("tr.fwd.p", "<strong>Calibrare live, out-of-sample</strong> — în acumulare din {data}.").replace("{data}", new Intl.DateTimeFormat(_loc(), { day: "numeric", month: "long", year: "numeric" }).format(new Date("2026-06-02T12:00:00Z")))}</p>
        ${fwd.calibration_note ? `<p class="muted" style="font-size:.82em">${tt("tr.fwd.calnote", esc(fwd.calibration_note))}</p>` : ""}
        <p class="muted" style="font-size:.82em">${tt("tr.fwd.note", "Notă: «tier» reflectă mărimea eșantionului + Wilson 95%, NU edge-ul peste baseline.")}</p>
        <p>${tt("tr.resolved.live", "Predicții rezolvate live: <strong>{n}</strong>").replace("{n}", fwd.n_resolved)}
        ${tt("tr.fwd.totals", "(din {t} totale, {p} în așteptare, {a} amânate).").replace("{t}", fwd.n_total).replace("{p}", fwd.n_pending).replace("{a}", fwd.n_not_played)}</p>
        ${(fwd.markets || []).map(m => `<div>
          <h4>${_numePiataBT(m.name)}</h4>
          <table><thead><tr><th>${tt("tr.bt.th.bucket", "Interval prob.")}</th><th>N</th><th>${tt("tr.bt.th.real", "Real %")}</th></tr></thead>
          <tbody>${m.buckets.map(b => `<tr>
            <td>${b.range}</td><td>${b.n}${b.low_sample ? ` <span class="muted">${tt("tr.bt.lowsample", "sample mic")}</span>` : ''}</td><td>${b.low_sample ? "—" : b.hit_pct.toFixed(1) + "%"}</td>
          </tr>`).join("")}</tbody></table>
        </div>`).join("")}
      </div>`
    : honestEmptyHtml(fwd ? (fwd.n_total || 0) : null);
  document.getElementById("forward-stats").innerHTML = fwdHtml;
}

if (document.getElementById("matches")) window.PoseidonHomeLayoutReady = renderHome();


/* ============== ISTORIC (pagina istoric.html) ============== */

let _histData = null;

function historyMarketLabel(name, key) {
  const byKey = {
    "1x2_home": "home", "1x2_draw": "draw", "1x2_away": "away",
    dc_1x: "dc_1x", dc_x2: "dc_x2", over_1_5: "over_1_5",
    over_2_5: "over_2_5", over_3_5: "over_3_5", under_3_5: "under_3_5", btts: "btts",
  };
  const byName = {
    "1 (Home)": "home", "X (Draw)": "draw", "2 (Away)": "away", "1X": "dc_1x", X2: "dc_x2",
    "Over 1.5": "over_1_5", "Over 2.5": "over_2_5", "Over 3.5": "over_3_5",
    "Under 3.5": "under_3_5", BTTS: "btts",
  };
  const label = (Object.hasOwn(byKey, key) && byKey[key]) || (Object.hasOwn(byName, name) && byName[name]);
  if (label === "over_3_5") return tt("audit.piata.over_3_5", name);
  return label ? tt(`mk.${label}`, name) : name;
}

function historyTierLabel(tier) {
  const keys = {
    "STRONG ROBUST": "strong_robust", ROBUST: "robust", PROMISING: "promising",
    "PRE-PROMISING": "pre_promising", NOISE: "noise", DROP: "drop",
  };
  return Object.hasOwn(keys, tier) ? tt(`tier.${keys[tier]}`, tier) : tier;
}

async function renderIstoric() {
  await i18nGata();
  const data = await fetchJSON(HISTORY_URL);
  const period = document.getElementById("istoric-recent-period");
  if (period) {
    const journal = data?.recent_journal;
    const dates = [journal?.from, journal?.to].map(day => /^\d{4}-\d{2}-\d{2}$/.test(day)
      ? new Date(day + "T12:00:00Z") : null);
    period.hidden = journal?.schema !== 1 || dates.some(date => !date || !Number.isFinite(+date)) || dates[0] > dates[1];
    if (!period.hidden) {
      const format = new Intl.DateTimeFormat(_loc(), {timeZone:"UTC", day:"numeric", month:"long", year:"numeric"});
      period.textContent = tt("istoric.recentPeriod", "Rezultate verificate din {period}.")
        .replace("{period}",format.formatRange(...dates));
    }
  }
  if (!data) {
    // history.json indisponibil — empty state onest pe AMBELE secțiuni
    // (înainte, #cumulat-stats rămânea blocat pe "Se încarcă..." pentru totdeauna).
    // Încerc forward.json pentru cifre concrete; dacă pică și el, mesaj static.
    await loadLiveStats();
    const frozen = LIVE_STATS && LIVE_STATS["fwd-frozen"] ? LIVE_STATS["fwd-frozen"] : null;
    document.getElementById("cumulat-stats").innerHTML = honestEmptyHtml(frozen);
    document.getElementById("days-list").innerHTML = honestEmptyHtml(frozen);
    return;
  }
  _histData = data;

  // Cumulat per piață
  const cumHtml = (data.cumulated_markets || []).length
    ? `<table class="cumulat-table">
        <thead><tr><th>${tt("arhiva.th.piata", "Piața")}</th><th>N</th>
        <th>${tt("istoric.th.win", "Reușite")}</th><th>${tt("istoric.th.loss", "Ratate")}</th>
        <th>${tt("proof.th.hit", "Acuratețe")}</th><th>${tt("proof.th.wlo", "Wilson jos")}</th>
        <th>${tt("istoric.th.base", "Rată de bază")}</th><th>${tt("istoric.th.lift", "Diferență")}</th><th>${tt("proof.th.tier", "Nivel")}</th></tr></thead>
        <tbody>${data.cumulated_markets.map(m => {
          const tierClass = m.tier === "STRONG ROBUST" ? "tier-elite"
            : m.tier === "ROBUST" ? "tier-strong"
            : m.tier === "PROMISING" ? "tier-good"
            : m.tier === "PRE-PROMISING" ? "tier-mid"
            : m.tier === "DROP" ? "tier-drop"
            : "tier-noise";
          return `<tr>
            <td><strong>${esc(historyMarketLabel(m.name, m.key))}</strong></td>
            <td>${m.n.toLocaleString(_loc())}</td>
            <td class="num-win">${m.wins.toLocaleString(_loc())}</td>
            <td class="num-loss">${m.losses.toLocaleString(_loc())}</td>
            <td>${simPct(m.hit_pct / 100, 1)}</td>
            <td>${simPct(m.wlo_pct / 100, 1)}</td>
            <td>${m.base_rate_pct != null ? simPct(m.base_rate_pct / 100, 1) : "—"}</td>
            <td>${m.lift_pp != null ? m.lift_pp.toLocaleString(_loc(), {minimumFractionDigits:1, maximumFractionDigits:1, signDisplay:"always"}) + " pp" : "—"}</td>
            <td><span class="tier-badge ${tierClass}">${esc(historyTierLabel(m.tier))}</span></td>
          </tr>`;
        }).join("")}</tbody>
      </table>
      <p class="muted">${tt("istoric.note", "Jurnal forward în acumulare din {data}. Predicții înghețate înainte de meci.").replace("{data}", new Intl.DateTimeFormat(_loc(), { day: "numeric", month: "long", year: "numeric" }).format(new Date("2026-06-02T12:00:00Z")))}</p>`
    : honestEmptyHtml(data.n_total != null ? data.n_total : null);
  document.getElementById("cumulat-stats").innerHTML = cumHtml;

  // Populez filtru piață
  const allPicks = new Set();
  for (const d of data.days) for (const m of d.matches) for (const p of m.picks) allPicks.add(p.market);
  const sel = document.getElementById("filter-market");
  const selected = sel.value;
  sel.replaceChildren(sel.options[0], ...[...allPicks].sort().map(m => new Option(historyMarketLabel(m), m)));
  sel.value = allPicks.has(selected) ? selected : "";

  // Hook filters
  ["filter-market", "filter-result", "filter-calibrated-only"].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener("change", renderIstoricDays);
  });

  renderIstoricDays();
}

function renderIstoricDays() {
  if (!_histData) return;
  const mF = document.getElementById("filter-market").value;
  const rF = document.getElementById("filter-result").value;
  const cF = document.getElementById("filter-calibrated-only").checked;

  const html = _histData.days.map(d => {
    const visibleMatches = d.matches.map(m => {
      const visPicks = m.picks.filter(p => {
        if (mF && p.market !== mF) return false;
        if (rF && p.outcome !== rF) return false;
        return true;
      });
      if (visPicks.length === 0) return null;
      if (cF && !m.calibrated_lg) return null;
      return { ...m, picks: visPicks };
    }).filter(Boolean);

    if (visibleMatches.length === 0) return "";

    const statusBadge = d.status === "resolved"
      ? `<span class="day-status status-resolved">${tt("ist.rezolvata", "REZOLVATĂ")}</span>`
      : d.status === "partial"
      ? `<span class="day-status status-partial">${tt("ist.partial", "PARȚIAL REZOLVATĂ")}</span>`
      : d.status === "in_progress"
      ? `<span class="day-status status-live">${tt("ist.incurs", "ÎN CURS")}</span>`
      : `<span class="day-status status-scheduled">${tt("ist.programata", "PROGRAMATĂ")}</span>`;

    const t = d.totals;
    const totalsLine = t.wins + t.losses > 0
      ? tt("ist.picks", "{p} picks · <strong class=\"num-win\">{w} WIN</strong> · <strong class=\"num-loss\">{l} LOSS</strong>").replace("{p}", t.picks).replace("{w}", t.wins).replace("{l}", t.losses) + (t.pending > 0 ? tt("ist.pending.sufix", " · {n} în așteptare").replace("{n}", t.pending) : "")
      : tt("ist.pending", "{p} picks · {n} în așteptare").replace("{p}", t.picks).replace("{n}", t.pending);

    return `<details class="day-card" ${d.status !== "scheduled" ? "open" : ""}>
      <summary>
        <span class="day-date">${fmtDayDate(d.date)}</span>
        ${statusBadge}
        <span class="day-totals">${tt("ist.dayTotal", "Total zi")} · ${totalsLine}</span>
      </summary>
      <div class="day-matches">
        ${visibleMatches.map(m => renderHistMatch(m)).join("")}
      </div>
    </details>`;
  }).join("");

  document.getElementById("days-list").innerHTML = html
    || `<p class="muted">${tt("history.empty", "Nicio selecție nu corespunde filtrelor.")}</p>`;
}

function fmtDayDate(s) {
  // 7 oct 2026: data în limba aleasă (era mereu în română)
  const d = new Date(s + "T12:00:00Z");
  const t = new Intl.DateTimeFormat(_loc(), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function renderHistMatch(m) {
  const ftHtml = (m.ft_h != null && m.ft_a != null)
    ? `<strong>${m.ft_h}–${m.ft_a}</strong>${m.ht_h != null ? ` <span class="muted">(HT ${m.ht_h}–${m.ht_a})</span>` : ""}`
    : `<span class="muted">—</span>`;

  const picksHtml = m.picks.map(p => {
    const cls = p.outcome === "WIN" ? "pick-win"
      : p.outcome === "LOSS" ? "pick-loss"
      : "pick-pending";
    const mark = p.outcome === "WIN" ? "✓"
      : p.outcome === "LOSS" ? "✗"
      : "⏳";
    return `<span class="pick-row ${cls}">★ ${esc(historyMarketLabel(p.market))} ${simPct(p.prob / 100)} <span class="pick-mark">${mark}</span></span>`;
  }).join(" ");

  const calMark = m.calibrated_lg
    ? `<span class="ok-tag">${tt("ligi.cal.ok", "✓ calibrată")}</span>`
    : `<span class="warn-tag">⚠️ ${tt("ligi.cal.slaba", "calibrare slabă")}</span>`;

  return `<div class="hist-match">
    <div class="hist-match-head">
      <span class="hist-time">${esc(m.time)}</span>
      <span class="hist-teams"><strong>${esc(m.home)}</strong> vs <strong>${esc(m.away)}</strong></span>
      <span class="hist-ft">${ftHtml}</span>
    </div>
    <div class="hist-match-meta">
      <span class="muted">${esc(countryLabel(m.country))} · ${esc(m.league)}</span>
      ${calMark}
    </div>
    <div class="hist-match-picks">${picksHtml}</div>
  </div>`;
}


/* Shared presentation for public sample and authenticated Pro text. */
let PRO_REPORT_LOAD;
function loadProReport() {
  if (window.PoseidonProReport) return Promise.resolve(window.PoseidonProReport);
  if (PRO_REPORT_LOAD) return PRO_REPORT_LOAD;
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "assets/pro-report.css?release=20261215-renew"; document.head.appendChild(css);
  PRO_REPORT_LOAD = new Promise((resolve,reject) => {
    const script = document.createElement("script"); script.id = "pro-report-script"; script.src = "assets/pro-context.js?release=20261215-renew";
    script.onload = script.onerror = () => {
      const report = document.createElement("script"); report.src = "assets/pro-report.js?release=20261215-renew";
      report.onload = () => resolve(window.PoseidonProReport);
      report.onerror = () => { PRO_REPORT_LOAD = null; css.remove(); script.remove(); report.remove(); reject(new Error("Pro report unavailable")); };
      document.head.appendChild(report);
    };
    document.head.appendChild(script);
  });
  return PRO_REPORT_LOAD;
}
if (typeof window !== "undefined" && typeof document !== "undefined") {
  i18nGata().then(() => document.querySelector(".pro-card .pro-visible") && loadProReport()).catch(() => {});
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('.dashboard-analysis-link[href="#pro-analize"]');
    if (!link) return;
    const match = link.dataset.proMatch, day = link.dataset.proDay;
    const opened = match && day ? window.PoseidonDossier?.openProForMatch(link, day, match)
      : document.getElementById("pro-active-report")?.openSelectedPro?.(link);
    if (opened) event.preventDefault();
  });
}
/* 28 sept 2026 — membrii Pro văd pe site analizele scrise ale zilei (aceleași ca în #analize-pro). */
function _md(s) {
  // 7 oct 2026: analiza începe cu „## 💎 Meci · Ligă · dată” — titlul e deja în capul cardului, îl scoatem; alte „#” devin text simplu
  return String(s || "").trim().replace(/^#{1,6}\s[^\n]*\n?/, "").replace(/^#{1,6}\s+/gm, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
}
function proAnalysisForFixture(data, day, fixture, memberReport = false) {
  if (!Array.isArray(data?.items) || (data.date && data.date !== day)) return null;
  return data.items.find(item => Number(item?.match?.fixture_id) === fixture
    && ((typeof item.analysis === "string" && item.analysis.trim()) || (memberReport && isSaturdaySelection(item,day)))) || null;
}
function isSaturdaySelection(item, day) {
  return day === "2026-12-05" && Number.isSafeInteger(item?.match?.fixture_id) && item.match.fixture_id>0 &&
    typeof item.provenance?.prediction_id === "string" && !!item.provenance.prediction_id;
}
// Keep legacy provider references out of displayed editorial copy. The source payload is unchanged.
function editorialText(text, lang) {
  const provider = /\bapi[-‐‑–—\s]*football\b/iu;
  const period = 'sezonul curent|current season|temporada actual|stagione in corso|saison en cours|musim berjalan';
  const upperFirst = value => value.charAt(0).toUpperCase() + value.slice(1);
  // Already-projected editions can start new argument sentences with a lowercase season label.
  const projectedSeason = new RegExp(
    '(^[ \\t]*|[.!?][ \\t]+|(?:^|\\n)[🧮📊][ \\t]+\\*\\*[^\\n]*?:\\*\\*[ \\t]+)(' +
    period + ')(?=[ \\t]*:)', 'gimu',
  );
  text = text.replace(projectedSeason, (_, lead, label) => lead + upperFirst(label));
  if (!provider.test(text)) return text;

  const data = {
    ro: 'setul de date disponibil', en: 'the available dataset', es: 'el conjunto de datos disponible',
    it: 'la base dati disponibile', fr: 'la base de données disponible', id: 'data yang tersedia',
  };
  const label = data[lang] || data.en;
  const season = new RegExp(provider.source + '\\s*,\\s*(' + period + ')\\b', 'giu');
  const attribution = new RegExp(
    "(?:\\s+(?:primit(?:ă|ul)?|received|recibid[ao]|ricevut[ao]|reçu[e]?|yang diterima))?" +
    "(?:\\s+(?:în|la|de la|din|in|at|from|en|de|da|di|su|dans|sur|chez|dari|nel|dalam)|\\s+d')\\s*" +
    "(?:baza\\s+|the database\\s+|the\\s+|la base de\\s+|la base\\s+|il database\\s+|database\\s+|basis data\\s+)?" +
    provider.source + "(?:\\s+database\\b)?", 'giu',
  );
  const official = new RegExp('(\\b(?:oficial|official|ufficiale|officiel|resmi))\\s*' + provider.source, 'giu');
  return text.replace(season, (_, period) => upperFirst(period))
    .replace(attribution, '').replace(official, '$1')
    .replace(new RegExp(provider.source, 'giu'), (_, offset, content) => {
      const leading = content.slice(0, offset).trimEnd();
      return !leading || /[.!?(>—]$/.test(leading) ? upperFirst(label) : label;
    });
}
// Editorial errata apply only to the original wording of the specified fixture.
function correctedProCopy(item, lang, text) {
  if (Number(item.match?.fixture_id) === 1635610 &&
      Date.parse(item.match?.match_date) === Date.UTC(2026, 11, 9, 20)) {
    const words = typeof I18N === "undefined" ? null : I18N?.[lang];
    const get = key => words?.["sampleCorrection.1635610." + key];
    if (get("oldVerdict") && get("oldBenchmark") &&
        text.includes(get("oldVerdict")) && text.includes(get("oldBenchmark"))) {
      return text.replace(get("oldVerdict"), get("verdict")).replace(get("oldBenchmark"), get("benchmark"));
    }
    // A cached private report can outlive the language dictionary. In this case
    // show the verified numerical reference only for the original benchmark line.
    if (!get("oldBenchmark")) {
      return text.replace(/^(🧮 [^\n]+?\*\* )[^\n]*?\b84 (?:din|of|de|su|sur|dari) 176\b[^\n]*$/mu,
        "$1UEFA Champions League · 43/89");
    }
    return text;
  }
  if (Number(item.match?.fixture_id) !== 1635626 ||
      Date.parse(item.match?.match_date) !== Date.UTC(2026, 11, 8, 20)) return text;
  const changes = {
    ro: [
      ["Piața aleasă apare mai des în ambele profiluri decât în restul competiției.", "În faza ligii, fiecare echipă a avut 4 din 5 meciuri cu cel puțin patru goluri."],
      ["Sezonul curent: 68 din 167 în restul competiției, fără meciurile celor două echipe. Procentul afișat este estimarea modelului POSEIDON.", "Corecție editorială · 8 decembrie 2026. Reper la 90 de minute în faza ligii, etapele 1–5, fără meciurile celor două echipe. Cel puțin patru goluri în 41/80 de meciuri (51,25%). Estimarea afișată de 57% este cu 5,75 puncte procentuale peste reper."],
      ["Sezonul curent: 91 din 167 în restul competiției, fără meciurile celor două echipe.", "În același lot, ambele echipe au marcat în 46/80 de meciuri (57,5%)."],
      ["Sezonul curent: 154 din 334 observații echipă–meci în restul competiției.", "În cele 80 de meciuri de referință, o echipă a marcat de cel puțin două ori în 82/160 de observații echipă–meci."],
      ["Media de referință pentru o echipă în competiție este 1,6 goluri.", "Media a fost de 1,81 goluri pe echipă."],
    ],
    en: [
      ["The selected outcome occurred more often in both team profiles than across the rest of the competition.", "Each team saw four or more goals in 4 of its 5 league phase matches."],
      ["Current season: 68 of 167 across the competition, excluding both teams' matches. The percentage is the POSEIDON model estimate.", "Editorial correction · 8 December 2026. League phase, matchdays 1–5, excluding both teams’ matches. At 90 minutes, 41/80 matches had at least four goals (51.25%). The displayed 57% estimate is 5.75 percentage points above this benchmark."],
      ["Current season: 91 of 167 across the competition, excluding both teams' matches.", "Both teams scored in 46/80 matches in the same sample (57.5%)."],
      ["Current season: 154 of 334 team-match observations in the rest of the competition.", "Across those 80 matches, a team scored twice or more in 82/160 team-match observations."],
      ["The competition benchmark for a team is 1.6 goals on average.", "Teams averaged 1.81 goals per match."],
    ],
    es: [
      ["El resultado elegido apareció más en los dos perfiles que en el resto de la competición.", "Hubo cuatro goles o más en 4 de los 5 partidos de cada equipo en la fase de liga."],
      ["Temporada actual: 68 de 167 en el resto de la competición, sin partidos de estos equipos. El porcentaje es la estimación del modelo POSEIDON.", "Corrección editorial · 8 de diciembre de 2026. Fase de liga, jornadas 1–5, sin los partidos de ambos equipos. A los 90 minutos hubo al menos cuatro goles en 41/80 partidos (51,25%). La estimación del 57% supera esa referencia en 5,75 puntos porcentuales."],
      ["Temporada actual: 91 de 167 en el resto de la competición, sin partidos de estos equipos.", "En la misma muestra, ambos equipos marcaron en 46/80 partidos (57,5%)."],
      ["Temporada actual: 154 de 334 observaciones equipo-partido en el resto de la competición.", "En esos 80 partidos, un equipo marcó al menos dos goles en 82/160 observaciones por equipo y partido."],
      ["La referencia en la competición para un equipo es de 1,6 goles de media.", "La media fue de 1,81 goles por equipo."],
    ],
    it: [
      ["L'esito scelto è stato più frequente nei due profili che nel resto della competizione.", "In 4 delle 5 partite di ciascuna squadra nella fase campionato sono stati segnati almeno quattro gol."],
      ["Stagione in corso: 68 su 167 nel resto della competizione, escluse le partite delle due squadre. La percentuale è la stima del modello POSEIDON.", "Rettifica editoriale · 8 dicembre 2026. Fase campionato, giornate 1–5, escluse le partite delle due squadre. Almeno quattro gol in 41/80 partite nei 90 minuti (51,25%). La stima del 57% supera il riferimento di 5,75 punti percentuali."],
      ["Stagione in corso: 91 su 167 nel resto della competizione, escluse le partite delle due squadre.", "Nello stesso campione entrambe le squadre hanno segnato in 46/80 partite (57,5%)."],
      ["Stagione in corso: 154 su 334 osservazioni squadra-partita nel resto della competizione.", "Nelle 80 partite di riferimento una squadra ha segnato almeno due gol in 82/160 osservazioni squadra-partita."],
      ["Il riferimento medio per una squadra nella competizione è di 1,6 gol.", "La media è stata di 1,81 gol per squadra."],
    ],
    fr: [
      ["L'issue retenue a été plus fréquente dans les deux profils que dans le reste de la compétition.", "Chacune des deux équipes a disputé 4 matches sur 5 avec au moins quatre buts en phase de ligue."],
      ["Saison en cours : 68 sur 167 dans le reste de la compétition, hors matches des deux équipes. Le pourcentage indique l'estimation du modèle POSEIDON.", "Correction éditoriale · 8 décembre 2026. Phase de ligue, journées 1 à 5, hors matches des deux équipes. Au moins quatre buts en 90 minutes dans 41/80 matches (51,25%). L’estimation affichée de 57% dépasse ce repère de 5,75 points de pourcentage."],
      ["Saison en cours : 91 sur 167 dans le reste de la compétition, hors matches des deux équipes.", "Sur ce même échantillon, les deux équipes ont marqué dans 46/80 matches (57,5%)."],
      ["Saison en cours : 154 sur 334 observations équipe-match dans le reste de la compétition.", "Sur ces 80 matches, une équipe a marqué au moins deux buts dans 82/160 observations équipe-match."],
      ["La référence moyenne pour une équipe dans la compétition est de 1,6 buts.", "La moyenne était de 1,81 but par équipe."],
    ],
    id: [
      ["Hasil pilihan lebih sering terjadi pada profil kedua tim daripada di laga lain dalam kompetisi.", "Dalam 4 dari 5 laga masing-masing tim di fase liga, tercipta setidaknya empat gol."],
      ["Musim berjalan: 68 dari 167 laga dalam kompetisi, di luar laga kedua tim. Persentase merupakan estimasi model POSEIDON.", "Koreksi editorial · 8 Desember 2026. Fase liga, pekan 1–5, tanpa laga kedua tim ini. Dalam 90 menit, 41/80 laga menghasilkan setidaknya empat gol (51,25%). Estimasi 57% lebih tinggi 5,75 poin persentase dari angka acuan."],
      ["Musim berjalan: 91 dari 167 laga dalam kompetisi, di luar laga kedua tim.", "Pada sampel yang sama, kedua tim mencetak gol dalam 46/80 laga (57,5%)."],
      ["Musim berjalan: 154 dari 334 pengamatan tim-laga dalam laga lain di kompetisi.", "Dalam 80 laga tersebut, satu tim mencetak minimal dua gol pada 82/160 pengamatan tim per laga."],
      ["Acuan rata-rata per tim dalam kompetisi adalah 1,6 gol.", "Rata-rata gol per tim adalah 1,81."],
    ],
  }[lang];
  if (!Array.isArray(changes) || !changes.every(([before]) => text.includes(before))) return text;
  return changes.reduce((value, [before, after]) => value.replace(before, after), text);
}
function proAnalysisText(item, language) {
  for (const lang of [language, "en", "ro"]) {
    const text = lang === "ro" ? item.analysis : item["analysis_" + lang];
    if (typeof text === "string" && text.trim()) return { text: editorialText(correctedProCopy(item, lang, text), lang), lang };
  }
  return { text: "", lang: "ro" };
}
// 30 oct 2026: zi selectabilă în zona Pro; o cerere veche nu suprascrie ziua/limba curentă.
let PRO_ZI = null;
let proManualDay = false;
if (typeof window !== "undefined") window.addEventListener?.("poseidon:published-edition", () => {
  if (!document.querySelector?.("[data-match-catalog]")) return;
  // The grouped list may refresh renderIndex independently. Editorial has its own request guard.
  void renderIndex();
  void renderProAnalize();
});
let PRO_CERERE = 0;
let PRO_MECI = null;
async function renderProAnalize(zi) {
  const cerere = ++PRO_CERERE;
  const M = (typeof window !== "undefined") ? window.PoseidonMembers : null;
  const el = document.getElementById("pro-analize");
  if (!el) return;
  const rutaAnalize = pro => {
    const link = document.getElementById("home-nav-analyses");
    if (link) link.href = pro ? "#pro-analize" : "analize/index.html";
    const arhiva = document.getElementById("home-nav-analyses-archive");
    if (arhiva) arhiva.hidden = !pro;
  };
  const guestDay = M?.webFreeDay?.();
  const canRead = () => guestDay ? M.webFreeDay() === guestDay : M?.tier() === "pro";
  if (!M?.MEMBERS_API || !canRead()) { rutaAnalize(false); el.innerHTML = ""; return; }
  const azi = ziRO(new Date().toISOString());
  const valida = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value <= azi && Number.isFinite(new Date(value + "T12:00:00Z").getTime())
    && new Date(value + "T12:00:00Z").toISOString().slice(0, 10) === value;
  if (valida(zi)) proManualDay=true;
  const data = guestDay || (valida(zi) ? zi : proManualDay && valida(PRO_ZI) ? PRO_ZI : window.PoseidonVisitor?.editionDay?.() || azi);
  if (data !== PRO_ZI) PRO_MECI = null;
  PRO_ZI = data;
  await i18nGata();
  if (cerere !== PRO_CERERE || !canRead()) return;
  const limba = LANG;
  const activa = () => cerere === PRO_CERERE && LANG === limba && canRead();
  const dateLabel = new Intl.DateTimeFormat(limba === "en" ? "en-GB" : limba, {
    day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Bucharest",
  }).format(new Date(data + "T12:00:00Z"));
  // 7 oct 2026: pentru Pro, analizele stau EXACT unde se uită membrul — în secțiunea „Exemplu Pro”, în locul listei cu lacăt
  // „Încă N analize azi în Pro” (Andreea, logată Pro, nu le-a găsit: secțiunea era după lista de 164 de meciuri).
  // 7 oct 2026 (Andreea): pentru Pro, analizele sunt PRIMA secțiune a paginii — înaintea exemplului și a listei; lista cu lacăt dispare
  const loc = document.querySelector(".pro-today"); if (loc && !guestDay) loc.remove();
  const prima = document.querySelector("main.container > section, main.container > *"); const main = document.querySelector("main.container");
  if (guestDay) document.getElementById("web-free-banner").after(el);
  else if (main && prima && prima !== el) main.insertBefore(el, prima);
  const titleKey = guestDay ? "webfree.pro" : "pro.analize.h2";
  el.innerHTML = `<h2 data-i18n="${titleKey}">${tt(titleKey, guestDay ? "Analizele Pro ale zilei" : "Analizele tale Pro")}</h2>
    <div class="pro-feed-controls">
      ${guestDay ? `<div class="pro-day-choice"><span>${esc(dateLabel)}</span></div>` : `<div class="pro-day-choice">
        <label for="pro-date" data-i18n="filters.day">${tt("filters.day", "Zi:")}</label>
        <div class="pro-date-field">
          <input id="pro-date" type="date" value="${data}" max="${azi}" lang="${limba === "en" ? "en-GB" : limba}">
          <span class="pro-date-label" aria-hidden="true">${esc(dateLabel)}</span>
        </div>
      </div>`}
      <div id="pro-match-choice" class="pro-match-choice" hidden></div>
      <div id="pro-active-report" class="pro-feed-action" hidden></div>
    </div><div id="pro-content" aria-live="polite"><p class="muted">${limba === "en" ? tt("pro.azi.loading", "Loading Pro reports…") : "…"}</p></div>`;
  el.querySelector("#pro-date")?.addEventListener("change", e => renderProAnalize(e.target.value));
  const continut = el.querySelector("#pro-content");
  let articole = [];
  let stareEditorialaCunoscuta = false;
  let mesaj = "";
  try {
    const r = guestDay ? await M.getWebFree("analize") : await M.getProtected("/api/analize/" + data);
    if (!activa()) return;
    if (r.ok || r.status === 404) rutaAnalize(true);
    if (!r.ok) {
      const accesExpirat = r.status === 401 || r.status === 403;
      mesaj = ((guestDay || r.status === 404) && data === azi)
        ? tt("pro.azi.devreme", "Analizele Pro de azi nu sunt încă disponibile pe site.")
        : accesExpirat
          ? tt("pro.azi.sesiune", "Sesiunea a expirat — apasă „Intră cu Patreon” ca să vezi analizele.")
          : tt("pro.zi.lipsa", "Analizele pentru această zi nu sunt disponibile pe site (cod {cod}).").replace("{cod}", r.status);
      if (accesExpirat) {
        rutaAnalize(false);
        continut.innerHTML = `<p class="muted">${mesaj}</p>`;
        return;
      }
      stareEditorialaCunoscuta = r.status === 404;
    } else {
      const d = await r.json();
      if (!activa()) return;
      if (!d || !Array.isArray(d.items) || (d.date && d.date !== data)) throw new Error("Invalid Pro analyses response");
      articole = d.items;
      stareEditorialaCunoscuta = true;
    }
  } catch (e) {
    if (!activa()) return;
    console.warn("[membri] analize", e);
    mesaj = guestDay ? tt("pro.azi.devreme", "Analizele Pro de azi nu sunt încă disponibile pe site.")
      : tt("pro.azi.retea", "Nu am putut contacta serverul membrilor. Reîncarcă pagina; analizele sunt și în #analize-pro pe Discord.");
  }

  const { escapeHTML, normalizeSearch, dayOf } = window.PoseidonDashboard;
  const dosar = window.PoseidonDossier;
  const copy = dosar?.copy(limba);
  const normalizare = text => normalizeSearch(text).replace(/ı/g, "i");
  const cheieMeci = (home, away, league) => JSON.stringify([home, away, league].map(normalizare));
  const meciuri = [];
  const dupaId = new Map(), dupaNume = new Map();
  for (const [index, item] of articole.entries()) {
    if (!(typeof item?.analysis === "string" && item.analysis.trim()) &&
        !(!guestDay && M.tier() === "pro" && isSaturdaySelection(item,data))) continue;
    const { fixture_id, home, away, league } = item.match || {};
    const id = Number(fixture_id);
    const areId = Number.isSafeInteger(id) && id > 0;
    const nume = cheieMeci(home, away, league);
    if (areId ? dupaId.has(id) : dupaNume.has(nume)) continue;
    const label = [home, away].filter(Boolean).join(" – ") || league || `${tt("dashboard.table.match", "Meci")} ${index + 1}`;
    const meci = { item, label, league, home, key: areId ? String(id) : `${label}|${league ?? ""}`, echipe: [home, away].map(normalizare) };
    meciuri.push(meci);
    if (areId) dupaId.set(id, meci);
    else if (home && away) dupaNume.set(nume, meci);
  }
  if (!mesaj && !meciuri.length) mesaj = tt("pro.zi.gol", "Nu sunt analize Pro publicate pentru această zi.");
  const programate = (guestDay ? [] : dosar?.predictions?.()?.matches || []).filter(match =>
    Number.isSafeInteger(Number(match?.fixture_id)) && Number(match.fixture_id) > 0 &&
    !match.locked && match.home_team && match.away_team && dayOf(match.match_date) === data);
  const iduriDupaNume = new Map();
  for (const { fixture_id, home_team, away_team, league } of programate) {
    const nume = cheieMeci(home_team, away_team, league);
    if (!iduriDupaNume.has(nume)) iduriDupaNume.set(nume, new Set());
    iduriDupaNume.get(nume).add(Number(fixture_id));
  }
  for (const match of programate) {
    const { fixture_id, home_team: home, away_team: away, league } = match;
    const id = Number(fixture_id), nume = cheieMeci(home, away, league);
    const existent = dupaId.get(id) || (iduriDupaNume.get(nume).size === 1 ? dupaNume.get(nume) : null);
    if (existent) {
      existent.echipe.push(...[home, away].map(normalizare));
      dupaId.set(id, existent);
      continue;
    }
    const faraAnaliza = stareEditorialaCunoscuta && !dupaNume.has(nume);
    const meci = { match, label: `${home} – ${away}`, league, home, key: String(id), echipe: [home, away].map(normalizare), faraAnaliza };
    meciuri.push(meci);
    dupaId.set(id, meci);
  }
  continut.innerHTML = mesaj ? `<p class="muted">${mesaj}</p>` : "";
  if (!meciuri.length) return;
  if (!mesaj) continut.removeAttribute("aria-live");
  const alegere = el.querySelector("#pro-match-choice");
  alegere.innerHTML = `<label for="pro-match-search">${escapeHTML(tt("simplify.search.label", "Caută o echipă"))}</label>
    <div class="pro-match-field">
      <input id="pro-match-search" type="search" placeholder="${escapeHTML(tt("simplify.search.placeholder", "Numele echipei"))}"
        autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-controls="pro-match-results">
      <button id="pro-match-clear" type="button" hidden>${escapeHTML(tt("simplify.search.clear", "Șterge"))}</button>
    </div>
    <p id="pro-match-name"></p>
    <p id="pro-match-status" role="status"></p>
    <ul id="pro-match-results" role="list" hidden></ul>`;
  alegere.hidden = false;
  const cautare = alegere.querySelector("#pro-match-search");
  const sterge = alegere.querySelector("#pro-match-clear");
  const numeMeci = alegere.querySelector("#pro-match-name");
  const stare = alegere.querySelector("#pro-match-status");
  const rezultate = alegere.querySelector("#pro-match-results");
  const raport = el.querySelector("#pro-active-report");
  const deschide = document.createElement("button");
  deschide.id = "pro-view-analysis";
  deschide.className = "dossier-open";
  deschide.type = "button";
  deschide.setAttribute("aria-haspopup", "dialog");
  deschide.setAttribute("aria-controls", "member-dossier");
  deschide.setAttribute("aria-describedby", "pro-match-name");
  const echipa = new URLSearchParams(window.location?.search).get("echipa");
  let selectat = meciuri.find(({key,home}) => PRO_MECI != null ? key === PRO_MECI : echipa && home === echipa) || meciuri[0];
  const doarStatistici = tt("dashboard.table.statsOnly", "Doar statisticile meciului");
  const statutStatistici = meci => meci.faraAnaliza ? copy?.editorialMissing || doarStatistici : doarStatistici;
  const formatNumar = new Intl.NumberFormat(limba);
  const mesaje = [
    tt("simplify.search.empty", "Niciun meci pentru această căutare."),
    tt("pro.search.one", "1 meci"),
  ];
  const plural = tt("n.meciuri", "{n} meciuri");
  let filtru = "";
  let optiuni = [];
  raport.openSelectedPro = trigger => activa() && !filtru && selectat.item && dosar?.openPro(trigger, selectat.item, data);
  function deschideSelectat() {
    if (!activa() || filtru) return;
    if (selectat.item) raport.openSelectedPro(deschide);
    else dosar?.openPredictionStats(deschide, selectat.match, selectat.faraAnaliza);
  }
  deschide.addEventListener("click", deschideSelectat);
  raport.append(deschide);

  function actualizeazaRezultate(afiseaza) {
    filtru = normalizare(cautare.value);
    sterge.hidden = !cautare.value;
    raport.hidden = numeMeci.hidden = Boolean(filtru);
    numeMeci.textContent = selectat.label;
    deschide.textContent = selectat.item ? copy?.viewEditorial || "Pro analysis" : copy?.open || "Match statistics";
    if (!selectat.item) numeMeci.append(document.createElement("br"), statutStatistici(selectat));
    const gasite = afiseaza ? meciuri.filter(({ echipe }) => !filtru || echipe.some(nume => nume.includes(filtru))) : [];
    stare.textContent = !afiseaza ? "" : mesaje[gasite.length]
      ?? plural.replace("{n}", formatNumar.format(gasite.length));
    optiuni = [];
    const randuri = gasite.map((meci, index) => {
      const rand = document.createElement("li");
      const buton = document.createElement("button");
      buton.type = "button";
      buton.setAttribute("aria-haspopup", "dialog");
      buton.setAttribute("aria-controls", "member-dossier");
      buton.textContent = meci.label;
      for (const detaliu of [meci.league !== meci.label && meci.league, !meci.item && statutStatistici(meci)].filter(Boolean)) {
        const linie = document.createElement("small");
        linie.textContent = detaliu;
        buton.append(linie);
      }
      if (meci === selectat) buton.setAttribute("aria-current", "true");
      buton.addEventListener("click", () => {
        if (optiuni[index]?.buton === buton) deschideRezultatul(meci);
      });
      buton.addEventListener("keydown", event => {
        if (event.key === "Escape") {
          event.preventDefault();
          reseteaza();
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const vecin = optiuni[index + (event.key === "ArrowDown" ? 1 : -1)];
          if (vecin) vecin.buton.focus();
          else if (index === 0 && event.key === "ArrowUp") cautare.focus();
        }
      });
      optiuni.push({ buton, meci });
      rand.append(buton);
      return rand;
    });
    rezultate.replaceChildren(...randuri);
    rezultate.hidden = !randuri.length;
  }
  function deschideRezultatul(meci) {
    if (!activa()) return;
    selectat = meci;
    PRO_MECI = meci.key;
    cautare.value = "";
    actualizeazaRezultate(false);
    // The result is removed when the filter resets. Return from the dossier to the stable report button.
    deschideSelectat();
  }
  function reseteaza() {
    cautare.value = "";
    cautare.focus();
    actualizeazaRezultate(false);
  }
  cautare.addEventListener("focus", () => {
    if (rezultate.hidden && !filtru) actualizeazaRezultate(true);
  });
  cautare.addEventListener("input", () => actualizeazaRezultate(true));
  cautare.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (rezultate.hidden && !filtru) actualizeazaRezultate(true);
      optiuni[0]?.buton.focus();
    } else if (event.key === "Enter" && filtru && optiuni.length === 1) {
      event.preventDefault();
      deschideRezultatul(optiuni[0].meci);
    } else if (event.key === "Escape") {
      event.preventDefault();
      reseteaza();
    }
  });
  sterge.addEventListener("click", reseteaza);
  actualizeazaRezultate(false);
}
