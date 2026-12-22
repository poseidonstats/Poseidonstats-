"""Verificări pentru paginile de ligă, pe arhive publice artificiale."""
import sys
from datetime import date, datetime
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import gen_seo_pages as G
import gen_seo_pages_en as E
import league_results as results

LIGA = ("Romania", "Liga II", "romania-liga-2", "Liga 2 (România)")
CUTOFF = date(2026, 12, 22)


def fixture(*, country="Romania", league="Liga II", home="Athletic & Town", time="15:00", outcome="WIN"):
    return dict(country=country, league=league, home=home, away="Club <City>", time=time, ft_h=2, ft_a=0,
                picks=[dict(market="Over 1.5", prob=77, outcome=outcome),
                       dict(market="Over 2.5", prob=63, outcome="LOSS")])


def archive(root, day, *rows):
    html = G.pagina_zi(dict(date=day, matches=rows))
    (root / f"{day}.html").write_text(html, encoding="utf-8")


def test_only_dated_settled_fixtures_of_the_right_country_and_competition(tmp_path):
    archive(tmp_path, "2026-10-25", fixture(home="Earlier"))
    archive(tmp_path, "2026-10-26", fixture(), fixture(home="Late", time="22:00"),
            fixture(home="Wrong country", country="Other"), fixture(home="Wrong league", league="Liga I"))
    archive(tmp_path, "2026-12-21", fixture(home="Earlier than cutoff", outcome="PENDING") |
            {"picks": [dict(market="Over 1.5", prob=80, outcome="PENDING")]},
            fixture(home="Missing score") | {"ft_h": None})
    archive(tmp_path, "2026-12-23", fixture(home="Future"))
    chosen = results.examples(tmp_path, CUTOFF)[LIGA[:2]]
    assert [r.home for r in chosen] == ["Late", "Athletic & Town", "Earlier"]
    assert chosen[1].picks == (("Over 1.5", 77, True), ("Over 2.5", 63, False))


def test_keep_chronology_no_favourable_replacement_or_duplicate(tmp_path):
    for day in ("01", "02", "03", "04"):
        f = fixture(home="Club "+day)
        archive(tmp_path, "2026-10-"+day, f, f)
    (tmp_path / "2026-13-40.html").write_text("absent")
    chosen = results.examples(tmp_path, CUTOFF)[LIGA[:2]]
    assert [r.home for r in chosen] == ["Club 04", "Club 03", "Club 02"]


def test_window_uses_only_available_completed_days():
    days = [dict(date="2026-12-"+day) for day in ("11", "12", "21", "22", "23")]
    meta = dict(recent_journal={"from": "2026-12-12", "to": "2026-12-21"}, days=days)
    assert results.recent_days(meta, CUTOFF) == days[1:3]
    assert results.recent_days({"days": days}, CUTOFF) == days[:3]
    assert results.recent_days({}, CUTOFF) == []
    assert results.recent_days({**meta, "recent_journal": {"from": "bad"}}, CUTOFF) == []


@pytest.mark.parametrize("english", [True, False])
def test_older_public_examples_do_not_count_towards_recent_total(tmp_path, english):
    archive(tmp_path, "2026-10-26", fixture())
    examples = results.examples(tmp_path, CUTOFF)[LIGA[:2]]
    render = E.pagina_liga_en if english else G.pagina_liga
    days = [dict(date="2026-12-12", matches=[]), dict(date="2026-12-21", matches=[])]
    page = render(*LIGA, meciuri=[], cal=None, zile=days, examples=examples)
    assert "2026-10-26.html" in page and "2–0" in page and "Athletic &amp; Town" in page
    assert "Club &lt;City&gt;" in page and "Club <City>" not in page
    assert "77%" in page and "63%" in page and 'class="league-miss"' in page
    assert "2026-12-12" in page and "2026-12-21" in page
    assert "2 June 2026" not in page and "2 iunie 2026" not in page
    assert 'class="cumulat-table"' not in page
    days[0]["matches"] = [fixture()]
    page = render(*LIGA, meciuri=[], cal=None, zile=days, examples=examples)
    assert 'class="cumulat-table"' in page and "<strong>2</strong>" in page
    assert 'class="league-miss"' in page


def test_missing_history_does_not_claim_zero_or_invent_results():
    for render in [G.pagina_liga, E.pagina_liga_en]:
        page = render(*LIGA, meciuri=[], cal=None, zile=[])
        assert "2026-06-02" not in page and "2 June 2026" not in page
        assert 'class="league-archive"' not in page and 'class="cumulat-table"' not in page


def test_priority_routes_use_regular_local_links():
    for src, dst in [("romania-liga-1", "romania-liga-2"), ("brazilia-serie-a", "argentina-liga-profesional"),
                     ("anglia-championship", "anglia-league-one"), ("austria-bundesliga", "elvetia-super-league"),
                     ("uefa-champions-league", "uefa-europa-league"), ("polonia-ekstraklasa", "ucraina-premier-league"),
                     ("germania-2-bundesliga", "germania-bundesliga"), ("belgia-jupiler-pro-league", "olanda-eredivisie")]:
        league = next(entry for entry in G.LEAGUES if entry[2] == src)
        ro = G.pagina_liga(*league, meciuri=[], cal=None, zile=[])
        en = E.pagina_liga_en(*league, meciuri=[], cal=None, zile=[])
        assert f'href="{dst}.html"' in ro
        assert f'href="{E.slug_en(dst)}.html"' in en
    for name in ("index.html", "metodologie.html"):
        assert 'href="statistici-pariuri.html"' in (G.SITE / name).read_text()


@pytest.mark.parametrize("slug", ["uefa-europa-league", "germania-bundesliga",
                                  "olanda-eredivisie", "ucraina-premier-league"])
def test_focus_page_uses_only_available_facts(slug):
    league = next(entry for entry in G.LEAGUES if entry[2] == slug)
    row = results.Example(date(2026, 12, 9), "16:00", "Town & City", "Rovers", "1–0", (("Over 1.5", 72, False),))
    when = datetime.fromisoformat("2026-12-22T06:30:00+02:00")
    page = E.pagina_liga_en(*league, meciuri=[], cal=None, zile=[], as_of=when, examples=[row])
    assert "Fixtures &amp; Results" in page and "09 Dec 2026" in page
    assert "Town &amp; City" in page and 'class="league-miss"' in page
    assert "off-season" not in page
    fixture_info = dict(country=league[0], league=league[1], match_date="2026-12-23T19:00:00Z",
                        home_team="Next FC", away_team="Another FC", locked=True, prob_over_1_5=.987)
    live = E.pagina_liga_en(*league, meciuri=[fixture_info], cal=None, zile=[], as_of=when)
    assert "Next FC" in live.split("</head>")[0]
    assert "99%" not in live and "Town &amp; City" not in live
    assert "No settled model selections" not in live and 'class="league-archive"' not in live


def test_skip_rows_with_conflicts_or_missing_cell_end(tmp_path):
    archive(tmp_path, "2026-10-25", fixture(home="Disputed"), fixture(home="Disputed") | {"ft_h": 1})
    archive(tmp_path, "2026-10-26", fixture(home="Incomplete"), fixture(home="Valid"))
    page = tmp_path / "2026-10-26.html"
    page.write_text(page.read_text().replace("</span></td></tr>", "</span></tr>", 1))
    assert [r.home for r in results.examples(tmp_path, CUTOFF)[LIGA[:2]]] == ["Valid"]


def test_search_snippet_handles_mixed_results_and_invalid_or_started_fixtures():
    league = next(entry for entry in G.LEAGUES if entry[2] == "ucraina-premier-league")
    row = results.Example(date(2026, 12, 9), "16:00", "Town", "Rovers", "0–0",
                          (("1X", 82, True), ("Over 1.5", 76, False)))
    when = datetime.fromisoformat("2026-12-22T06:30:00+02:00")
    matches = [dict(country=league[0], league=league[1], match_date=d, home_team="Stale", away_team="Another FC")
               for d in ("2026-12-22T04:30:00Z", "2026-12-25T18:00:00", "bad", None, "2026-12-29T04:30:01Z")]
    page = E.pagina_liga_en(*league, meciuri=matches, cal=None, zile=[], as_of=when, examples=[row])
    lead = page.split('class="hero-sub">')[1].split('</p>')[0]
    assert "Stale" not in page
    assert "82%" in lead and "76%" in lead and "Over 1.5 goals" in lead
