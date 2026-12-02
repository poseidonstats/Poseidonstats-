"""Paginate the generated public archive without rewriting the original articles."""
from __future__ import annotations

import hashlib
import html
import json
import re
from collections import Counter
from pathlib import Path

from public_match_pages import write_if_changed

LANGUAGES = ("ro", "en", "es", "it", "fr", "id")
PAGE_SIZE = 12
GROUP = '<div class="pro-archive-match"'
ARTICLE = re.compile(r'<article class="pro-card pro-card-full">.*?</article>', re.S)
LANG = re.compile(r'<div data-lang="(ro|en|es|it|fr|id)"(?: hidden)?>')
END = '\n  <p class="muted">'
EDITORIAL = dict(zip(LANGUAGES, ("Analiza publicată înainte de meci", "Pre-match analysis",
    "Análisis previo al partido", "Analisi prima della partita", "Analyse d’avant-match",
    "Analisis sebelum pertandingan")))


def write_changed(path: Path, data: str):
    write_if_changed(path, data.encode())


def archive_ids(body):
    if 'data-archive-day="' in body:
        return Counter(re.findall(r'<option value="(m\d+|)" data-page=', body))
    return Counter(re.findall(r'<div class="pro-archive-match"(?: id="(m\d+)")?', body))


def protect_history(out: Path, days):
    indexed = {d["zi"]: d["items"] for d in days}
    for path in out.glob("????-??-??.html"):
        items = indexed.get(path.stem)
        if not items:
            raise ValueError(f"Source archive missing published day {path.stem}")
        body = path.read_text()
        published = archive_ids(body)
        counts = Counter(str(it["match"]["fixture_id"]) for it in items)
        if sum(counts.values()) < sum(published.values()) or any(
            key and key[1:] not in counts for key in published
        ):
            raise ValueError(f"Source archive missing published matches for {path.stem}")
        for item in items:
            fid = "m" + str(item["match"]["fixture_id"])
            if fid not in published:
                continue
            if not (item.get("analysis") or "").strip():
                raise ValueError(f"Missing archived Romanian text for {path.stem} {fid}")
            for lang in LANGUAGES[1:]:
                if item.get("analysis_" + lang):
                    continue
                # Preserve published translations if the canonical source is incomplete.
                option = re.search(fr'<option value="{fid}" data-page="(\d+)"', body)
                if option:
                    chunk = out / "pagini" / path.stem / f"{lang}-{option[1]}.json"
                    previous = json.loads(chunk.read_text())
                    had_lang = f'id="{fid}" data-lang-grup><div data-lang="{lang}">' in previous
                else:
                    section = re.search(fr'{GROUP} id="{fid}"[^>]*>(.*?)(?:{GROUP}|{END})', body, re.S)
                    had_lang = bool(section and f'<div data-lang="{lang}"' in section[1])
                if had_lang:
                    raise ValueError(f"Missing archived {lang} text for {path.stem} {fid}")


def editorial_links(records, fid, root):
    if not fid or fid not in records:
        return ""
    sample = records[fid]
    links = []
    for code in sample["languages"]:
        if code not in EDITORIAL or not (root / f"meci/{fid}/{code}.html").is_file():
            continue
        hidden = "" if code == "ro" else " hidden"
        teams = html.escape(sample["home_team"] + " – " + sample["away_team"])
        links.append(f'<a href="meci/{fid}/{code}.html" data-lang="{code}"{hidden}>{EDITORIAL[code]} · {teams}</a>')
    return '<p data-lang-grup>' + "".join(links) + '</p>' if links else ""


def package_day(out: Path, day: str, body: str, samples):
    """Keep 12 Romanian cards in the canonical HTML. Store other pages per language.

    The payload revision covers every language and every page so a correction outside
    the first page changes both the cached request URL and the canonical landing.
    """
    prefix, marker, source = body.partition(GROUP)
    if not marker:
        raise ValueError(f"No public archive cards for {day}")
    cards, end, suffix = source.rpartition(END)
    if not end:
        raise ValueError(f"Missing archive navigation for {day}")
    records = {str(s["fixture_id"]): s for s in samples if s["day"] == day}
    groups = cards.split(GROUP)
    pages = (len(groups) + PAGE_SIZE - 1) // PAGE_SIZE
    options, links, contents = [], [], {}
    revision = hashlib.sha256()
    for page in range(1, pages + 1):
        chunks = {code: [] for code in LANGUAGES}
        for group in groups[(page-1)*PAGE_SIZE:page*PAGE_SIZE]:
            wrapper, original = group.split(">", 1)
            match_id = re.search(r' id="m(\d+)"', wrapper)
            fid = match_id[1] if match_id else ""
            anchor = ' id="m' + fid + '"' if fid else ""
            lang_codes = LANG.findall(original) or ["ro"]
            articles = ARTICLE.findall(original)
            if len(lang_codes) != len(articles) or len(set(lang_codes)) != len(articles) or "ro" not in lang_codes:
                raise ValueError(f"Unrecognized language markup for {day} {fid}")
            variants = dict(zip(lang_codes, articles))
            head = variants["ro"].split('<div class="pro-card-head">', 1)[1].split(" · ", 1)[0]
            teams = html.escape(html.unescape(re.sub(r"<[^>]*>", "", head)).strip())
            value = "m" + fid if fid else ""
            options.append(f'<option value="{value}" data-page="{page}">{teams}</option>')
            editorial = editorial_links(records, fid, out)
            if editorial:
                links.append(editorial)
            for code, chunk in chunks.items():
                actual = code if code in variants else ("en" if "en" in variants else "ro")
                chunk.append(f'{GROUP}{anchor} data-lang-grup><div data-lang="{actual}">{variants[actual]}</div></div>')
        for code, chunk in chunks.items():
            markup = "".join(chunk)
            contents[code, page] = markup
            revision.update(markup.encode())
    digest = revision.hexdigest()[:16]
    path = out / f"{day}.html"
    chunks_dir = out / "pagini" / day
    expected = {f"{code}-{page}.json" for code, page in contents}
    # Identical editions are the common case during daily regeneration. One directory
    # listing avoids opening thousands of unchanged historical payloads each morning.
    complete = (path.exists() and f'data-revision="{digest}"' in path.read_text()
                and chunks_dir.is_dir() and expected <= {p.name for p in chunks_dir.iterdir()})
    if not complete:
        for (code, page), chunk in contents.items():
            write_changed(chunks_dir / f"{code}-{page}.json", json.dumps(chunk, ensure_ascii=False))
    controls = f'''<div data-archive-day="{day}" data-pages="{pages}" data-revision="{digest}">
    <div data-archive-controls hidden>
      <label><span data-archive-label>Meci</span> <select data-archive-select style="max-width:100%"><option value="">—</option>{"".join(options)}</select></label>
      <p><button type="button" data-archive-prev aria-label="Pagina precedentă">←</button> <span data-archive-page aria-live="polite"></span> <button type="button" data-archive-next aria-label="Pagina următoare">→</button></p>
    </div>
    <p data-archive-message role="status" hidden></p>
    <button type="button" data-archive-retry hidden>Reîncearcă</button>
{"".join(links)}
    <div data-archive-cards>{contents["ro",1]}</div>
  </div>
  <script defer src="../assets/archive-pages.js?v=20261202"></script>'''
    write_changed(path, prefix + controls + end + suffix)
