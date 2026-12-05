import copy
import json
import subprocess
from pathlib import Path

import pytest

import prepare_home_edition as gate


def setup_day(root):
    data = root / "data"
    data.mkdir()
    day = "2026-12-05"
    stamp = day + "T05:30:01+02:00"
    fixture = dict(fixture_id=11, match_date=stamp, home_team="Home", away_team="Away")
    forecast = dict(generated_at=stamp, n_matches=1, schedule_as_of=stamp, schedule=[fixture],
                    matches=[dict(fixture, locked=True, prob_home=0.4, prob_draw=0.3, prob_away=0.3)],
                    freemium=dict(free=0, locked=1, policy="public"))
    for name, value in [("predictions", forecast), ("home-prematch", dict(day=day, pro_fixtures=[], matches=[])),
                        ("public-pro-samples", dict(samples=[]))]:
        (data / (name + ".json")).write_text(json.dumps(value))
    return day, data, forecast


def test_rejects_mixed_inputs_and_private_fields(tmp_path):
    day, data, forecast = setup_day(tmp_path)
    assert gate.build(tmp_path, day)["day"] == day
    private = copy.deepcopy(forecast)
    private["matches"][0]["prob_btts"] = 0.67
    path = data / "predictions.json"
    path.write_text(json.dumps(private))
    with pytest.raises(ValueError, match="Protected"):
        gate.build(tmp_path, day)
    path.write_text(json.dumps(forecast))
    (data / "home-prematch.json").write_text(json.dumps(dict(day="2026-12-04", pro_fixtures=[], matches=[])))
    with pytest.raises(ValueError, match="another edition"):
        gate.build(tmp_path, day)


def test_promotion_keeps_complete_bytes_until_private_ready(tmp_path):
    day, data, forecast = setup_day(tmp_path)
    dest = data / "home-edition.json"
    existing = '{"day":"2026-12-04","generated_at":"2026-12-04T08:30:00+02:00"}'
    dest.write_text(existing)
    verifier = tmp_path / "fake_release_probe.py"
    verifier.write_text("raise SystemExit(1)")
    with pytest.raises(subprocess.CalledProcessError):
        gate.promote(tmp_path, day, verifier)
    assert dest.read_text() == existing
    verifier.write_text("import sys\nassert sys.argv[1] == '--bundle' and sys.argv[3] == '--stage'")
    gate.promote(tmp_path, day, verifier)
    bundle = json.loads(dest.read_bytes())
    assert bundle["predictions"] == forecast
    assert bundle["samples"]["samples"] == [] and bundle["tactical"] is None
