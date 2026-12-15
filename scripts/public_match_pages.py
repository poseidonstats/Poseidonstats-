"""Permanent pages for the single pre-match report cleared for public distribution."""
from __future__ import annotations

import html
import json
import os
import re
import tempfile
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from editorial_copy import corrected_sample_text, editorial_text, public_analysis_text

BASE = "https://poseidonstats.com"
REGISTRY = "data/public-pro-samples.json"
ARCHIVE_SLOT = "<!-- verified-match-result -->"
LOCALES = {"ro": "ro_RO", "en": "en_GB", "es": "es_ES", "it": "it_IT", "fr": "fr_FR", "id": "id_ID"}
LANG_NAMES = {"ro": "Română", "en": "English", "es": "Español", "it": "Italiano", "fr": "Français", "id": "Indonesia"}
# Page title, selection, context, comparison, caveats, publication, archive, CTA, terms.
COPY = {
    "ro": ("Analiză Pro gratuită", "Selecția editorială", "Contextul meciului", "Comparația cu restul ligii", "Ce merită urmărit", "Publicată", "Vezi meciul în arhivă", "Abonează-te la Pro", "20 USD/lună pe site · plată prin Patreon", "Informativ · 18+"),
    "en": ("Free Pro match analysis", "Editorial selection", "Match context", "Comparison with the rest of the league", "What to watch", "Published", "View the match in the archive", "Subscribe to Pro", "US$20/month on the website · payment via Patreon", "For information · 18+"),
    "es": ("Análisis Pro gratuito", "Selección editorial", "Contexto del partido", "Comparación con el resto de la liga", "Qué observar", "Publicado", "Ver el partido en el archivo", "Suscríbete a Pro", "20 USD/mes en la web · pago a través de Patreon", "Informativo · 18+"),
    "it": ("Analisi Pro gratuita", "Scelta editoriale", "Contesto della partita", "Confronto con il resto del campionato", "Da osservare", "Pubblicata", "Vedi la partita in archivio", "Abbonati a Pro", "20 USD/mese sul sito · pagamento tramite Patreon", "A scopo informativo · 18+"),
    "fr": ("Analyse Pro gratuite", "Sélection éditoriale", "Contexte du match", "Comparaison avec le reste du championnat", "Points à surveiller", "Publiée", "Voir le match dans les archives", "S’abonner à Pro", "20 USD/mois sur le site · paiement via Patreon", "À titre informatif · 18+"),
    "id": ("Analisis Pro gratis", "Pilihan editorial", "Konteks pertandingan", "Perbandingan dengan tim lain di liga", "Hal yang perlu diperhatikan", "Diterbitkan", "Lihat pertandingan di arsip", "Berlangganan Pro", "20 USD/bulan di situs · pembayaran melalui Patreon", "Untuk informasi · 18+"),
}
MONTHS = {
    "ro": "ianuarie februarie martie aprilie mai iunie iulie august septembrie octombrie noiembrie decembrie",
    "en": "January February March April May June July August September October November December",
    "es": "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre",
    "it": "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre",
    "fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre",
    "id": "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember",
}
SEASON_CUTOFF = {
    "ro": "Perioada de referință: de la începutul sezonului până la {day}.",
    "en": "Reference period: season start to {day}.",
    "es": "Periodo de referencia: desde el inicio de la temporada hasta el {day}.",
    "it": "Periodo di riferimento: dall’inizio della stagione al {day}.",
    "fr": "Période de référence : du début de la saison au {day}.",
    "id": "Periode acuan: sejak awal musim hingga {day}.",
}
LINK = {"ro": "Citește analiza gratuită", "en": "Read the free match analysis"}


def registry(site):
    path = site / REGISTRY
    return json.loads(path.read_text(encoding="utf-8"))["samples"] if path.exists() else []


def write_if_changed(path, contents):
    """Keep existing snapshots readable throughout a retry or an interrupted update."""
    if path.exists() and path.read_bytes() == contents:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    staging = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    try:
        with staging:
            staging.write(contents)
        os.chmod(staging.name, 0o644)
        os.replace(staging.name, path)
    finally:
        Path(staging.name).unlink(missing_ok=True)


def sample_path(fid, lang):
    return f"analize/meci/{int(fid)}/{lang}.html"


def fixture_link(fixtures, fid, lang):
    if type(fid) is not int or fid <= 0 or lang not in LINK:
        return ""
    record = fixtures.get(fid)
    anchor = ""
    if record and lang in record["languages"]:
        anchor = f'<br><a class="blocat-link" href="/{sample_path(fid, lang)}">{LINK[lang]}</a>'
    return f'<span data-pro-sample-link="{fid}">{anchor}</span>'


def archive_link(day, fid, lang):
    return f'<p class="result"><a href="../../{day}.html?lang={lang}#m{fid}">{COPY[lang][6]} →</a></p>'


def add_verified_results(site, records):
    # Check the actual released archive anchor. No final score is inferred.
    for day in {entry["day"] for entry in records}:
        archive = site / "analize" / f"{day}.html"
        if not archive.is_file():
            continue
        pending = []
        for entry in records:
            if entry["day"] == day:
                for lang in entry["languages"]:
                    path = site / sample_path(entry["fixture_id"], lang)
                    if path.is_file():
                        page = path.read_text(encoding="utf-8")
                        if ARCHIVE_SLOT in page:
                            pending.append((path, page, entry["fixture_id"], lang))
        if not pending:
            continue
        anchors = set(re.findall(r'(?:\bid="m|<option value="m)(\d+)"', archive.read_text(encoding="utf-8")))
        for path, page, fid, lang in pending:
            if str(fid) in anchors:
                write_if_changed(path, page.replace(ARCHIVE_SLOT, archive_link(day, fid, lang)).encode())


def social_image(match):
    from io import BytesIO
    from PIL import Image, ImageDraw
    from gen_x_card import font
    image = Image.new("RGB", (1200, 630), "#0a1c2b")
    draw = ImageDraw.Draw(image)
    draw.rectangle((70, 66, 140, 73), fill="#f3c85f")
    draw.text((70, 103), "POSEIDON STATS", font=font(32, True), fill="#f3c85f")
    for y, name in ((202, match["home"]), (320, match["away"])):
        size = 86
        while size > 14 and draw.textlength(name, font=font(size, True)) > 1060:
            size -= 3
        draw.text((70, y), name, font=font(size, True), fill="#f1f5f8")
    draw.text((70, 519), f"{match['league']}   ·   {match['match_date'][:10]}", font=font(31), fill="#b4c5d3")
    file = BytesIO()
    image.save(file, format="PNG")
    return file.getvalue()


def season_cutoff(public_item, kickoff, published_at):
    """Only date a season comparison tied to this fixture's frozen inputs."""
    inputs = (public_item.get("provenance") or {}).get("inputs", {})
    stats = inputs.get("cifre") or {}
    if ((inputs.get("match") or {}).get("fixture_id") != public_item["match"]["fixture_id"]
            or type(stats.get("sezon")) is not int):
        return None
    try:
        cutoff = datetime.fromisoformat(stats["cutoff_utc"])
        original_kickoff = datetime.fromisoformat(stats["kickoff_utc"])
        if cutoff <= published_at < kickoff == original_kickoff:
            return cutoff
    except (KeyError, TypeError, ValueError):
        pass
    return None


def local_day(value, lang):
    return f"{value.day} {MONTHS[lang].split()[value.month - 1]} {value.year}"


# Only summarise recognised public text. A new template falls back to the original prose.
SHEET = {
    "ro": ("Detalii", "De ce acest interval?", "Riscul principal", "Restul ligii", "Frecvențe din sezonul curent",
           "goluri", "din", "acasă", "în deplasare", "Sezonul curent",
           "{h} marchează {x} goluri pe meci și adversara primește {y}; {a} marchează {z} și adversara primește {w}.",
           "{h} înscrie în medie {x} goluri acasă, iar {a} primește {y} în deplasare.",
           "{a} înscrie în medie {z} goluri în deplasare. Dacă {h} marchează o singură dată și {a} nu răspunde, 1–0 rămâne sub interval."),
    "en": ("Details", "Why this range?", "Main risk", "Rest of the league", "This season’s frequencies",
           "goals", "of", "at home", "away", "Current season",
           "{h} score {x} goals per game and their opponent concede {y}; {a} score {z} and their opponent concede {w}.",
           "{h} average {x} goals at home and {a} concede {y} away.",
           "{a} average {z} goals away. If {h} score just once and {a} fail to reply, 1–0 falls below the range."),
    "es": ("Detalles", "¿Por qué este intervalo?", "Riesgo principal", "Resto de la liga", "Frecuencias de esta temporada",
           "goles", "de", "en casa", "fuera", "Temporada actual",
           "{h} marca {x} goles por partido y su rival recibe {y}; {a} marca {z} y su rival recibe {w}.",
           "{h} marca de media {x} goles en casa y {a} recibe {y} fuera.",
           "{a} marca {z} goles de media fuera. Si {h} solo marca una vez y {a} no responde, el 1–0 queda por debajo del intervalo."),
    "it": ("Dettagli", "Perché questo intervallo?", "Rischio principale", "Resto del campionato", "Frequenze stagionali",
           "gol", "su", "in casa", "in trasferta", "Stagione in corso",
           "{h} segna {x} gol a partita e l'avversaria ne subisce {y}; {a} segna {z} e l'avversaria ne subisce {w}.",
           "{h} segna in media {x} gol in casa e {a} ne subisce {y} in trasferta.",
           "{a} segna in media {z} gol in trasferta. Se {h} segna una sola volta e {a} non risponde, l’1–0 resta sotto l’intervallo."),
    "fr": ("Détails", "Pourquoi cette fourchette ?", "Risque principal", "Reste du championnat", "Fréquences de la saison",
           "buts", "sur", "à domicile", "à l'extérieur", "Saison en cours",
           "{h} marque {x} but par match et son adversaire en encaisse {y} ; {a} en marque {z} et son adversaire en encaisse {w}.",
           "{h} marque en moyenne {x} but à domicile et {a} en encaisse {y} à l’extérieur.",
           "{a} marque en moyenne {z} but à l’extérieur. Si {h} ne marque qu’une fois et que {a} ne répond pas, le 1–0 reste sous la fourchette."),
    "id": ("Detail", "Mengapa rentang ini?", "Risiko utama", "Laga lain di liga", "Frekuensi musim ini",
           "gol", "dari", "di kandang", "di tandang", "Musim berjalan",
           "{h} mencetak {x} gol per laga dan lawannya kebobolan {y}; {a} mencetak {z} dan lawannya kebobolan {w}.",
           "{h} rata-rata mencetak {x} gol di kandang dan {a} kebobolan {y} di tandang.",
           "{a} rata-rata mencetak {z} gol di tandang. Jika {h} hanya mencetak satu gol tanpa balasan, skor 1–0 berada di bawah rentang."),
}


def interval_summary(record, lang, sections, opening):
    (_, why, risk, league, caption, unit, of, home, away, season, template, attack, limit) = SHEET[lang]
    h, a = record["home_team"], record["away_team"]
    first = next(iter(sections["picks"]), "")
    if not opening.startswith(("2–3 ", "2–4 ")) or not first.startswith("🎯") or "%" in opening:
        return None
    count = rf"(\d{{1,6}}) {of} (\d{{1,6}})"
    pair = re.fullmatch(
        rf"🎯 \*\*[^*]+\*\* {re.escape(opening)} {re.escape(h)} *: {count} {home} *; "
        rf"{re.escape(a)} *: {count} {away}\.", first)
    rest = re.match(rf"{season} *: {count}\b", sections["model"])
    if not pair or not rest:
        return None
    values = [pair.group(1, 2), pair.group(3, 4), rest.groups()]
    if any(not int(n) or int(k) > int(n) for k, n in values):
        return None
    title = opening[:3] + " " + unit
    rows = []
    for name, (k, n) in zip((f"{h} {home}", f"{a} {away}", league), values):
        rows.append(f'<div class="sample-row"><span>{html.escape(name)}</span>'
                    f'<meter aria-hidden="true" min="0" max="{n}" value="{k}"></meter>'
                    f'<b>{k} {of} {n}</b></div>')
    prose = ""
    rates = re.findall(r"\b\d+[,.]\d+\b", sections["context"])[:4]
    if len(rates) == 4:
        data = dict(h=h, a=a, **dict(zip("xyzw", rates)))
        if (sections["context"].startswith(template.format(**data)) and
                float(rates[2].replace(",", ".")) < 1 <= float(rates[0].replace(",", "."))):
            prose = (f'<h3>{why}</h3><p>{html.escape(attack.format(**data))}</p>'
                     f'<div class="sample-risk"><strong>{risk}</strong><p>{html.escape(limit.format(**data))}</p></div>')
    note = ""
    if min(int(n) for _, n in values[:2]) < 10:
        caution = {
            "ro": "Eșantioanele echipelor sunt mici.", "en": "The team samples are small.",
            "es": "Las muestras de los equipos son pequeñas.", "it": "I campioni delle squadre sono piccoli.",
            "fr": "Les échantillons des équipes sont réduits.", "id": "Sampel kedua tim terbatas.",
        }
        note = f'<p class="sample-note">{caution[lang]}</p>'
    return title, f'{prose}<h3 class="sample-caption">{caption} · {title}</h3>{"".join(rows)}{note}'


def download_links(lang):
    note = {
        "ro": "Abonamentele din aplicații se cumpără separat de cel de pe site.",
        "en": "App subscriptions are separate from website membership.",
        "es": "Las suscripciones de las aplicaciones se compran por separado.",
        "it": "Gli abbonamenti nelle app si acquistano separatamente.",
        "fr": "Les abonnements aux applications sont vendus séparément.",
        "id": "Langganan aplikasi dibeli terpisah dari langganan web."
    }[lang]
    return (f'<div class="report-downloads"><p>{note}</p>'
            '<a href="https://apps.apple.com/app/poseidon-stats/id6824537161">'
            f'<img src="../../../assets/app-store/{lang}.svg" height="40" alt="App Store"></a> '
            '<a href="https://play.google.com/store/apps/details?id=com.poseidonstats.app">'
            f'<img src="../../../assets/google-play/{lang}.svg" height="40" alt="Google Play"></a></div>')


def render_page(record, lang, text, published, result="", cutoff=None):
    from gen_pro_sample import parseaza, _inline
    labels = COPY[lang]
    # All prose is the public editorial projection. Never serialize the member payload.
    projected = public_analysis_text(text, lang)
    sections = parseaza(corrected_sample_text(record["fixture_id"], record["match_date"], lang, projected))
    escape = html.escape
    title = f"{record['home_team']} – {record['away_team']}"
    fid = record["fixture_id"]
    canonical = f"{BASE}/{sample_path(fid, lang)}"
    zone = ZoneInfo("Europe/London" if lang == "en" else "Europe/Bucharest")
    kickoff = datetime.fromisoformat(record["match_date"]).astimezone(zone)
    kickoff_label = f"{local_day(kickoff, lang)} · {kickoff:%H:%M %Z}"
    public_time = datetime.fromisoformat(published).astimezone(zone)
    choices = " ".join(f'<a lang="{code}" hreflang="{code}" href="{code}.html"'
                       + (' aria-current="page"' if code == lang else '') + f'>{LANG_NAMES[code]}</a>' for code in record["languages"])
    alternate = "\n".join(f'<link rel="alternate" hreflang="{code}" href="{BASE}/{sample_path(fid, code)}">' for code in record["languages"])
    description = editorial_text(sections["verdict"], lang).replace("**", "") or f"{title} · {record['league']}"
    def para(value):
        return _inline(value, lang)
    picks = []
    verdict_opening = sections["verdict"].partition(". ")[0].removesuffix(".") + "."
    for line in sections["picks"]:
        cleaned = re.sub(r'^[🎯🔒💎↪️]+\s*', '', line)
        pick_body = re.sub(r'^\*\*[^*]+?:\*\*\s*', '', cleaned)
        if pick_body.startswith(verdict_opening):
            cleaned = pick_body[len(verdict_opening):].strip()
        if cleaned:
            picks.append(f'<p>{para(cleaned)}</p>')
    summary = interval_summary(record, lang, sections, verdict_opening)
    headline = para(sections["verdict"])
    overview = ""
    if summary:
        short, overview = summary
        picks.insert(0, f'<p>{headline}</p>')
        headline = escape(short)
    body = []
    for key, heading in (("context", labels[2]), ("model", labels[3]), ("urmarit", labels[4])):
        content = re.sub(r'\s*\n\*[^\n]*18\+\*?\s*$', '', sections[key]).strip()
        if content and key == "urmarit" and not summary:
            overview = f'<div class="sample-risk"><strong>{heading}</strong><p>{para(content)}</p></div>'
            continue
        if content:
            period = ""
            if key == "model" and cutoff:
                label = SEASON_CUTOFF[lang].format(day=local_day(cutoff.astimezone(zone), lang))
                if record["fixture_id"] == 1635610 and "43/89" in content:
                    label = f"{local_day(date(2026, 9, 8), lang)} – {local_day(date(2026, 12, 8), lang)}"
                period = f'<p class="period">{label}</p>'
            body.append(f"<section><h2>{heading}</h2><p>{para(content)}</p>{period}</section>")
    return f"""<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · {labels[0]} | Poseidon Stats</title><meta name="description" content="{escape(description)}">
<link rel="canonical" href="{canonical}">{alternate}
<meta property="og:type" content="article"><meta property="og:locale" content="{LOCALES[lang]}"><meta property="article:published_time" content="{escape(published)}"><meta property="og:url" content="{canonical}"><meta property="og:title" content="{escape(title)} · {labels[0]}">
<meta property="og:description" content="{escape(description)}"><meta property="og:image" content="{BASE}/analize/meci/{fid}/social.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{escape(title)} · {escape(record['league'])}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="../../../assets/icon-192.png"><link rel="stylesheet" href="../../../assets/sample-match.css?v=20261207-vip">
<script src="../../../assets/pro-membership-promo.js?v=20261215-renew" defer></script>
<script data-goatcounter="https://poseidonstats.goatcounter.com/count" data-goatcounter-settings='{{"no_onload":true,"no_events":true}}' async src="https://gc.zgo.at/count.js"></script>
<script defer src="../../../assets/conversion.js"></script></head><body>
<header><div class="top"><a class="brand" href="../../../index.html?lang={lang}"><img src="../../../assets/icon-192.png" width="32" height="32" alt=""> POSEIDON<b>STATS</b></a><details><summary>{LANG_NAMES[lang]}</summary><nav>{choices}</nav></details></div></header>
<main><article class="sample-page"><div class="match"><div class="eyebrow" data-conversion-view="report" data-conversion-source="sample">{labels[0]}</div><h1>{escape(title)}</h1><p class="league">{escape(record['league'])} · <time datetime="{escape(record['match_date'])}">{kickoff_label}</time></p></div>
<div class="sample-sheet"><div class="pick"><h2>{labels[1]}{' · 90 min' if summary else ''}</h2><p class="verdict">{headline}</p>
<p class="published">{labels[5]} <time datetime="{escape(published)}">{public_time:%d.%m.%Y · %H:%M %Z}</time></p>
</div><div class="sample-copy">{overview}
<details class="sample-detail" open><summary>{SHEET[lang][0]}</summary>{''.join(picks)}{''.join(body)}</details>
</div></div>{result or ARCHIVE_SLOT}
</article><footer><a class="cta" data-conversion="plan-intent" data-conversion-source="sample" data-conversion-tier="pro" href="../../../meciuri.html?lang={lang}#abonament-pro">{labels[7]} →</a><p><poseidon-patreon-price>{labels[8]}</poseidon-patreon-price></p>{download_links(lang)}</footer>
<p class="footnote">{labels[9]}</p></main></body></html>"""


def write_sample(site, day, public_item):
    match = public_item["match"]
    fid = match["fixture_id"]
    kickoff = datetime.fromisoformat(match["match_date"])
    published = public_item.get("_public_site_delivery") or public_item.get("site_published_at_utc")
    timestamp = datetime.fromisoformat(published) if published else None
    if (type(fid) is not int or fid < 1 or not timestamp or timestamp.tzinfo is None or kickoff.tzinfo is None
            or kickoff.astimezone(ZoneInfo("Europe/Bucharest")).date() != date.fromisoformat(day)
            or timestamp >= kickoff):
        raise ValueError("Mostra trebuie să aibă identitate exactă și confirmare de publicare pre-meci.")
    texts = {lang: public_item.get("analysis" if lang == "ro" else "analysis_" + lang, "") for lang in COPY}
    languages = [lang for lang, value in texts.items() if isinstance(value, str) and value.strip()]
    if "ro" not in languages:
        raise ValueError("Lipsește textul original al mostrei aprobate.")
    entry = dict(fixture_id=fid, day=day, home_team=match["home"], away_team=match["away"],
                 country=match["country"], league=match["league"], match_date=match["match_date"], languages=languages)
    records = registry(site)
    cutoff = season_cutoff(public_item, kickoff, timestamp)
    for lang in languages:
        path = site / sample_path(fid, lang)
        result = archive_link(day, fid, lang) if path.exists() and 'class="result"' in path.read_text(encoding="utf-8") else ""
        write_if_changed(path, render_page(entry, lang, texts[lang], published, result, cutoff).encode())
    write_if_changed(site / f"analize/meci/{fid}/social.png", social_image(match))
    records = sorted([r for r in records if r["fixture_id"] != fid] + [entry], key=lambda r: (r["day"], r["fixture_id"]))
    write_if_changed(site / REGISTRY, (json.dumps({"samples": records}, indent=2, ensure_ascii=False) + "\n").encode())
    return entry


def league_pages(site, entry):
    from gen_seo_pages import LEAGUES
    from gen_seo_pages_en import slug_en
    for country, league, slug, _ in LEAGUES:
        if (country, league) == (entry["country"], entry["league"]):
            return {"ro": site / f"predictii/{slug}.html", "en": site / f"en/predictions/{slug_en(slug)}.html"}
    return {}


def refresh_published_links(site, entry):
    """A late sample may become available after the daily league and sitemap generation."""
    fid = entry["fixture_id"]
    for lang, path in league_pages(site, entry).items():
        if path.is_file():
            page = path.read_text(encoding="utf-8")
            slot = f'<span data-pro-sample-link="{fid}"></span>'
            if slot in page:
                write_if_changed(path, page.replace(slot, fixture_link({fid: entry}, fid, lang)).encode())
    sitemap = site / "sitemap.xml"
    if sitemap.is_file():
        xml = sitemap.read_text(encoding="utf-8")
        entries = []
        for lang in entry["languages"]:
            url = f"{BASE}/{sample_path(fid, lang)}"
            if f"<loc>{url}</loc>" not in xml:
                entries.append(f"  <url><loc>{url}</loc><lastmod>{entry['day']}</lastmod>"
                               "<changefreq>monthly</changefreq><priority>0.7</priority></url>")
        if entries:
            write_if_changed(sitemap, xml.replace("</urlset>", "\n".join(entries) + "\n</urlset>").encode())


def release_paths(site, day):
    paths = ["meciuri.html"]
    if (site / "data/home-prematch.json").is_file():
        paths.append("data/home-prematch.json")
    for entry in registry(site):
        if entry["day"] == day:
            paths += [REGISTRY, "sitemap.xml", f"analize/meci/{entry['fixture_id']}"]
            paths += [str(path.relative_to(site)) for path in league_pages(site, entry).values() if path.exists()]
    return list(dict.fromkeys(paths))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Listează fișierele publice ale mostrei din ediția cerută.")
    parser.add_argument("--release-paths", required=True, type=date.fromisoformat)
    args = parser.parse_args()
    print("\n".join(release_paths(Path(__file__).resolve().parents[1], args.release_paths.isoformat())))
