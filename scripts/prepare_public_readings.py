"""Publish the day's team readings against the reduced public fixture list."""
import argparse
import copy
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from site_check_live import SITE, cod, get as http_get


ROOT = Path(__file__).resolve().parents[1]
RO = ZoneInfo("Europe/Bucharest")


def timestamp(value):
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        raise ValueError(f"timestamp without timezone: {value}")
    return dt


def readable(row):
    """Field contract used by assets/citire.js to render the public match report."""
    def percent(value):
        return type(value) in (int, float) and 0 <= value <= 100

    def integer(value):
        return percent(value) and int(value) == value

    def vector(items, length, check):
        return isinstance(items, list) and len(items) == length and all(check(x) for x in items)

    def score(value):
        return isinstance(value, str) and re.fullmatch(r"[0-9]{1,2}-[0-9]{1,2}", value) is not None

    goals = row.get("goluri")
    opening = row.get("deschide")
    return (isinstance(row.get("versiune"), str) and row["versiune"].startswith("formule_psg ")
            and vector(row.get("familia"), 2, score) and row.get("directia") in ("1", "X", "2")
            and vector(row.get("p1x2"), 3, percent) and isinstance(goals, dict)
            and vector(goals.get("interval"), 2, integer) and goals["interval"][0] <= goals["interval"][1]
            and integer(goals.get("cel_mai_probabil")) and percent(goals.get("p_interval"))
            and (opening is None or (isinstance(opening, dict) and "echipa" in opening
                                     and opening["echipa"] in (None, "gazda", "oaspetele")
                                     and percent(opening.get("p"))))
            and (row.get("p00_pauza") is None or percent(row["p00_pauza"])))


def public_rows(predictions, source, today):
    generated = timestamp(source["generated_at"])
    day = today.isoformat()
    if (timestamp(predictions["generated_at"]).astimezone(RO).date() != today
            or source["zi"] != day or generated.astimezone(RO).date() != today):
        raise ValueError(f"predictions and readings must both belong to {day}")
    if generated > datetime.now(RO):
        raise ValueError("the reading journal timestamp is in the future")
    rows = source["meciuri"]
    if not isinstance(rows, dict) or not isinstance(predictions["matches"], list):
        raise ValueError("invalid fixtures or readings")
    if source["contor"].get("erori", 0) or source["contor"].get("complete", 0) != len(rows):
        raise ValueError("incomplete reading journal")
    public = {}
    for match in predictions["matches"]:
        if match.get("free") is not True:
            continue
        if match.get("locked"):
            raise ValueError("conflicting free and locked flags")
        key = str(match["fixture_id"])
        if key not in rows:
            continue  # Some free fixtures have insufficient history for this model.
        row = rows[key]
        kickoff = timestamp(match["match_date"])
        if (row["zi_ro"] != day or kickoff.astimezone(RO).date() != today
                or generated >= kickoff or row["ko_utc"] != match["match_date"]
                or row["echipe"] != [match["home_team"], match["away_team"]]):
            raise ValueError(f"reading for fixture {key} has a different identity or kickoff")
        if not readable(row):
            raise ValueError(f"reading for fixture {key} cannot produce a visible report")
        public[key] = row
    return public


def free_ids(predictions, today):
    return sorted(str(m["fixture_id"]) for m in predictions["matches"]
                  if m.get("free") is True and timestamp(m["match_date"]).astimezone(RO).date() == today)


def same_edition(current, predictions, today):
    if (current.get("zile") != [today.isoformat()]
            or current.get("free_fixture_ids") != free_ids(predictions, today)):
        return False
    rows = current["meciuri"]
    wrapped = {"zi": today.isoformat(), "generated_at": current["generated_at"],
               "meciuri": rows, "contor": {"complete": len(rows)}}
    if set(public_rows(predictions, wrapped, today)) != set(rows):
        raise ValueError("published readings contain an ineligible fixture")
    return True


def verify_served(predictions, readings, today, *, get=http_get, attempts=12, pause=40,
                  sleep=time.sleep, deadline_seconds=480, clock=time.monotonic):
    """Confirm both public responses against one frozen commit. Polling has no write side effects."""
    if not same_edition(readings, predictions, today):
        raise ValueError(f"{today}: committed readings do not match the edition")
    expected_files = {"predictions.json": json.dumps(predictions, sort_keys=True),
                      "citire.json": json.dumps(readings, sort_keys=True)}
    deadline = clock() + deadline_seconds
    for attempt in range(1, attempts + 1):
        try:
            for name, expected in expected_files.items():
                remaining = deadline - clock()
                if remaining <= 0:
                    raise ValueError("termen expirat")
                status, body = get(f"{SITE}/data/{name}", timeout=min(10, remaining))
                if clock() > deadline:
                    raise ValueError(f"{name}: termen expirat")
                if status != 200:
                    raise ValueError(f"{name}: {cod(status, body)}")
                # Ignore JSON formatting but preserve types (True == 1 under Python equality).
                if json.dumps(json.loads(body), sort_keys=True) != expected:
                    raise ValueError(f"{name}: conținut diferit față de commitul verificat")
            print(f"[GitHub Pages] {today}: ediție confirmată prin HTTP, "
                  f"{len(readings['meciuri'])} meciuri cu citire din {len(readings['free_fixture_ids'])} gratuite")
            return
        except ValueError as error:
            reason = str(error)
            print(f"[GitHub Pages] {today}, încercarea {attempt}/{attempts}: {reason}", file=sys.stderr)
        remaining = deadline - clock()
        if attempt == attempts or remaining <= 0:
            break
        sleep(min(pause, remaining))
    raise RuntimeError(f"[GitHub Pages] Ediția {today} NU a fost confirmată: {reason}")


def committed(name, revision="HEAD"):
    result = subprocess.run(["git", "-C", str(ROOT), "show", f"{revision}:data/{name}"],
                            capture_output=True, check=True)
    return json.loads(result.stdout)


def save(path, output):
    serialized = json.dumps(output, ensure_ascii=False, indent=1) + "\n"
    if path.is_file() and path.read_text() == serialized:
        return
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False, encoding="utf-8") as temp:
        temp.write(serialized)
    os.chmod(temp.name, 0o644)
    os.replace(temp.name, path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--predictions", type=Path, default=ROOT / "data/predictions.json")
    parser.add_argument("--output", type=Path, default=ROOT / "data/citire.json")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check-committed", action="store_true",
                        help="check the committed edition before skipping a retry")
    mode.add_argument("--check-served", metavar="COMMIT",
                      help="read-only HTTP verification against both data files from this commit")
    args = parser.parse_args()
    today = datetime.now(RO).date()
    if args.check_served:
        verify_served(committed("predictions.json", args.check_served),
                      committed("citire.json", args.check_served), today)
        return
    predictions = committed("predictions.json") if args.check_committed else json.loads(args.predictions.read_text())
    if timestamp(predictions["generated_at"]).astimezone(RO).date() != today:
        raise ValueError("stale predictions; prepare the public predictions first")
    current = committed("citire.json")
    try:
        frozen = same_edition(current, predictions, today)
    except (ValueError, KeyError, TypeError) as error:
        if args.check_committed:
            raise
        print(f"Rechecking fixtures against the journal: {error}", file=sys.stderr)
        frozen = False
    if frozen:
        if not args.check_committed:
            save(args.output, current)
        return
    if args.check_committed:
        raise ValueError("committed readings are from a different edition")

    # The independent 05:50 job also produces this journal. On an earlier publication,
    # run its normal generator now, keeping its full output outside the public site.
    private_scripts = Path.home() / "odds_decoder/scripts"
    sys.path.insert(0, str(private_scripts))
    import citire_site as generator
    journal = generator.DATE_CITIRE / f"citire_{today}.json"
    if not journal.exists():
        subprocess.run([sys.executable, str(private_scripts / "citire_site.py"),
                        "--zi", today.isoformat(), "--public", "-"], check=True)
    source = json.loads(journal.read_text())
    rows = public_rows(predictions, source, today)
    test = copy.deepcopy(generator.TEST_ONESTITATE)
    for metric in test.values():
        if isinstance(metric, dict) and "sursa" in metric:
            metric["sursa"] = Path(metric["sursa"]).name
    note = generator.NOTA_PUBLICA.replace("cu rezultatele din API-Football.", "cu rezultatele confirmate.")
    output = {"generated_at": source["generated_at"], "zile": [today.isoformat()],
              "meciuri": rows, "test": test, "nota": note, "free_fixture_ids": free_ids(predictions, today)}
    save(args.output, output)
    print(f"{today}: {len(rows)} public readings")


if __name__ == "__main__":
    main()
