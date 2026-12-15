"""Promote one complete public edition after the private copies pass their readiness check."""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from datetime import date, datetime
from hashlib import sha256
from pathlib import Path

from featured_pro import COMPETITIONS, on_day
from gen_pro_sample import ARHIVA, PP, _site_delivery
from home_prematch import EXCLUDED
from make_public_predictions import FREE_KEYS, LOCKED_KEYS, N_FREE, OUTCOMES, local_day

ROOT = Path(__file__).resolve().parents[1]
VERIFIER = Path.home() / "poseidon-members/scripts/verify_home_members.py"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def ids(rows):
    values = [row["fixture_id"] for row in rows]
    require(all(type(v) is int and v > 0 for v in values), "Invalid fixture ID")
    require(len(values) == len(set(values)), "Duplicate fixture ID")
    return set(values)


def verify_no_featured_competition(day, published, schedule):
    """Allow a sample-less Pro edition only when every delivered fixture is outside the showcase."""
    path = ARHIVA / f"{day}.json"
    raw = path.read_bytes()
    archive = json.loads(raw)
    require(archive["date"] == day.isoformat() and archive.get("reteta") == "fisa" and
            not any(archive.get(flag) for flag in EXCLUDED),
            "Unverified original Pro edition")
    items = archive["items"]
    require(ids([item["match"] for item in items]) == set(published) and archive["count"] == len(items),
            "Original Pro index mismatch")
    receipt = PP.citeste_livrari(path)
    require(receipt.get("archive_sha256") == sha256(raw).hexdigest(), "Missing original Pro delivery receipt")
    by_id = {row["fixture_id"]: row for row in schedule}
    for item in items:
        match = item["match"]
        fixture = by_id[match["fixture_id"]]
        competition = (match["country"], match["league"])
        require(on_day(match, day) and all(isinstance(s, str) and s.strip() for s in competition)
                and competition == (fixture["country"], fixture["league"]), "Unverified Pro competition")
        require(competition not in COMPETITIONS, "Public example missing for a featured competition")
        require(_site_delivery(item, receipt), "Missing verified site delivery")


def build(root, day):
    data = root / "data"
    edition = date.fromisoformat(day)
    predictions = read(data / "predictions.json")
    require(set(predictions) == {"generated_at", "n_matches", "matches", "schedule_as_of", "schedule", "freemium"}, "Unexpected prediction export")
    require(local_day(predictions["generated_at"]) == edition, "Predictions belong to another edition")
    matches, schedule = predictions["matches"], predictions["schedule"]
    require(len(ids(matches)) == predictions["n_matches"], "Incomplete prediction export")
    scheduled = ids(schedule)
    require(scheduled, "Schedule is empty")
    for row in schedule:
        require(local_day(row["match_date"]) == edition and set(row) <= {"fixture_id", "match_date", "status", "country", "league", "home_team", "away_team"}, "Invalid public schedule")
    free = set()
    for row in matches:
        if row.get("free") is True:
            require(set(row) <= FREE_KEYS | {"free"} and row["fixture_id"] in scheduled and local_day(row["match_date"]) == edition, "Invalid free fixture")
            free.add(row["fixture_id"])
        else:
            require(row.get("locked") is True and set(row) <= set(LOCKED_KEYS + OUTCOMES) | {"locked"}, "Protected fields in public export")
    policy = predictions["freemium"]
    require(set(policy) == {"free", "locked", "policy"} and len(free) == policy["free"] and len(free) <= N_FREE and len(matches) - len(free) == policy["locked"], "Free allocation mismatch")
    index = read(data / "home-prematch.json")
    published = index["pro_fixtures"]
    require(index["day"] == day and len(published) == len(set(published)) and set(published) <= scheduled, "Editorial index incomplete or from another edition")
    samples = [s for s in read(data / "public-pro-samples.json")["samples"] if s["day"] == day]
    require(len(samples) <= (1 if published else 0), "Public example unavailable or ambiguous")
    if published and not samples:
        verify_no_featured_competition(edition, published, schedule)
    for sample in samples:
        require(sample["fixture_id"] in published and set(sample) <= {"day", "fixture_id", "home_team", "away_team", "country", "league", "match_date", "languages"}, "Sample is not in this edition")
        require(set(sample["languages"]) == {"ro", "en", "es", "fr", "it", "id"}, "Missing sample translations")
        for lang in sample["languages"]:
            require((root / "analize/meci" / str(sample["fixture_id"]) / (lang + ".html")).is_file(), "Missing linked public sample")
    tactical_path = data / "public-editorial-b.json"
    tactical = read(tactical_path) if tactical_path.exists() else None
    if not tactical or tactical.get("day") != day or not samples or tactical.get("fixture_id") != samples[0]["fixture_id"]:
        tactical = None
    result_path = data / "home-results.json"
    results = read(result_path) if result_path.exists() else None
    if results and results["day"] == day:
        require(set(results) <= {"day", "updated_at", "results"} and all(set(r) <= {"fixture_id", "status", "ft_h", "ft_a"} for r in results["results"]), "Unexpected public score fields")
    else:
        results = None
    return dict(schema=1, day=day, generated_at=predictions["generated_at"], predictions=predictions,
                prematch=dict(day=day, pro_fixtures=published, matches=[]), samples=dict(samples=samples),
                tactical=tactical, results=results)


def promote(root, day, verifier):
    bundle = build(root, day)
    if bundle["prematch"]["pro_fixtures"] and not bundle["samples"]["samples"]:
        subprocess.run([sys.executable, str(Path.home() / "football_predictor/scripts/poseidon/freeze_predictions.py"),
                        "--check-frozen"], check=True)
    dest = root / "data/home-edition.json"
    if dest.exists():
        previous = read(dest)
        require((day, datetime.fromisoformat(bundle["generated_at"])) >= (previous["day"], datetime.fromisoformat(previous["generated_at"])), "Refusing an older edition")
    with tempfile.NamedTemporaryFile(mode="w", dir=dest.parent, delete=False, encoding="utf-8") as file:
        tmp = Path(file.name)
        try:
            json.dump(bundle, file, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            file.write("\n")
            file.flush()
            subprocess.run([sys.executable, str(verifier), "--bundle", str(tmp), "--stage"], check=True)
            os.chmod(tmp, 0o644)
            os.replace(tmp, dest)
        finally:
            tmp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("day")
    parser.add_argument("--verifier", type=Path, default=VERIFIER)
    args = parser.parse_args()
    promote(ROOT, args.day, args.verifier)
