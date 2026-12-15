"""Only the previously released Pro example gets a permanent, indexable URL."""
import json
import sys
from pathlib import Path

import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import gen_seo_pages as seo
import gen_seo_pages_en as english
import public_match_pages as pages


def public_item(fid=91, day="2026-11-29"):
    text = """⚡ **Verdict:** Outcome. Independent context.
📊 **Context:** Two teams.
🧮 **Model:** Public comparison.
🎯 **Picks:**
🔒 **Main:** Outcome. 4 of 5.
👁️ **Watch:** Small sample."""
    return {
        "match": {"fixture_id": fid, "home": "Everton", "away": "Liverpool", "country": "England",
                  "league": "Premier League", "match_date": f"{day}T12:00:00+00:00"},
        **{key: text for key in ("analysis", "analysis_en", "analysis_fr", "analysis_id", "analysis_it", "analysis_es")},
        "site_published_at_utc": f"{day}T05:00:00+00:00",
        "private_dossier": "paid-sentinel",
        "provenance": {"inputs": {"match": {"fixture_id": fid}, "cifre": {
            "sezon": 2026, "kickoff_utc": f"{day}T12:00:00+00:00", "cutoff_utc": f"{day}T04:58:00+00:00"}}},
    }


def test_persistent_localized_pages_and_verified_archive(tmp_path):
    item = public_item()
    entry = pages.write_sample(tmp_path, "2026-11-29", item)
    first = tmp_path / pages.sample_path(91, "en")
    html = first.read_text()
    assert len(entry["languages"]) == 6
    assert 'content="en_GB"' in html
    assert "Reference period: season start to 29 November 2026." in html
    assert '12:00 GMT' in html
    assert '14:00 EET' in (tmp_path / pages.sample_path(91, "ro")).read_text()
    for lang in entry["languages"]:
        page = (tmp_path / pages.sample_path(91, lang)).read_text()
        assert f'rel="canonical" href="{pages.BASE}/analize/meci/91/{lang}.html"' in page
        assert f'meciuri.html?lang={lang}#abonament-pro' in page
        assert "paid-sentinel" not in page
        assert 'class="result"' not in page
        assert page.count('<p>4 of 5.</p>') == 1
    assert "paid-sentinel" not in (tmp_path / pages.REGISTRY).read_text()
    with Image.open(first.parent / "social.png") as image:
        assert image.size == (1200, 630)
    pages.write_sample(tmp_path, "2026-11-29", item)
    pages.write_sample(tmp_path, "2026-11-30", public_item(92, "2026-11-30"))
    assert first.read_text() == html
    entries = pages.registry(tmp_path)
    assert [r["fixture_id"] for r in entries] == [91, 92]
    archive = tmp_path / "analize/2026-11-29.html"
    archive.write_text('<div id="m910"></div>')
    pages.add_verified_results(tmp_path, entries)
    assert first.read_text() == html
    archive.write_text('<div id="m91"></div>')
    pages.add_verified_results(tmp_path, entries)
    result = first.read_text()
    assert 'href="../../2026-11-29.html?lang=en#m91"' in result
    assert result == html.replace(pages.ARCHIVE_SLOT, pages.archive_link(entry["day"], 91, "en"))
    pages.write_sample(tmp_path, "2026-11-29", item)
    assert first.read_text() == result


@pytest.mark.parametrize("alter", ["late", "naive", "wrong-day", "bad-id", "empty"])
def test_invalid_publication_does_not_expose_a_page(tmp_path, alter):
    item = public_item()
    if alter == "late":
        item["_public_site_delivery"] = item["match"]["match_date"]
    if alter == "naive":
        item["site_published_at_utc"] = "2026-11-29T00:00:00"
    if alter == "wrong-day":
        item["match"]["match_date"] = "2026-12-01T12:00:00+00:00"
    if alter == "bad-id":
        item["match"]["fixture_id"] = True
    if alter == "empty":
        item["analysis"] = None
    with pytest.raises(ValueError):
        pages.write_sample(tmp_path, "2026-11-29", item)
    assert list(tmp_path.iterdir()) == []


def test_league_table_exact_identity_and_late_release(tmp_path, monkeypatch):
    monkeypatch.setattr(seo, "SITE", tmp_path)
    row = {"home_team": "Everton", "away_team": "Liverpool", "locked": True,
           "fixture_id": 91, "match_date": "2026-11-29T12:00:00+00:00"}
    rows = [row, {**row, "fixture_id": 92}]
    entry = {"fixture_id": 91, "languages": ["en", "ro"], "country": "England",
             "league": "Premier League", "day": "2026-11-29"}
    paths = pages.league_pages(tmp_path, entry)
    langs = {"en": english.match_table_en, "ro": seo.tabel_meciuri}
    for lang, render in langs.items():
        paths[lang].parent.mkdir(parents=True)
        paths[lang].write_text(render(rows))
    (tmp_path / "sitemap.xml").write_text("<urlset></urlset>")
    pages.refresh_published_links(tmp_path, entry)
    manifest = tmp_path / pages.REGISTRY
    manifest.parent.mkdir()
    manifest.write_text(json.dumps({"samples": [entry]}))
    for lang, render in langs.items():
        generated = render(rows)
        assert paths[lang].read_text() == generated
        assert generated.count(f'href="/analize/meci/91/{lang}.html"') == 1
        assert 'href="/analize/meci/92/' not in generated
        assert generated.count('class="rand-blocat"') == 2
        assert generated.count(f'lang={lang}#abonament-basic" class="blocat-link">Basic</a>') == 2
        assert f'{pages.BASE}/analize/meci/91/{lang}.html' in (tmp_path / "sitemap.xml").read_text()
    assert "analize/meci/91" in pages.release_paths(tmp_path, entry["day"])


def test_missing_translation_and_unverified_season_are_omitted(tmp_path):
    item = public_item()
    item["analysis_en"] = None
    item["provenance"]["inputs"]["cifre"]["cutoff_utc"] = "2026-12-09T00:00:00+00:00"
    entry = pages.write_sample(tmp_path, "2026-11-29", item)
    assert "en" not in entry["languages"]
    assert not (tmp_path / pages.sample_path(91, "en")).exists()
    assert "Perioada de referință" not in (tmp_path / pages.sample_path(91, "ro")).read_text()


def test_short_sample_keeps_alternative_out_of_headline(tmp_path):
    item = public_item()
    item['analysis'] = """⚡ **Verdict:** 2–4 goluri în total după 90 de minute, inclusiv. Context.
📊 **Context:** Everton marchează 1,1 goluri pe meci și adversara primește 1,7; Liverpool marchează 0,4 și adversara primește 1,1.
🧮 **Model:** Sezonul curent: 68 din 122 în restul competiției.
🎯 **Picks:**
🎯 **Principal:** 2–4 goluri în total după 90 de minute, inclusiv. Everton: 5 din 7 acasă; Liverpool: 5 din 7 în deplasare.
↪️ **Alternativă:** Sub 2,5 goluri — **39%**.
👁️ **De urmărit:** Eșantion mic."""
    pages.write_sample(tmp_path, '2026-11-29', item)
    page = (tmp_path / pages.sample_path(91,'ro')).read_text()
    top, rest = page.split('<details class="sample-detail" open>')
    assert '39%' not in top and '39%' in rest
    assert '1–0' in top and top.count('<meter') == 3 and '68 din 122' in top
    assert 'paid-sentinel' not in page and page.count(pages.ARCHIVE_SLOT)==1
    item['analysis'] = item['analysis'].replace('5 din 7 acasă','8 din 7 acasă')
    pages.write_sample(tmp_path, '2026-11-29', item)
    assert '<meter' not in (tmp_path/pages.sample_path(91,'ro')).read_text()
