#!/usr/bin/env python3
"""Pagini statice long-tail pentru Google — o pagină per ligă + arhivă pe zile.

DE CE: homepage-ul randează meciurile din JS, deci crawler-ul vede shell-ul, nu
predicțiile. Nicio căutare de tip „predicții Premier League" nu ne putea găsi.
Scriptul scrie HTML STATIC, complet, fără JS, pentru fiecare ligă din whitelist.

CE SCRIE:
  predictii/index.html                 — hub, listează toate ligile
  predictii/<slug>.html                — o pagină per ligă (meciurile din fereastră,
                                         profilul de calibrare, jurnalul ligii)
  predictii/arhiva/<YYYY-MM-DD>.html   — ce s-a predicit în ziua X și ce a ieșit
  sitemap.xml                          — regenerat integral (core + tot ce e mai sus)

REGULI RESPECTATE (CLAUDE.md + gardurile de brand):
  - probabilități CALIBRATE, round(p*100), praguri pick identice cu assets/app.js;
  - fără echipe W / tineret / rezerve, fără ligi feminine (aceleași filtre ca
    gen_static_daily.py);
  - eșantion sub PRAG_TIER_MIN → NU se dă verdict pe ligă, se scrie explicit că
    eșantionul e insuficient (regula de sample a Andreei: N<30 = zgomot);
  - zero limbaj de tipster: fără „garantat", „sigur", „valoare", „bilet";
  - liga necalibrată → marker ⚠️ vizibil, nu ascuns.

CATALOG ≠ PROMOVARE (29 aug 2026). `scripts/_leagues_public.py::is_public_league` e
filtrul pentru conținutul care ne REPREZINTĂ: clipuri, captions, „Repere azi" de pe
homepage — acolo, un pick din Czech 4. liga ne strică mesajul. Paginile de aici sunt
CATALOG: o pagină „Predicții League Two (Anglia)" nu e o laudă, e o intrare de index
pentru cine caută exact asta. Gate-ul de promovare aplicat catalogului ar șterge 27 din
36 de pagini, între care chiar Liga 1 — adică fix cuvântul-cheie cu cea mai mare căutare
în România. Listele rămân deci separate, DAR generatorul raportează la fiecare rulare
care pagini de catalog sunt în afara filtrului de promovare, ca nimeni să nu le scoată
din greșeală într-un clip.

Rulare manuală:
    ~/football_predictor/.venv/bin/python3 ~/poseidon-site/scripts/gen_seo_pages.py

Integrarea în daily_publish.sh o face supervizorul (vezi RAPORT_SITE).
"""
from __future__ import annotations

import html
import json
import re
import sys
import subprocess
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _leagues_public import is_public_league
import public_match_pages as samples
import league_results as results

try:
    from zoneinfo import ZoneInfo
    TZ = ZoneInfo("Europe/Bucharest")
except Exception:                                    # pragma: no cover
    TZ = timezone(timedelta(hours=3))

SITE = Path(__file__).resolve().parent.parent
DATA = SITE / "data"
OUT = SITE / "predictii"
ARH = OUT / "arhiva"
SITEMAP = SITE / "sitemap.xml"
INDEX = SITE / "meciuri.html"
try:
    N_CAL = f"{json.load(open(SITE / 'data' / 'calibration.json'))['meta']['n_total']:,}".replace(",", ".")
except Exception:
    N_CAL = "65.436"
BASE = "https://poseidonstats.com"
I18N_PAIRED_RELEASE = "release=20261120-seo-language"

LINKS_START = "<!-- LEAGUES_LINKS_START -->"
LINKS_END = "<!-- LEAGUES_LINKS_END -->"

FEREASTRA_ZILE = 7          # câte zile în față listăm pe pagina de ligă
ARHIVA_ZILE = 30            # câte zile din jurnal reîmprospătăm la o rulare
PRAG_TIER_MIN = 30          # sub atât NU dăm verdict pe ligă (N<30 = zgomot)

# Praguri pick — sincron cu pickBadge() din assets/app.js și cu gen_static_daily.py.
MARKETS = [
    ("Over 1.5 goluri", "prob_over_1_5", 0.75),
    ("Over 2.5 goluri", "prob_over_2_5", 0.65),
    ("Over 3.5 goluri", "prob_over_3_5", 0.65),
    ("Victorie gazde", "prob_home", 0.65),
    ("Victorie oaspeți", "prob_away", 0.65),
    ("Ambele marchează", "prob_btts", 0.65),
]
# Păstrat pentru paritate cu gen_static_daily.py, dar NEfolosit aici: pragul acela
# ferește VITRINA de super-favoriți umflați. Coloana din tabel e descriptivă, iar a
# ascunde maximul real ar face-o mincinoasă („cea mai probabilă piață", dar nu chiar).
MAX_PROB_DISPLAY = 0.88

EXCLUDE_TEAM = re.compile(
    r"\b(II|III|B|C|Reserves?|U1[4-9]|U2[0-3]|W|Women|Ladies|Femenino|Femenil|Feminin)\b",
    re.IGNORECASE,
)
EXCLUDE_LEAGUE = re.compile(r"women|femenil|femenino|feminin|ladies|w-league", re.IGNORECASE)

RO_MONTHS = ["", "ianuarie", "februarie", "martie", "aprilie", "mai", "iunie",
             "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"]
RO_DAYS = ["luni", "marți", "miercuri", "joi", "vineri", "sâmbătă", "duminică"]

# Whitelist EDITORIAL: (țară din date, ligă din date, slug URL, nume afișat RO).
# Fixă pe scop: URL-urile trebuie să fie stabile chiar în săptămânile fără meciuri
# (pauze internaționale, intersezon). O ligă intră aici doar dacă are intrare în
# calibration.json, ca pagina să aibă întotdeauna conținut propriu, nu doar tabel gol.
LEAGUES = [
    ("Romania", "Liga I", "romania-liga-1", "Liga 1 (SuperLiga României)"),
    ("Romania", "Liga II", "romania-liga-2", "Liga 2 (România)"),
    ("England", "Premier League", "anglia-premier-league", "Premier League (Anglia)"),
    ("England", "Championship", "anglia-championship", "Championship (Anglia)"),
    ("England", "League One", "anglia-league-one", "League One (Anglia)"),
    ("England", "League Two", "anglia-league-two", "League Two (Anglia)"),
    ("England", "National League", "anglia-national-league", "National League (Anglia)"),
    ("Spain", "La Liga", "spania-la-liga", "La Liga (Spania)"),
    ("Spain", "Segunda División", "spania-segunda-division", "Segunda División (Spania)"),
    ("Italy", "Serie A", "italia-serie-a", "Serie A (Italia)"),
    ("Italy", "Serie B", "italia-serie-b", "Serie B (Italia)"),
    ("Germany", "Bundesliga", "germania-bundesliga", "Bundesliga (Germania)"),
    ("Germany", "2. Bundesliga", "germania-2-bundesliga", "2. Bundesliga (Germania)"),
    ("France", "Ligue 1", "franta-ligue-1", "Ligue 1 (Franța)"),
    ("France", "Ligue 2", "franta-ligue-2", "Ligue 2 (Franța)"),
    ("Netherlands", "Eredivisie", "olanda-eredivisie", "Eredivisie (Olanda)"),
    ("Portugal", "Primeira Liga", "portugalia-primeira-liga", "Primeira Liga (Portugalia)"),
    ("Portugal", "Segunda Liga", "portugalia-segunda-liga", "Segunda Liga (Portugalia)"),
    ("Turkey", "Süper Lig", "turcia-super-lig", "Süper Lig (Turcia)"),
    ("Belgium", "Jupiler Pro League", "belgia-jupiler-pro-league", "Jupiler Pro League (Belgia)"),
    ("Scotland", "Premiership", "scotia-premiership", "Premiership (Scoția)"),
    ("Austria", "Bundesliga", "austria-bundesliga", "Bundesliga (Austria)"),
    ("Switzerland", "Super League", "elvetia-super-league", "Super League (Elveția)"),
    ("Greece", "Super League 1", "grecia-super-league", "Super League 1 (Grecia)"),
    ("Poland", "Ekstraklasa", "polonia-ekstraklasa", "Ekstraklasa (Polonia)"),
    ("Czech-Republic", "Czech Liga", "cehia-liga-1", "Prima ligă (Cehia)"),
    ("Denmark", "Superliga", "danemarca-superliga", "Superliga (Danemarca)"),
    ("Norway", "Eliteserien", "norvegia-eliteserien", "Eliteserien (Norvegia)"),
    ("Sweden", "Allsvenskan", "suedia-allsvenskan", "Allsvenskan (Suedia)"),
    ("Russia", "Premier League", "rusia-premier-league", "Premier League (Rusia)"),
    ("Ukraine", "Premier League", "ucraina-premier-league", "Premier League (Ucraina)"),
    ("USA", "Major League Soccer", "sua-mls", "Major League Soccer (SUA)"),
    ("Brazil", "Serie A", "brazilia-serie-a", "Brasileirão Série A (Brazilia)"),
    ("Argentina", "Liga Profesional Argentina", "argentina-liga-profesional",
     "Liga Profesional (Argentina)"),
    ("World", "UEFA Champions League", "uefa-champions-league", "UEFA Champions League"),
    ("World", "UEFA Europa League", "uefa-europa-league", "UEFA Europa League"),
]


# ───────────────────────────── helpers ─────────────────────────────

def e(s) -> str:
    return html.escape(str(s), quote=True)


def azi() -> datetime:
    return datetime.now(TZ)


def data_ro(d: datetime | str, cu_zi: bool = False) -> str:
    if isinstance(d, str):
        d = datetime.strptime(d, "%Y-%m-%d")
    txt = f"{d.day} {RO_MONTHS[d.month]} {d.year}"
    return f"{RO_DAYS[d.weekday()]}, {txt}" if cu_zi else txt


def nr_ro(n: int) -> str:
    return f"{n:,}".replace(",", ".")


def _v(o: dict) -> str:
    """JSON pentru data-i18n-vars într-un atribut cu ghilimele simple."""
    return json.dumps(o, ensure_ascii=False).replace("'", "&#39;")


PIATA_KEY = {"prob_over_1_5": "piata.o15", "prob_over_2_5": "piata.o25", "prob_over_3_5": "piata.o35",
             "prob_home": "piata.home", "prob_away": "piata.away", "prob_btts": "piata.btts"}


def n_meciuri(n: int) -> str:
    """Numărul rămâne brut în HTML pentru flexiune și formatare în limba activă."""
    label = "un meci" if n == 1 else f"{cu_de(n)} meciuri"
    return f'<span data-match-count="{n}">{label}</span>'


def zecimal(value: float, precision: int = 1) -> str:
    raw = f"{value:.{precision}f}"
    return f'<span data-decimal="{raw}">{raw}</span>'


def cu_de(n: int) -> str:
    """Numeralul românesc: „7 meciuri" dar „20 de meciuri" (ultimele două cifre 0 sau ≥20)."""
    r = n % 100
    return f"{nr_ro(n)} de" if n >= 20 and (r == 0 or r >= 20) else nr_ro(n)


def plural(n: int, unu: str, multi: str) -> str:
    return unu if n == 1 else multi


def blocat(m: dict) -> bool:
    """Freemium (29 aug 2026): fișierul public are 5 meciuri complete pe zi, restul doar
    cu identitatea. Verificăm câmpurile, nu doar flagul — un meci fără probabilități NU
    trece niciodată prin randarea cu cifre, altfel scriem „None%" în pagină."""
    return m.get("locked") is True or m.get("prob_over_1_5") is None or m.get("xg_home") is None


def echipa_exclusa(m: dict) -> bool:
    liga = f"{m.get('country', '')} · {m.get('league', '')}"
    return bool(EXCLUDE_TEAM.search(str(m.get("home_team", "")))
                or EXCLUDE_TEAM.search(str(m.get("away_team", "")))
                or EXCLUDE_LEAGUE.search(liga))


def citeste(nume: str):
    try:
        return json.loads((DATA / nume).read_text())
    except (OSError, ValueError) as exc:
        print(f"[gen_seo_pages] EROARE la {nume}: {exc}", file=sys.stderr)
        return None


def wilson_lo(wins: int, n: int) -> float:
    """Limita Wilson inferioară la 95% — aceeași convenție ca în restul proiectului."""
    if n == 0:
        return 0.0
    z = 1.96
    p = wins / n
    d = 1 + z * z / n
    centru = p + z * z / (2 * n)
    marja = z * ((p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5)
    return max(0.0, (centru - marja) / d) * 100


# ───────────────────────────── shell HTML ─────────────────────────────

def shell(*, titlu: str, descriere: str, canonical: str, corp: str,
          adancime: int, jsonld: str = "", alternate_en: str | None = None,
          etichete_tari: bool = False, league_page: bool = False) -> str:
    """Shell identic ca stil cu restul site-ului. Fără app.js: paginile sunt
    100% statice (nimic de randat din JS) — mai rapide și indexabile integral."""
    sus = "../" * adancime
    results_css = f'<link rel="stylesheet" href="{sus}assets/league-results.css?v=20261222">\n' if league_page else ""
    script_tari = f'    <script src="{sus}assets/country-label.js?v=20261118e"></script>\n' if etichete_tari else ""
    i18n_release = I18N_PAIRED_RELEASE if alternate_en else "v=20261119-functions"
    if len(titlu) > 62 or len(descriere) > 160:
        print(f"[gen_seo_pages] ATENȚIE trunchiere Google: titlu={len(titlu)} "
              f"descriere={len(descriere)} → {canonical}", file=sys.stderr)
    return f"""<!DOCTYPE html>
<html lang="ro">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://gc.zgo.at; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://poseidonstats.goatcounter.com; font-src 'self'; base-uri 'self'; form-action 'none';">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{e(titlu)}</title>
<meta name="description" content="{e(descriere)}">
<meta property="og:title" content="{e(titlu)}">
<meta property="og:description" content="{e(descriere)}">
<meta property="og:image" content="{BASE}/assets/icon-512.png">
<meta property="og:url" content="{e(canonical)}">
<meta property="og:type" content="website">
<link rel="canonical" href="{e(canonical)}">
{_hreflang(canonical, alternate_en)}{results_css}<link rel="stylesheet" href="{sus}assets/style.css?v=20261118e">
<meta name="theme-color" content="#1e3a8a">
<link rel="apple-touch-icon" href="{sus}assets/icon-192.png">
<script data-goatcounter="https://poseidonstats.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>
{jsonld}</head>
<body>

<div class="legal-banner" data-i18n="banner.legal">Statistici informative. Modelul poate greși. Verifică sursa. 18+.</div>

<header>
  <div class="container">
    <a href="{sus}index.html" class="brand">
      <span class="brand-icon">🔱</span>
      <span class="brand-name">POSEIDON</span>
      <span class="brand-pulse"></span>
    </a>
    <p class="tagline" data-i18n="ligi.tagline" data-i18n-vars='{{"n":"{N_CAL}"}}'>Predicții fotbal calibrate pe <strong>{N_CAL} meciuri reale</strong> · zero leakage</p>
    <nav>
      <a href="{sus}index.html" data-i18n="nav.predictii">Predicții</a>
      <a href="{sus}predictii/index.html" data-i18n="nav.ligi">Pe ligi</a>
      <a href="{sus}simulator.html" data-i18n="nav.simulator">Simulator</a>
      <a href="{sus}analize/index.html" data-i18n="nav.analize">Analize</a>
      <a href="{sus}istoric.html" data-i18n="nav.istoric">Istoric</a>
      <a href="{sus}track-record.html" data-i18n="nav.trackrecord">Track record</a>
      <a href="{sus}metodologie.html" data-i18n="nav.metodologie">Metodologie</a>
      <a class="patreon" href="{sus}index.html#abonament" data-i18n="nav.abonamente">Abonamente</a>
    </nav>
{script_tari}    <script src="{sus}assets/i18n-lite.js?{i18n_release}" data-sus="{sus}"></script>
  </div>
</header>

<main class="container">
{corp}
</main>

<footer>
  <div class="container">
    <p data-i18n="footer.title"><strong>POSEIDON</strong> — model statistic propriu, ratings Bayesian cu calibrare per-ligă.</p>
    <p data-i18n="footer.disclaimer"><strong>Informativ.</strong> NU sfat de pariere. <strong>NU garanție.</strong> Folosește responsabil. <strong>18+</strong>.</p>
    <p class="muted"><span data-i18n="footer.contact">Contact:</span> <a href="mailto:contact@poseidonstats.com">contact@poseidonstats.com</a> · <span data-i18n="footer.problem">Joc responsabil:</span> <a href="https://www.jocresponsabil.ro" target="_blank" rel="noopener">jocresponsabil.ro</a> · <a href="{sus}terms.html" data-i18n="footer.terms">Termeni și Condiții</a></p>
  </div>
</footer>
</body>
</html>
"""


def _hreflang(ro: str, en: str | None) -> str:
    """1 oct 2026: paginile de ligă au versiune în engleză (/en/predictions/) → hreflang ro ↔ en, x-default = ro."""
    if not en:
        return ""
    return (f'<link rel="alternate" hreflang="ro" href="{e(ro)}">\n<link rel="alternate" hreflang="en" href="{e(en)}">\n'
            f'<link rel="alternate" hreflang="x-default" href="{e(ro)}">\n')


def breadcrumb(items: list[tuple[str, str]]) -> str:
    ld = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": nume, "item": url}
            for i, (nume, url) in enumerate(items)
        ],
    }
    return ('<script type="application/ld+json">\n'
            + json.dumps(ld, ensure_ascii=False, indent=2) + "\n</script>\n")


# ───────────────────────────── conținut ─────────────────────────────

def tabel_meciuri(meciuri: list[dict]) -> str:
    """Meciurile din fereastră, cu probabilitățile CALIBRATE, în HTML static."""
    randuri = []
    public = {entry["fixture_id"]: entry for entry in samples.registry(SITE)}
    for m in meciuri:
        dt = datetime.fromisoformat(m["match_date"].replace("Z", "+00:00")).astimezone(TZ)
        # DESCRIERE, nu recomandare. Paginile astea sunt catalog de căutare: fără steluțe,
        # fără trepte de „elite/strong/good", fără cuvântul „reper" — doar care piață are
        # cea mai mare probabilitate calibrată. Badge-ul cu ★ rămâne pe homepage, unde e
        # produsul și unde înțelesul lui e explicat.
        best = None
        if not blocat(m):
            for eticheta, cheie, _prag in MARKETS:
                p = m.get(cheie)
                if p is not None and (best is None or p > best[0]):
                    best = (p, eticheta, cheie)
        maxima = (f'<span class="piata-max"><span data-i18n="{PIATA_KEY.get(best[2], "")}">{e(best[1])}</span> · {round(best[0] * 100)}%</span>'
                  if best else '<span class="muted">—</span>')
        necal = "" if m.get("calibrated") else ' <span class="warn-tag" data-i18n="ligi.necal">necalibrată</span>'
        cand = f"{dt.strftime('%d.%m')} <span class=\"muted\">{dt.strftime('%H:%M')}</span>"
        meci = f"<strong>{e(m['home_team'])}</strong> – <strong>{e(m['away_team'])}</strong>{necal}"
        meci += samples.fixture_link(public, m.get("fixture_id"), "ro")
        if blocat(m):
            randuri.append(f"""        <tr class="rand-blocat">
          <td>{cand}</td>
          <td>{meci}</td>
          <td colspan="4" class="blocat-note" data-i18n="ligi.blocat">probabilitățile acestui meci sunt pentru abonați</td>
          <td><a href="../index.html?lang=ro#abonament-basic" class="blocat-link">Basic</a></td>
        </tr>""")
        else:
            randuri.append(f"""        <tr class="rand-liber">
          <td>{cand}</td>
          <td>{meci} <span class="free-tag" data-i18n="ligi.free.azi">✓ GRATUIT AZI</span></td>
          <td>{round(m['prob_home'] * 100)}% · {round(m['prob_draw'] * 100)}% · {round(m['prob_away'] * 100)}%</td>
          <td>{round(m['prob_over_1_5'] * 100)}%</td>
          <td>{round(m['prob_over_2_5'] * 100)}%</td>
          <td>{round(m['prob_btts'] * 100)}%</td>
          <td>{maxima}</td>
        </tr>""")
    return f"""    <div class="calibration-card">
      <table>
        <thead><tr>
          <th data-i18n="ligi.tm.cand">Când</th><th data-i18n="ligi.tm.meci">Meci</th><th>1 · X · 2</th>
          <th data-i18n="ligi.tm.o15">Peste 1.5</th><th data-i18n="ligi.tm.o25">Peste 2.5</th><th data-i18n="ligi.tm.btts">Ambele</th><th data-i18n="ligi.tm.max">Cea mai probabilă piață</th>
        </tr></thead>
        <tbody>
{chr(10).join(randuri)}
        </tbody>
      </table>
      <p class="muted" style="font-size:.82rem" data-i18n="ligi.tm.nota">Ora e cea a României. Probabilitățile sunt cele calibrate empiric, nu ieșirea brută a modelului. Ultima coloană arată doar care dintre piețele urmărite are cea mai mare probabilitate calculată — e o descriere a ieșirii modelului, nu o recomandare, iar un procent mare rămâne o probabilitate, nu o certitudine. Modelul calculează toate meciurile din listă; pe site publicăm gratuit 5 pe zi, iar restul probabilităților ajung la <a href="../index.html#abonament">abonați</a>.</p>
    </div>"""


def profil_calibrare(intrare: dict | None, nume: str, n_marcate: int = 0,
                     n_total: int = 0, *, nume_i18n: str, vars_en: str) -> str:
    if not intrare:
        return ('<p class="muted" data-i18n="ligi.prof.fara">Această ligă nu are încă un profil de calibrare propriu '
                '(pragul e de minimum 80 de meciuri în backtest). Probabilitățile rămân '
                'calibrate global.</p>')
    n, bias, ok = intrare["n"], intrare["bias_pp"], intrare["calibrated"]
    directie = ('<span data-i18n="ligi.prof.mai_multe">mai multe</span>' if bias > 0 else '<span data-i18n="ligi.prof.mai_putine">mai puține</span>')
    marker = ('<span class="ok-tag" data-i18n="ligi.cal.ok">✓ calibrată</span>' if ok
              else '<span class="warn-tag" data-i18n="ligi.cal.slaba">calibrare slabă</span>')
    _vars_expl = _v({"n": n_meciuri(n), "liga": nume_i18n, "bias": zecimal(abs(bias)), "dir": directie})
    explicatie = (
        f'<span data-i18n="ligi.prof.expl" data-i18n-vars=\'{_vars_expl}\'{vars_en}>'
        f"Pe backtest-ul de calibrare (ianuarie–mai 2026, ratings înghețate la 31 decembrie "
        f"2025), modelul a văzut <strong>{n_meciuri(n)}</strong> din {e(nume)}. "
        f"Golurile pe care le aștepta erau cu <strong>{zecimal(abs(bias))}%</strong> {directie} "
        f"decât cele marcate efectiv — exact abaterea pe care o corectează calibrarea per-ligă.</span>"
    )
    if ok:
        verdict = ('<span data-i18n="ligi.prof.ok">Abaterea intră în pragul de ±10% pe care îl cerem ca să considerăm profilul '
                   "de goluri al ligii validat separat, nu doar acoperit de calibrarea globală.</span>")
    else:
        verdict = ('<span data-i18n="ligi.prof.nu">Abaterea depășește pragul de ±10%, așa că marcăm liga explicit ca având '
                   "calibrare slabă: probabilitățile rămân calibrate global, dar profilul ei "
                   "propriu nu e validat separat. Preferăm să scrie asta pe pagină decât să nu "
                   "știi.</span>")
    # Cele două „calibrări" vin din surse diferite: marcajul de pe fiecare meci ține de
    # lista strictă de ligi verificate, iar profilul de mai sus de abaterea de goluri din
    # backtest. Când nu spun același lucru, o scriem — altfel pagina pare că se contrazice.
    lamurire = ""
    if ok and n_total and n_marcate == n_total:
        lamurire = (
            '<p class="muted" data-i18n="ligi.prof.lamurire">De ce apar totuși meciurile de mai sus cu '
            '<span class="warn-tag">necalibrată</span>: sunt două criterii diferite. Marcajul '
            "de pe meci arată că liga nu e în lista strictă de campionate cu calibrare verificată "
            "separat, folosită de site pentru acel semn. Profilul de aici măsoară altceva — "
            "abaterea golurilor așteptate față de cele marcate, pe backtest. Le arătăm pe "
            "amândouă, cu criteriul lor cu tot, în loc să alegem varianta care sună mai bine.</p>"
        )
    return f"<p>{explicatie} {marker}</p><p>{verdict}</p>{lamurire}"


def jurnal_liga(zile: list[dict], tara: str, liga: str) -> str:
    """Ce a ieșit din predicțiile deja rezolvate PE ACEASTĂ LIGĂ.

    Sub PRAG_TIER_MIN nu se dă niciun verdict — eșantionul e prea mic ca să
    însemne ceva, iar a-l prezenta ca performanță ar fi exact greșeala pe care
    regulile de sample o interzic.
    """
    wins = losses = 0
    per_piata: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for zi in zile:
        for m in zi.get("matches", []):
            if m.get("country") != tara or m.get("league") != liga:
                continue
            for p in m.get("picks", []):
                if p["outcome"] == "WIN":
                    wins += 1
                    per_piata[p["market"]][0] += 1
                elif p["outcome"] == "LOSS":
                    losses += 1
                    per_piata[p["market"]][1] += 1
    n = wins + losses
    if n == 0:
        if not zile:
            return '<p class="muted" data-i18n="league.unavailable">Bilanțul recent nu este disponibil.</p>'
        return ('<p class="muted" data-i18n="league.empty">'
                'În acest interval nu apar predicții verificate pentru competiție.</p>')
    hit = wins / n * 100
    wlo = wilson_lo(wins, n)
    randuri = "".join(
        f"<tr><td>{e(k)}</td><td>{v[0] + v[1]}</td>"
        f'<td class="num-win">{v[0]}</td><td class="num-loss">{v[1]}</td></tr>'
        for k, v in sorted(per_piata.items(), key=lambda x: -(x[1][0] + x[1][1]))
    )
    tabel = (f'<table class="cumulat-table"><thead><tr><th data-i18n="ligi.jur.th.piata">Piață</th><th>N</th>'
             f"<th>WIN</th><th>LOSS</th></tr></thead><tbody>{randuri}</tbody></table>")
    if n < PRAG_TIER_MIN:
        _vj = _v({"n": str(n), "w": str(wins), "l": str(losses), "prag": str(PRAG_TIER_MIN)})
        nota = (f'<p data-i18n="ligi.jur.putine" data-i18n-vars=\'{_vj}\'><strong>{n}</strong> {plural(n, "predicție rezolvată", "predicții rezolvate")} '
                f'în acest interval ({wins} {plural(wins, "nimerită", "nimerite")}, '
                f'{losses} {plural(losses, "ratată", "ratate")}). '
                f"<strong>Prea puține pentru un verdict</strong>: sub "
                f"{PRAG_TIER_MIN} de rezultate, procentul e zgomot, nu performanță, așa că nu "
                f"îl prezentăm ca atare. Cifra care contează acum e cea globală, de pe "
                f'<a href="../track-record.html">track record</a>.</p>')
    else:
        _vj = _v({"n": str(n), "w": str(wins), "l": str(losses), "hit": zecimal(hit), "wlo": zecimal(wlo)})
        nota = (f'<p data-i18n="ligi.jur.ok" data-i18n-vars=\'{_vj}\'><strong>{n}</strong> predicții rezolvate: {wins} '
                f'{plural(wins, "nimerită", "nimerite")}, {losses} '
                f'{plural(losses, "ratată", "ratate")} '
                f"— <strong>{hit:.1f}%</strong>, cu un minim statistic (Wilson 95%) de "
                f"<strong>{wlo:.1f}%</strong>. Eșantionul e încă mic; îl publicăm pentru că e "
                f"real, nu pentru că e concludent.</p>")
    return nota + tabel



def nume_scurt(nume: str) -> str:
    """„Premier League (Anglia)" → „Premier League"; țara rămâne doar unde numele ligii e ambiguu între țări
    („Premier League (Rusia)" → „Premier League Rusia", „Liga 1 (SuperLiga României)" → „Liga 1 România")."""
    m = re.match(r"^(.*?)\s*\((.*?)\)\s*$", nume)
    if not m:
        return nume
    liga, tara = m.group(1).strip(), m.group(2).strip()
    if liga not in TARA_IMPLICITA:              # ligă cu nume unic (Championship, La Liga…) → fără țară
        return liga
    implicit = TARA_IMPLICITA[liga]
    if implicit is not None and tara == implicit:   # Premier League (Anglia), Serie A (Italia)…
        return liga
    return f"{liga} {TARA_SCURTA.get(tara, tara)}"  # Liga 1 România, Serie A Brazilia, Premier League Rusia


# liga → țara pentru care numele se folosește FĂRĂ țară (celelalte țări primesc numele scurt al țării)
TARA_IMPLICITA = {"Premier League": "Anglia", "Serie A": "Italia", "Bundesliga": "Germania", "Liga 1": None, "Liga 2": None, "Super League": None, "Primera Division": None, "Liga I": None}
TARA_SCURTA = {"SuperLiga României": "România"}

def nume_liga_i18n(nume: str, tara_sursa: str, *, scurt: bool = False) -> str:
    """Dă bootstrapului numele federației din date pentru localizarea țării."""
    liga, separator, tara = nume.removesuffix(")").rpartition(" (")
    if not separator:
        return e(nume)
    if scurt and nume_scurt(nume) == liga:
        return e(liga)
    afisata = TARA_SCURTA.get(tara, tara) if scurt else tara
    eticheta = f'<span data-country-label="{e(tara_sursa)}">{e(afisata)}</span>'
    return f"{e(liga)} {eticheta}" if scurt else f"{e(liga)} ({eticheta})"


# Pairs of public editions, between divisions or nearby competitions.
# Resolve slugs against LEAGUES first, so retired pages cannot leave a dangling link.
RELATED = (
    ("romania-liga-1", "romania-liga-2"),
    ("anglia-championship", "anglia-league-one"),
    ("anglia-league-one", "anglia-league-two"),
    ("austria-bundesliga", "elvetia-super-league"),
    ("germania-bundesliga", "elvetia-super-league"),
    ("brazilia-serie-a", "argentina-liga-profesional"),
    ("uefa-champions-league", "uefa-europa-league"),
    ("polonia-ekstraklasa", "ucraina-premier-league"),
    ("germania-bundesliga", "germania-2-bundesliga"),
    ("belgia-jupiler-pro-league", "olanda-eredivisie"),
)


def related_leagues(slug: str, *, english: bool) -> str:
    import gen_seo_pages_en as EN

    related = {other for pair in RELATED if slug in pair for other in pair if other != slug}
    links = []
    for _, _, target, name in LEAGUES:
        if target in related:
            path = EN.slug_en(target) if english else target
            text = EN.nume_en(name) if english else nume_scurt(name)
            links.append(f'<a href="{e(path)}.html">{e(text)}</a>')
    if not links:
        return ""
    title = results.label("league.more", "Alte competiții", "Related competitions", english)
    return f'<div class="league-related"><h3>{title}</h3>{"".join(links)}</div>'


def pagina_liga(tara: str, liga: str, slug: str, nume: str, *,
                meciuri: list[dict], cal: dict | None, zile: list[dict],
                examples: list[results.Example] | None = None) -> str:
    import gen_seo_pages_en as EN

    canonical = f"{BASE}/predictii/{slug}.html"
    n_meci = len(meciuri)
    nume_i18n = nume_liga_i18n(nume, tara)
    nume_scurt_i18n = nume_liga_i18n(nume, tara, scurt=True)
    vars_en = f" data-i18n-vars-en='{_v({'liga': e(EN.nume_long(nume))})}'"
    vars_scurt_en = f" data-i18n-vars-en='{_v({'liga': e(EN.nume_en(nume))})}'"
    vars_liga = _v({"liga": nume_i18n})

    libere = [m for m in meciuri if not blocat(m)]
    if meciuri:
        prima = min(datetime.fromisoformat(m["match_date"].replace("Z", "+00:00")) for m in meciuri)
        _iso = prima.astimezone(TZ).date().isoformat()
        _n = n_meciuri(n_meci)
        rezumat = (f'<span data-i18n="ligi.rez.main" data-i18n-vars=\'{_v({"n": _n, "liga": nume_i18n, "z": str(FEREASTRA_ZILE), "data": f"<span data-date=\"{_iso}\">{data_ro(prima.astimezone(TZ))}</span>"})}\'{vars_en}>'
                   f"Modelul a analizat <strong>{_n}</strong> din {e(nume)} în următoarele {FEREASTRA_ZILE} zile, primul pe <span data-date=\"{_iso}\">{data_ro(prima.astimezone(TZ))}</span>.</span>")
        if libere:
            xg_mediu = sum(m["xg_home"] + m["xg_away"] for m in libere) / len(libere)
            if len(libere) == 1:
                rezumat += f' <span data-i18n="ligi.rez.xg1" data-i18n-vars=\'{{"xg":"{xg_mediu:.2f}"}}\'>Unul dintre ele este publicat integral și gratuit mai jos, cu golurile așteptate de model la <strong>{xg_mediu:.2f}</strong> pe partidă.</span>'
            else:
                rezumat += f' <span data-i18n="ligi.rez.xgN" data-i18n-vars=\'{{"k":"{len(libere)}","xg":"{xg_mediu:.2f}"}}\'>Dintre ele, {len(libere)} sunt publicate integral și gratuit mai jos, cu media golurilor așteptate de model la <strong>{xg_mediu:.2f}</strong> pe partidă.</span>'
        else:
            rezumat += ' <span data-i18n="ligi.rez.blocate">Predicțiile gratuite de azi sunt pe alte competiții; probabilitățile pentru meciurile de aici sunt disponibile abonaților. Programul, profilul de calibrare al ligii și jurnalul predicțiilor deja verificate rămân publice, mai jos.</span>'
        continut = tabel_meciuri(meciuri)
        descriere = (f"{n_meci} {plural(n_meci, 'meci', 'meciuri')} din {nume}: program, profil de "
                     f"calibrare și jurnalul predicțiilor verificate. Până la 5 predicții complete "
                     f"gratuite pe zi.")
    else:
        rezumat = ('<span data-i18n="league.noFixtures" '
                   f'data-i18n-vars=\'{{"z":"{FEREASTRA_ZILE}"}}\'>'
                   f'În programul nostru nu apar meciuri în următoarele {FEREASTRA_ZILE} zile.</span>')
        continut = ""
        descriere = (f"Predicții {nume} de la modelul POSEIDON: profilul de calibrare al ligii "
                     f"și jurnalul predicțiilor verificate. Acces gratuit.")

    program = f"""  <section>
    <h2 data-i18n="ligi.urmatoare" data-i18n-vars='{vars_liga}'{vars_en}>Meciurile următoare din {e(nume)}</h2>
{continut}
  </section>""" if continut else ""

    corp = f"""  <section class="intro">
    <div class="hero">
      <h1 class="hero-title" data-i18n="ligi.h1" data-i18n-vars='{_v({"liga": nume_scurt_i18n})}'{vars_scurt_en}>Predicții {e(nume_scurt(nume))}</h1>
      <p class="hero-sub" data-i18n="ligi.sub" data-i18n-vars='{vars_liga}'{vars_en}>Probabilități pentru meciurile din {e(nume)}, calculate de un model Poisson + Dixon-Coles și calibrate pe rezultate reale, publicate înainte de meci și verificabile după.</p>
      <p><a lang="en" hreflang="en" href="../en/predictions/{e(EN.slug_en(slug))}.html">Read in English</a></p>
      <p class="hero-free" data-i18n="ligi.hero.free">Până la 5 predicții complete gratuite pe zi · fără cont · fără reclame · zero link-uri către case de pariuri</p>
    </div>
    <p>{rezumat}</p>
  </section>

{program}
{results.archive_panel(examples or [], False)}
  <section>
    <h2 data-i18n="league.recent">Bilanțul recent al predicțiilor</h2>
{results.window_label(zile, False)}
{jurnal_liga(zile, tara, liga)}
  </section>

  <section>
    <h2 data-i18n="ligi.cunoaste">Cât de bine cunoaște modelul această ligă</h2>
{profil_calibrare(cal, nume, sum(1 for m in meciuri if not m.get("calibrated")), n_meci, nume_i18n=nume_i18n, vars_en=vars_en)}
    <p class="muted" data-i18n="ligi.metoda">Metoda completă, cu ce corectăm și ce nu, e pe pagina de <a href="../metodologie.html">metodologie</a>.</p>
{related_leagues(slug, english=False)}
  </section>

  <section class="plans-free" style="margin-top:26px" data-i18n="ligi.plans">
    În fiecare zi publicăm gratuit până la 5 predicții complete, plus track record-ul integral — inclusiv
    meciurile pe care le-am ratat. Restul predicțiilor zilei, livrarea pe Discord și analizele scrise
    pentru meciurile selectate sunt la <a href="../index.html#abonament">abonamente</a>.
    Restul ligilor: <a href="index.html">toate paginile pe ligi</a>.
  </section>

  <p class="pro-disclaimer" data-i18n="repere.disclaimer">Probabilități calibrate empiric · informativ · nu sfat de pariere · 18+</p>
"""
    ld = breadcrumb([("POSEIDON", f"{BASE}/"),
                     ("Predicții pe ligi", f"{BASE}/predictii/index.html"),
                     (f"Predicții {nume}", canonical)])
    # 1 oct 2026 (întrebarea 5, ChatGPT): titlul prinde intenția de căutare „predicții <ligă>" + probabilități + anul; H1 scurt, subtitlul numește liga
    titlu = f"Predicții {nume_scurt(nume)} {datetime.now().year} | Probabilități și meciuri"
    if len(titlu) > 62:
        titlu = f"Predicții {nume_scurt(nume)} {datetime.now().year} | Probabilități"
    return shell(titlu=titlu,
                 descriere=descriere, canonical=canonical, corp=corp, adancime=1,
                 jsonld=ld, alternate_en=EN.url_en(slug), etichete_tari=tara != "World", league_page=True)


def pagina_hub(randuri: list[dict]) -> str:
    canonical = f"{BASE}/predictii/index.html"
    cu_meci = [r for r in randuri if r["n"] > 0]
    total = sum(r["n"] for r in randuri)
    lista = "".join(
        f'      <tr><td><a href="{r["slug"]}.html" data-i18n="ligi.row.pred" data-i18n-vars=\'{{"liga":"{e(r["nume"])}"}}\'>Predicții {e(r["nume"])}</a></td>'
        f'<td>{r["n"] or "—"}</td>'
        f'<td>{"<span class=\"ok-tag\" data-i18n=\"ligi.cal.ok\">✓ calibrată</span>" if r["cal_ok"] else "<span class=\"warn-tag\" data-i18n=\"ligi.cal.slaba\">calibrare slabă</span>" if r["cal_ok"] is False else "<span class=\"muted\">—</span>"}</td></tr>'
        for r in randuri
    )
    corp = f"""  <section class="intro">
    <div class="hero">
      <h1 class="hero-title" data-i18n="ligi.index.h1">Predicții fotbal pe ligi</h1>
      <p class="hero-sub" data-i18n="ligi.index.sub">Câte o pagină pentru fiecare campionat urmărit îndeaproape: meciurile următoare cu probabilități calibrate, profilul de calibrare al ligii și ce a ieșit din predicțiile deja rezolvate.</p>
      <p><a lang="en" hreflang="en" href="../en/predictions/index.html">Read in English</a></p>
      <p class="hero-free" data-i18n="ligi.hero.free">Până la 5 predicții complete gratuite pe zi · fără cont · fără reclame · zero link-uri către case de pariuri</p>
    </div>
    <p data-i18n="ligi.index.rez" data-i18n-vars='{{"t":"{total}","z":"{FEREASTRA_ZILE}","a":"{len(cu_meci)}","u":"{len(randuri)}"}}'>În acest moment sunt <strong>{total}</strong> meciuri programate în următoarele {FEREASTRA_ZILE} zile pe cele <strong>{len(cu_meci)}</strong> ligi cu program activ, din {len(randuri)} urmărite. Modelul analizează zilnic mult mai multe competiții — lista completă, cu filtre, e pe <a href="../index.html">pagina principală</a>.</p>
  </section>

  <section>
    <h2 data-i18n="ligi.toate">Toate ligile urmărite</h2>
    <div class="calibration-card">
      <table>
        <thead><tr><th data-i18n="ligi.th.liga">Ligă</th><th data-i18n="ligi.th.meciuri" data-i18n-vars='{{"z":"{FEREASTRA_ZILE}"}}'>Meciuri în {FEREASTRA_ZILE} zile</th><th data-i18n="ligi.th.cal">Calibrare</th></tr></thead>
        <tbody>
{lista}
        </tbody>
      </table>
    </div>
    <p class="muted" data-i18n="ligi.nota.cal">„Calibrare" arată dacă profilul de goluri al ligii e validat separat, pe minimum 80 de meciuri de backtest, cu abatere sub ±10%. Ligile fără profil propriu folosesc calibrarea globală.</p>
  </section>

  <section>
    <h2 data-i18n="ligi.arhiva.h">Arhiva pe zile</h2>
    <p data-i18n="ligi.arhiva.p">Fiecare zi din jurnal are pagina ei: ce s-a prezis dimineața și ce a ieșit după meciuri, inclusiv predicțiile ratate. <a href="arhiva/index.html">Vezi arhiva</a>.</p>
  </section>

  <p class="pro-disclaimer" data-i18n="repere.disclaimer">Probabilități calibrate empiric · informativ · nu sfat de pariere · 18+</p>
"""
    ld = breadcrumb([("POSEIDON", f"{BASE}/"), ("Predicții pe ligi", canonical)])
    return shell(titlu="Predicții fotbal pe ligi | POSEIDON",
                 descriere=("Predicții pe ligi: Premier League, La Liga, Serie A, Bundesliga, "
                            "Ligue 1, Liga 1 și încă 30 de campionate, cu probabilități "
                            "calibrate empiric."),
                 canonical=canonical, corp=corp, adancime=1, jsonld=ld, alternate_en=f"{BASE}/en/predictions/index.html")


def pagina_zi(zi: dict) -> str:
    d = zi["date"]
    canonical = f"{BASE}/predictii/arhiva/{d}.html"
    t = zi.get("totals", {})
    wins, losses = t.get("wins", 0), t.get("losses", 0)
    n = wins + losses
    randuri = []
    for m in sorted(zi.get("matches", []), key=lambda x: x.get("time", "")):
        if echipa_exclusa({"home_team": m.get("home", ""), "away_team": m.get("away", ""),
                           "country": m.get("country", ""), "league": m.get("league", "")}):
            continue
        scor = (f'{m["ft_h"]}-{m["ft_a"]}' if m.get("ft_h") is not None else "—")
        picks = " ".join(
            f'<span class="pick-row {"pick-loss" if p["outcome"] == "LOSS" else "pick-pending" if p["outcome"] == "PENDING" else ""}">'
            f'{"✅" if p["outcome"] == "WIN" else "❌" if p["outcome"] == "LOSS" else "⏳"} '
            f'{e(p["market"])} {p["prob"]}%</span>'
            for p in m.get("picks", [])
        )
        randuri.append(
            f'        <tr><td>{e(m.get("time", ""))}</td>'
            f'<td><strong>{e(m.get("home", ""))}</strong> – <strong>{e(m.get("away", ""))}</strong>'
            f'<br><span class="muted" style="font-size:.82rem">{e(m.get("country", ""))} · {e(m.get("league", ""))}</span></td>'
            f"<td>{scor}</td><td>{picks}</td></tr>"
        )
    if not randuri:
        return ""
    if n:
        hit = wins / n * 100
        antet = (f'<span data-i18n="ligi.zi.antet" data-i18n-vars=\'{_v({"n": str(n), "w": str(wins), "l": str(losses), "hit": f"{hit:.1f}"})}\'>Din <strong>{n}</strong> predicții rezolvate în această zi, '
                 f'<strong>{wins}</strong> s-au adeverit și <strong>{losses}</strong> nu — '
                 f"{hit:.1f}%. Ratările rămân în tabel; nu ștergem zilele slabe.</span>")
    else:
        antet = ('<span data-i18n="ligi.zi.antet0">Predicțiile acestei zile nu erau încă rezolvate la ultima actualizare a '
                 "paginii. Reveniți după ce se joacă meciurile.</span>")
    corp = f"""  <section class="intro">
    <div class="hero">
      <h1 class="hero-title" data-i18n="ligi.zi.h1" data-i18n-vars='{_v({"data": f'<span data-date="{d}">{data_ro(d)}</span>'})}'>Predicții fotbal <span data-date="{d}">{data_ro(d)}</span></h1>
      <p class="hero-sub" data-i18n="ligi.zi.sub">Predicțiile publicate în dimineața acelei zile, exact cum au fost înghețate, alături de rezultatul real.</p>
    </div>
    <p>{antet}</p>
  </section>

  <section>
    <h2 data-i18n="ligi.zi.h2" data-i18n-vars='{_v({"data": f'<span data-date="{d}">{data_ro(d, cu_zi=True)}</span>'})}'>Predicții și rezultate — <span data-date="{d}">{data_ro(d, cu_zi=True)}</span></h2>
    <div class="calibration-card">
      <table>
        <thead><tr><th data-i18n="ligi.zi.th.ora">Ora</th><th data-i18n="ligi.tm.meci">Meci</th><th data-i18n="ligi.zi.th.scor">Scor</th><th data-i18n="ligi.zi.th.pred">Predicții</th></tr></thead>
        <tbody>
{chr(10).join(randuri)}
        </tbody>
      </table>
    </div>
  </section>

  <section class="plans-free" style="margin-top:26px">
    Predicțiile gratuite ale zilei curente sunt pe <a href="../../index.html">pagina principală</a>.
    Arhiva rămâne publică integral, cu tot cu ratări. Restul arhivei: <a href="index.html">zi cu zi</a>. Pe ligi:
    <a href="../index.html">paginile de campionat</a>.
  </section>

  <p class="pro-disclaimer" data-i18n="repere.disclaimer">Probabilități calibrate empiric · informativ · nu sfat de pariere · 18+</p>
"""
    ld = breadcrumb([("POSEIDON", f"{BASE}/"),
                     ("Predicții pe ligi", f"{BASE}/predictii/index.html"),
                     ("Arhivă", f"{BASE}/predictii/arhiva/index.html"),
                     (f"Predicții {data_ro(d)}", canonical)])
    # 1 oct 2026 (Search Console): căutările cu nume de echipe cad pe istoric → titlul și descrierea spun „rezultate + predicții
    # verificate” și numesc meciurile zilei cu scorul, ca pagina zilei să fie răspunsul direct.
    jucate = [m for m in sorted(zi.get("matches", []), key=lambda x: x.get("time", "")) if m.get("ft_h") is not None
              and not echipa_exclusa({"home_team": m.get("home", ""), "away_team": m.get("away", ""), "country": m.get("country", ""), "league": m.get("league", "")})]
    exemple = ", ".join(f'{m["home"]} – {m["away"]} {m["ft_h"]}-{m["ft_a"]}' for m in jucate[:3])
    titlu = f"Rezultate și predicții verificate {data_ro(d)} | POSEIDON"
    descriere = (f"{n} predicții rezolvate pe {data_ro(d)}: {exemple}. Probabilitățile înghețate înainte de meci, lângă scorul real, inclusiv cele ratate."
                 if exemple else f"Predicțiile POSEIDON pentru {data_ro(d)}, înghețate înainte de meciuri, alături de rezultatele reale — inclusiv predicțiile ratate.")
    if len(descriere) > 158:
        descriere = descriere[:155].rsplit(",", 1)[0] + "…"
    return shell(titlu=titlu, descriere=descriere, canonical=canonical, corp=corp, adancime=2, jsonld=ld)


def zile_publicate(director: Path) -> list[str]:
    """Datele publicate, inclusiv zilele ieșite din fereastra jurnalului."""
    zile = []
    for f in director.glob("????-??-??.html"):
        try:
            zi = date.fromisoformat(f.stem)
        except ValueError:
            continue
        if f.is_file() and zi.isoformat() == f.stem:
            zile.append(f.stem)
    return sorted(zile, reverse=True)


def pagina_arhiva(zile: list[str]) -> str:
    canonical = f"{BASE}/predictii/arhiva/index.html"
    luni = defaultdict(list)
    for zi in zile:
        luni[zi[:7]].append(
            f'        <li><a href="{zi}.html"><time datetime="{zi}" data-date="{zi}">{data_ro(zi)}</time></a></li>'
        )
    grupuri = []
    for index, (luna, linkuri) in enumerate(luni.items()):
        an, nr_lunii = luna.split("-")
        deschis = " open" if index == 0 else ""
        grupuri.append(f"""    <details class="archive-month"{deschis}>
      <summary><time datetime="{luna}" data-month="{luna}">{RO_MONTHS[int(nr_lunii)]} {an}</time></summary>
      <ul class="arhiva-list">
{chr(10).join(linkuri)}
      </ul>
    </details>""")
    corp = f"""  <section class="intro">
    <div class="hero">
      <h1 class="hero-title" data-i18n="ligi.arh.h1">Arhiva predicțiilor, zi cu zi</h1>
      <p class="hero-sub" data-i18n="ligi.arh.sub">Fiecare zi păstrează predicțiile exact cum au fost publicate dimineața, cu rezultatul real alături. Nimic nu se rescrie după meci.</p>
    </div>
    <p data-i18n="ligi.arh.p" data-i18n-vars='{{"n":"{len(zile)}"}}'>Sunt <strong>{len(zile)}</strong> zile în arhiva publică. Tabelul cumulat pe piețe e pe <a href="../../istoric.html">istoric</a>, iar calibrarea completă pe <a href="../../track-record.html">track record</a>.</p>
  </section>

  <section>
    <h2 data-i18n="ligi.zile.h">Zile arhivate</h2>
{chr(10).join(grupuri)}
  </section>

  <p class="pro-disclaimer" data-i18n="repere.disclaimer">Probabilități calibrate empiric · informativ · nu sfat de pariere · 18+</p>
"""
    ld = breadcrumb([("POSEIDON", f"{BASE}/"),
                     ("Predicții pe ligi", f"{BASE}/predictii/index.html"),
                     ("Arhivă", canonical)])
    return shell(titlu="Arhiva predicțiilor, zi cu zi | POSEIDON",
                 descriere=("Arhiva zilnică a predicțiilor POSEIDON: ce s-a prezis în fiecare "
                            "dimineață și ce a ieșit după meciuri, fără retușuri."),
                 canonical=canonical, corp=corp, adancime=2, jsonld=ld)


def scrie_legaturi_index(randuri: list[dict]) -> None:
    """Legături din meciuri.html către paginile de ligă.

    Fără ele, paginile generate n-ar fi legate de nicăieri: sitemap-ul le anunță,
    dar link-urile interne sunt cele care le dau greutate și le țin crawl-uite.
    Blocul e generat din aceeași whitelist ca paginile, deci nu poate rămâne în urmă.
    """
    if not INDEX.exists():
        return
    html_src = INDEX.read_text()
    if LINKS_START not in html_src or LINKS_END not in html_src:
        print(f"[gen_seo_pages] markerii {LINKS_START} lipsesc din meciuri.html — sar peste "
              "legăturile interne", file=sys.stderr)
        return
    cu_meci = [r for r in randuri if r["n"] > 0]
    lista = "".join(
        f'      <li><a href="predictii/{r["slug"]}.html">{e(r["nume"])}</a>'
        f'<span class="liga-n">{r["n"]}</span></li>\n'
        for r in cu_meci
    )
    bloc = f"""{LINKS_START}
  <section class="ligi-links">
    <h2 data-i18n="ligilinks.h2">Predicții pe ligi</h2>
    <p data-i18n="ligilinks.p" data-i18n-vars='{{"z":"{FEREASTRA_ZILE}"}}'>Fiecare campionat urmărit are pagina lui: meciurile următoare cu probabilitățile
    calibrate, profilul de calibrare al ligii și ce a ieșit din predicțiile deja rezolvate.
    Cifra din dreptul ligii = meciuri programate în următoarele {FEREASTRA_ZILE} zile.</p>
    <ul class="ligi-grid">
{lista}    </ul>
    <p class="muted" data-i18n="ligilinks.foot"><a href="predictii/index.html">Toate ligile urmărite</a> ·
    <a href="predictii/arhiva/index.html">arhiva zi cu zi</a> ·
    <a href="statistici-pariuri.html">statistici pariuri: cât de des se adeveresc cotele</a></p>
  </section>
  {LINKS_END}"""
    INDEX.write_text(re.sub(re.escape(LINKS_START) + r".*?" + re.escape(LINKS_END),
                            lambda _: bloc, html_src, flags=re.S))


# ───────────────────────────── sitemap ─────────────────────────────

# These pages display daily data loaded after the HTML is served.
PAGE_DATA = {
    "index.html": ("data/predictions.json", "data/public-pro-samples.json", "data/home-last-result.json"),
    "meciuri.html": ("data/predictions.json", "data/citire.json"),
    "istoric.html": ("data/history.json",),
    "simulator.html": ("data/history.json",),
}


def page_modifications(paths):
    """Use actual content changes. A checkout or an identical regeneration is irrelevant."""
    history = {}
    if not (SITE / ".git").exists():
        return history
    def git(*args):
        return subprocess.check_output(["git", "-C", str(SITE), *args], text=True)
    spec = ["*.html", *sorted({source for sources in PAGE_DATA.values() for source in sources})]
    dirty = set(git("diff", "--name-only", "HEAD", "--", *spec).splitlines())
    dirty.update(git("ls-files", "--others", "--exclude-standard", "--", *spec).splitlines())
    current = azi().date().isoformat()
    history.update(dict.fromkeys(dirty, current))
    # Stop traversing history as soon as all still-relevant files have a commit.
    needed = paths - dirty
    with subprocess.Popen(["git", "-C", str(SITE), "log", "--format=%cs", "--name-only",
                           "--no-renames", "--", *spec], stdout=subprocess.PIPE, text=True) as proc:
        commit_day = None
        for line in proc.stdout:
            line = line.rstrip("\n")
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", line):
                commit_day = line
            elif line in needed:
                history[line] = commit_day
                needed.remove(line)
            if not needed:
                break
        proc.stdout.close()
    return history


def scrie_sitemap(pagini: list[tuple[str, str, str]]) -> None:
    paths = {loc: loc.removeprefix(BASE + "/") or "index.html" for loc, _, _ in pagini}
    sources = {loc: (path, *PAGE_DATA.get(path, ())) for loc, path in paths.items()}
    modified = page_modifications({path for group in sources.values() for path in group
                                   if (SITE / path).is_file()})
    entries = []
    for loc, freq, priority in pagini:
        last = max((modified.get(path) or "" for path in sources[loc]), default="")
        stamp = f"    <lastmod>{last}</lastmod>\n" if last else ""
        entries.append(f"  <url>\n    <loc>{loc}</loc>\n{stamp}"
                       f"    <changefreq>{freq}</changefreq>\n    <priority>{priority}</priority>\n  </url>")
    body = ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(entries) + "\n</urlset>\n")
    samples.write_if_changed(SITEMAP, body.encode())


# ───────────────────────────── main ─────────────────────────────

def main() -> int:
    pred = citeste("predictions.json")
    cal = citeste("calibration.json")
    hist = citeste("history.json")
    if not pred:
        print("[gen_seo_pages] predictions.json indisponibil — abort", file=sys.stderr)
        return 1

    meciuri = pred["matches"] if isinstance(pred, dict) else pred
    cal_map = {
        (liga["country"], liga["league"]): liga for liga in (cal or {}).get("leagues", [])
    }
    zile = (hist or {}).get("days", [])

    acum = azi()
    limita = acum + timedelta(days=FEREASTRA_ZILE)
    per_liga: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for m in meciuri:
        if echipa_exclusa(m):
            continue
        try:
            dt = datetime.fromisoformat(m["match_date"].replace("Z", "+00:00"))
        except (KeyError, ValueError, TypeError, AttributeError):
            continue
        if dt.tzinfo is None or not (acum - timedelta(hours=3) <= dt <= limita):
            continue
        per_liga[(m["country"], m["league"])].append(m)
    for v in per_liga.values():
        v.sort(key=lambda x: x["match_date"])

    OUT.mkdir(exist_ok=True)
    ARH.mkdir(exist_ok=True)

    pagini = [(f"{BASE}/", "daily", "1.0"),
              (f"{BASE}/istoric.html", "daily", "0.8"),
              (f"{BASE}/track-record.html", "daily", "0.8"),
              (f"{BASE}/analize/index.html", "daily", "0.8"),                 # 1 oct 2026 — arhiva analizelor Pro cu verificarea de a doua zi
              (f"{BASE}/simulator.html", "weekly", "0.8"),
              (f"{BASE}/metodologie.html", "monthly", "0.6"),
              (f"{BASE}/meciuri.html", "daily", "0.8"),
              (f"{BASE}/terms.html", "yearly", "0.3"),
              (f"{BASE}/privacy.html", "yearly", "0.3"),
              (f"{BASE}/predictii/index.html", "daily", "0.9"),
              (f"{BASE}/statistici-pariuri.html", "weekly", "0.8"),          # 1 oct 2026 — pagina pe interogările reale din Search Console
              (f"{BASE}/en/betting-odds-statistics.html", "weekly", "0.7")]
    pagini.extend(
        (f"{BASE}/analize/{zi}.html", "monthly", "0.5")
        for zi in reversed(zile_publicate(SITE / "analize"))
    )

    # Refresh the public daily tables first so the two languages see identical results.
    zile_scrise = 0
    for zi in sorted(zile, key=lambda z: z["date"], reverse=True):
        if zi["date"] > acum.date().isoformat():
            continue                                  # ziua viitoare n-are ce arăta
        if zile_scrise >= ARHIVA_ZILE:
            break
        pag = pagina_zi(zi)
        if not pag:
            continue
        (ARH / f'{zi["date"]}.html').write_text(pag)
        zile_scrise += 1

    recent = results.recent_days(hist or {}, acum.date())
    examples = results.examples(ARH, acum.date())
    randuri_hub = []
    for tara, liga, slug, nume in LEAGUES:
        lst = per_liga.get((tara, liga), [])
        intrare = cal_map.get((tara, liga))
        (OUT / f"{slug}.html").write_text(
            pagina_liga(tara, liga, slug, nume, meciuri=lst, cal=intrare, zile=recent,
                        examples=examples.get((tara, liga))))
        randuri_hub.append({"slug": slug, "nume": nume, "n": len(lst),
                            "cal_ok": intrare["calibrated"] if intrare else None})
        pagini.append((f"{BASE}/predictii/{slug}.html", "daily", "0.7"))

    (OUT / "index.html").write_text(pagina_hub(randuri_hub))
    scrie_legaturi_index(randuri_hub)
    try:                                         # 1 oct 2026 — paginile în engleză (best-effort: nu blochează publicarea RO)
        import gen_seo_pages_en as EN
        pagini.extend(EN.genereaza(per_liga, cal_map, recent, examples=examples, as_of=acum))
    except Exception as ex:  # noqa: BLE001
        print(f"[gen_seo_pages] paginile EN au eșuat: {ex}", file=sys.stderr)

    zile_arhiva = zile_publicate(ARH)
    (ARH / "index.html").write_text(pagina_arhiva(zile_arhiva), encoding="utf-8")
    pagini.extend((f"{BASE}/predictii/arhiva/{zi}.html", "weekly", "0.5") for zi in zile_arhiva)
    pagini.append((f"{BASE}/predictii/arhiva/index.html", "daily", "0.6"))

    public = samples.registry(SITE)
    samples.add_verified_results(SITE, public)
    pagini.extend((f"{BASE}/{samples.sample_path(r['fixture_id'], lang)}", "monthly", "0.7")
                  for r in public for lang in r["languages"])
    scrie_sitemap(pagini)
    print(f"[gen_seo_pages] OK — {len(LEAGUES)} pagini de ligă, {len(zile_arhiva)} zile de "
          f"arhivă, sitemap cu {len(pagini)} URL-uri")

    # Auditul catalog vs. promovare: paginile de mai jos există legitim ca intrări de
    # index, dar NU au voie în clipuri/captions. Tipărit la fiecare rulare ca divergența
    # dintre cele două liste să fie vizibilă, nu descoperită într-un clip publicat.
    doar_catalog = [nume for tara, liga, _, nume in LEAGUES if not is_public_league(tara, liga)]
    if doar_catalog:
        print(f"[gen_seo_pages] catalog-only ({len(doar_catalog)}/{len(LEAGUES)}) — pagini "
              f"legitime, dar NU pentru clipuri/captions: {', '.join(doar_catalog)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
