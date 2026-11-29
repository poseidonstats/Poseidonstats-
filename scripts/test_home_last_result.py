"""The homepage uses the last verifiable primary pick, including misses."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gen_pro_arhiva as archive  # noqa: E402


def published_item(fid, hour, *, channel="site", published="2025-10-09T06:05:00Z"):
    kickoff = f"2025-10-09T{hour}:00:00+00:00"
    match = {
        "fixture_id": fid, "home": "A FC", "away": "B FC", "league": "League",
        "match_date": kickoff, "p_home": 50, "p_draw": 25, "p_away": 25,
    }
    proof = {"selection_mode": "contextual", "picks": [{"key": "total_goals_2_4", "rol": "Principal"}]}
    item = archive.PP.cu_provenienta(
        {"match": match, "analysis": "Editorial"}, proof, "a" * 64,
        captured_at="2025-10-09T05:00:00Z", generated_at="2025-10-09T06:00:00Z",
    )
    item["_deliveries"] = {"schema": 1, "deliveries": [{
        "channel": channel, "prediction_id": item["provenance"]["prediction_id"], "fixture_id": fid,
        "original_kickoff_utc": kickoff, "published_at_utc": published,
    }]}
    return item


def grade(items, scores):
    days = [{"zi": "2025-10-09", "items": items}]
    return archive.latest_verified_selection(days, {fid: {"gh": g, "ga": 0} for fid, g in scores.items()})


@pytest.mark.parametrize("goals,hit", [(0, False), (3, True)])
def test_latest_kickoff_is_selected_regardless_of_winning_or_losing(goals, hit):
    earlier, latest = published_item(10, "12"), published_item(11, "18")
    for items in ([earlier, latest], [latest, earlier]):
        result = grade(items, {10: 3, 11: goals})
        assert result["fixture_id"] == 11
        assert result["hit"] is hit
        assert result["score"] == [goals, 0]
        assert result["published"].startswith("2025-10-09T06:05:")
        assert set(result["selection"]) == set(archive.TOTAL_MARKET)


def test_only_unique_publicly_settled_archived_main_picks_with_exact_receipts():
    pending = published_item(20, "21")
    late = published_item(21, "22", published="2025-10-09T22:00:00Z")
    discord = published_item(22, "23", channel="discord")
    duplicate = published_item(23, "19")
    changed = published_item(24, "22")
    changed["analysis"] = "changed after publication"
    excluded = published_item(25, "20")
    excluded["_archive_excluded"] = True
    valid = published_item(12, "13")
    all_items = [pending, late, discord, duplicate, duplicate, changed, excluded]
    scores = {21: 2, 22: 2, 23: 2, 24: 2, 25: 2}
    assert grade(all_items, scores) is None
    assert grade([*all_items, valid], {**scores, 12: 0})["fixture_id"] == 12
