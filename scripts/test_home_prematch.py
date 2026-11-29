import json

import home_prematch as home


DAY = "2026-11-25"


def test_daily_projection_and_retry(tmp_path):
    site, archive = tmp_path / "site", tmp_path / "reports"
    (site / "data").mkdir(parents=True)
    archive.mkdir()
    stamp = f"{DAY}T02:00:00Z"
    path = archive / f"{DAY}.json"
    items, listings = [], []
    for fid, hour in enumerate((8, 13, 15, 17, 19, 21, 18), 1):
        start = f"{DAY}T{hour:02}:30:00Z"
        match = {
            "fixture_id": fid,
            "country": "Spain",
            "league": "La Liga" if fid < 6 else "Second League",
            "home": f"Home {fid}",
            "away": f"Away {fid}",
            "match_date": start,
        }
        pick = {
            "rol": "Principal",
            "key": "total_goals_2_4",
            "piata": "2–4",
            "context": {
                "split_teren": True,
                "gazda": {"k": 1, "n": 2},
                "oaspete": {"k": 1, "n": 2},
            },
        }
        inputs = {
            "selection_mode": "contextual",
            "picks": [pick],
            "context": {
                "forma_gazda": ["V 2-1", "V 1-0"],
                "forma_oaspete": ["V 2-1", "V 1-0"],
            },
        }
        items.append(
            home.sample.PP.cu_provenienta(
                {"match": match, "analysis": "CONFIDENTIAL"},
                inputs,
                "a" * 64,
                captured_at=stamp,
                generated_at=stamp,
            )
        )
        listings.append(
            {
                "fixture_id": fid,
                "home_team": match["home"],
                "away_team": match["away"],
                "match_date": start,
            }
        )
    path.write_text(json.dumps({"date": DAY, "items": items}))
    home.sample.PP.marcheaza_livrare(path, range(6), "site", at=stamp)
    home.sample.PP.marcheaza_livrare(path, [6], "discord", at=stamp)
    catalog = site / "data/predictions.json"
    catalog.write_text(json.dumps({"generated_at": stamp, "matches": listings}))
    article = site / home.pages.sample_path(1, "ro")
    article.parent.mkdir(parents=True)
    article.write_text("verified sample")
    (site / home.pages.REGISTRY).write_text(
        json.dumps(
            {"samples": [{"fixture_id": 1, "day": DAY, "languages": ["ro", "en"]}]}
        )
    )
    output = home.write(DAY, site, archive)
    assert output["pro_fixtures"] == [1, 2, 3, 4, 5, 6]
    rows = output["matches"]
    assert (
        1 <= len(rows) <= 4
        and rows[0]["fixture_id"] == 1
        and rows[-1]["fixture_id"] == 6
    )
    assert rows[0]["public_languages"] == ["ro"]
    assert all(r["public_languages"] == [] for r in rows[1:])
    assert all(
        r["single_goal_exceptions"]
        and set(r["market"]) == set(home.sample.TOTAL_MARKET)
        for r in rows
    )
    assert all("analysis" not in r and "provenance" not in r for r in rows)
    saved = (site / home.FEED).read_bytes()
    assert b"CONFIDENTIAL" not in saved
    catalog.unlink()
    assert home.write(DAY, site, archive) is None
    assert (site / home.FEED).read_bytes() == saved


def test_frequency_is_an_integer_count_with_a_real_denominator():
    assert home.split({"k": 0, "n": 5}) == [0, 5]
    assert all(
        home.split(value) is None
        for value in ({}, {"k": 1, "n": 0}, {"k": 2, "n": 1}, {"k": True, "n": 1})
    )
