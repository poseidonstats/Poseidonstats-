"""Contract between the frozen team readings, public fixtures and publication retries."""
import json
import sys
from datetime import date, datetime
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import prepare_public_readings as R


DAY = date(2026, 12, 2)
KICKOFF = "2026-12-02T18:00:00Z"


@pytest.fixture(autouse=True)
def edition_clock(monkeypatch):
    class FixedEditionTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(2026, 12, 2, 12, tzinfo=R.RO).astimezone(tz)

    monkeypatch.setattr(R, "datetime", FixedEditionTime)


def inputs():
    fixtures = [{"fixture_id": n, "free": n <= 2, "locked": n > 2, "match_date": KICKOFF,
                 "home_team": f"Home {n}", "away_team": f"Away {n}"} for n in range(1, 4)]
    readings = {str(n): {"echipe": [f"Home {n}", f"Away {n}"], "ko_utc": KICKOFF, "zi_ro": str(DAY),
                         "versiune": "formule_psg test", "familia": ["1-1", "2-1"], "p1x2": [40,35,25],
                         "directia": "1", "goluri": {"interval": [1,3], "cel_mai_probabil": 2, "p_interval": 70}}
                for n in [1, 3]}
    return ({"generated_at": "2026-12-01T22:15:00Z", "matches": fixtures},
            {"zi": str(DAY), "generated_at": "2026-12-02T05:10:00+02:00", "contor": {"complete": 2}, "meciuri": readings})


def test_only_eligible_free_fixtures_are_saved_and_zero_can_be_legitimate(tmp_path):
    predictions, source = inputs()
    assert list(R.public_rows(predictions, source, DAY)) == ["1"]
    assert R.public_rows(predictions, dict(source, meciuri={}, contor={"incomplete": 3}), DAY) == {}
    path = tmp_path / "edition.json"
    R.save(path, source)
    modified = path.stat().st_mtime_ns
    R.save(path, source)
    assert path.stat().st_mtime_ns == modified
    assert json.loads(path.read_text()) == source


@pytest.mark.parametrize("change", ["predictions", "journal", "timestamp", "teams", "kickoff", "incomplete", "errors"])
def test_mismatched_editions_partial_journals_or_postkickoff_data_cannot_pass(change):
    predictions, source = inputs()
    if change == "predictions":
        predictions["generated_at"] = "2026-12-01T18:00:00Z"
    elif change == "journal":
        source["zi"] = "2026-12-01"
    elif change == "timestamp":
        source["generated_at"] = KICKOFF
    elif change == "teams":
        source["meciuri"]["1"]["echipe"].reverse()
    elif change == "kickoff":
        source["meciuri"]["1"]["ko_utc"] = "2026-12-02T18:01:00Z"
    elif change == "incomplete":
        source["contor"]["complete"] = 1
    else:
        source["contor"]["erori"] = 1
    with pytest.raises(ValueError):
        R.public_rows(predictions, source, DAY)


def test_retry_keeps_frozen_edition_only_while_free_selection_and_identities_still_match():
    pred, source = inputs()
    previous = {"generated_at": source["generated_at"], "meciuri": R.public_rows(pred, source, DAY),
                "zile": [str(DAY)], "free_fixture_ids": ["1", "2"]}
    assert R.same_edition(previous, pred, DAY)
    assert not R.same_edition(dict(previous, zile=["2026-12-01"]), pred, DAY)
    assert not R.same_edition(dict(previous, free_fixture_ids=["1", "3"]), pred, DAY)
    with pytest.raises(ValueError):
        R.same_edition(dict(previous, meciuri=source["meciuri"]), pred, DAY)
    pred["matches"][0]["home_team"] = "A renamed team"
    with pytest.raises(ValueError):
        R.same_edition(previous, pred, DAY)


def test_morning_generation_and_retry_use_only_the_verified_committed_snapshot(tmp_path, monkeypatch):
    import subprocess
    from types import SimpleNamespace
    from datetime import datetime

    site = tmp_path / "site"
    data = site / "data"
    data.mkdir(parents=True)
    scripts = tmp_path / "odds_decoder/scripts"
    scripts.mkdir(parents=True)
    journal = tmp_path / "citire_2026-12-02.json"
    pred, source = inputs()
    (data / "predictions.json").write_text(json.dumps(pred))
    (data / "citire.json").write_text(json.dumps({"zile": ["2026-12-01"]}))
    (scripts / "citire_site.py").write_text(
        "import sys\nfrom pathlib import Path\n"
        "assert sys.argv[1:] == ['--zi','2026-12-02','--public','-']\n"
        f"Path({str(journal)!r}).write_text({json.dumps(source)!r})\n"
    )
    def git(*args):
        return subprocess.check_output(["git", "-c", "user.name=Test", "-c", "user.email=test@localhost",
                                        "-c", "commit.gpgsign=false", "-C", str(site), *args])
    git("init", "--quiet")
    git("add", "data")
    git("commit", "-qm", "prior edition")

    class Frozen(datetime):
        @classmethod
        def now(cls, tz=None):
            return cls(2026, 12, 2, 6, tzinfo=R.RO).astimezone(tz)

    monkeypatch.setattr(R, "ROOT", site)
    monkeypatch.setattr(R, "datetime", Frozen)
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    monkeypatch.setitem(sys.modules, "citire_site", SimpleNamespace(
        DATE_CITIRE=tmp_path, TEST_ONESTITATE={"familia": {"sursa": "/private/report.md"}}, NOTA_PUBLICA="Test."))
    monkeypatch.setattr(sys, "argv", ["prepare", "--check-committed"])
    with pytest.raises(ValueError):
        R.main()
    monkeypatch.setattr(sys, "argv", ["prepare"])
    R.main()
    published = (data / "citire.json").read_bytes()
    assert json.loads(published)["test"]["familia"]["sursa"] == "report.md"
    assert list(json.loads(published)["meciuri"]) == ["1"]
    git("add", "data/citire.json")
    git("commit", "-qm", "verified readings")
    # Simulate the independent job recalculating after kickoff and replacing the working file.
    journal.write_text("{}")
    (data / "citire.json").write_text("{}")
    monkeypatch.setattr(sys, "argv", ["prepare", "--check-committed"])
    R.main()
    monkeypatch.setattr(sys, "argv", ["prepare"])
    R.main()
    assert (data / "citire.json").read_bytes() == published


def test_archive_generation_failure_stops_the_daily_publisher_before_staging():
    import subprocess
    script = (Path(__file__).resolve().parents[1] / "scripts/daily_publish.sh").read_text()
    command_start = script.index('"$PY" ~/poseidon-site/scripts/gen_pro_arhiva.py')
    assert command_start < script.index('git add -- "${PUBLISH_PATHS[@]}"') < script.rindex('complete_pending_publication "$revision"')
    command = script[command_start:script.index("\n\n", command_start)]
    result = subprocess.run(["/bin/bash", "-c", 'set -eE\nPY=/usr/bin/false\nLOG=/dev/null\n' +
                             command + '\nprintf "staged"'], capture_output=True)
    assert result.returncode != 0
    assert b"staged" not in result.stdout


def served_fixture():
    predictions, source = inputs()
    return predictions, {"generated_at": source["generated_at"], "meciuri": R.public_rows(predictions, source, DAY),
                         "zile": [str(DAY)], "free_fixture_ids": ["1","2"]}


@pytest.mark.parametrize("case", ["success", "old_then_fresh", "zero", "wrong_ids", "wrong_teams", "lost_reading", "network"])
def test_verify_served_edition_uses_gets_and_the_exact_certified_content(case):
    from copy import deepcopy
    pred, readings = served_fixture()
    if case == "zero":
        readings["meciuri"] = {}
    seen, sleeps = [], []
    def fetch(url, timeout):
        name = url.rsplit('/',1)[1]
        assert name in ("predictions.json", "citire.json") and timeout > 0
        data = deepcopy(pred if name == 'predictions.json' else readings)
        if case == "wrong_ids" and name == "citire.json":
            data['meciuri']['2'] = data['meciuri'].pop('1')
        if case == "wrong_teams" and name == "predictions.json":
            data['matches'][0]['home_team'] = 'Wrong team'
        if case == "lost_reading" and name == "citire.json":
            data['meciuri'] = {}
        if case == "old_then_fresh" and not sleeps:
            data['generated_at'] = "2026-12-01T04:30:00Z"
        seen.append(name)
        return (503, "") if case == "network" else (200, json.dumps(data))
    if case in {"wrong_ids", "wrong_teams", "lost_reading", "network"}:
        with pytest.raises(RuntimeError, match="GitHub Pages"):
            R.verify_served(pred, readings, DAY, get=fetch, attempts=3, pause=5, sleep=sleeps.append)
        assert sleeps == [5,5]
    else:
        R.verify_served(pred, readings, DAY, get=fetch, attempts=3, pause=5, sleep=sleeps.append)
        assert sleeps == ([5] if case=="old_then_fresh" else [])
        assert seen[-2:] == ["predictions.json","citire.json"]


def test_http_publication_reads_real_urls_until_a_stale_response_is_replaced(monkeypatch):
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    from threading import Thread
    pred, readings = served_fixture()
    requests = []

    class Pages(BaseHTTPRequestHandler):
        def do_GET(self):
            requests.append((self.path, self.headers.get("Cache-Control")))
            if self.path == "/data/predictions.json":
                value = pred
            elif self.path == "/data/citire.json":
                value = dict(readings, meciuri={}) if len(requests) == 2 else readings
            else:
                self.send_error(404)
                return
            body = json.dumps(value).encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Pages) as server:
        worker = Thread(target=server.serve_forever)
        worker.start()
        try:
            monkeypatch.setattr(R, "SITE", f"http://127.0.0.1:{server.server_port}")
            R.verify_served(pred, readings, DAY, attempts=2, pause=0)
        finally:
            server.shutdown()
            worker.join()
    assert requests == [("/data/predictions.json", "no-cache"), ("/data/citire.json", "no-cache")] * 2


def test_http_deadline_ends_polling_even_with_spare_attempts():
    pred, readings = served_fixture()
    now, requested = [0], []
    def fetch(url, timeout):
        requested.append(url)
        return 503, ""
    with pytest.raises(RuntimeError, match="GitHub Pages"):
        R.verify_served(pred, readings, DAY, get=fetch, attempts=100, pause=40,
                        deadline_seconds=65, clock=lambda: now[0],
                        sleep=lambda duration: now.__setitem__(0, now[0] + duration))
    assert now[0] == 65 and len(requested) == 2


def test_pending_http_retry_never_rebuilds_pushes_or_notifies_twice(tmp_path):
    import os
    import subprocess
    publisher = (Path(R.__file__).parent / "daily_publish.sh").read_text()
    command = publisher[publisher.index("complete_pending_publication() {"):publisher.index("# 🆕 10 iun 2026")]
    # Use the actual resume branch. No remote is configured, so every attempted push would fail.
    subprocess.run(["git","init","-q",str(tmp_path)],check=True)
    subprocess.run(["git","-C",str(tmp_path),"-c","user.name=Test","-c","user.email=test@localhost",
                    "-c","commit.gpgsign=false","commit","-qm","fixture","--allow-empty"],check=True)
    revision = subprocess.check_output(["git","-C",str(tmp_path),"rev-parse","HEAD"],text=True).strip()
    subprocess.run(["git","-C",str(tmp_path),"update-ref","refs/remotes/origin/main",revision],check=True)
    marker = tmp_path / "pending"
    marker.write_text(f"{DAY} {revision}\n")
    env = dict(os.environ, SITE_REPO=str(tmp_path), PUBLISH_DAY=str(DAY), PENDING_PAGES=str(marker), LOG=str(tmp_path/"log"))
    helpers = """
set -eE
ts() { echo now; }
check_pages() { echo "check $1" >> "$LOG"; test -f "$SITE_REPO/ready"; }
finish_publication() { echo notify >> "$LOG"; }
"""
    def resume():
        return subprocess.run(["bash","-c",helpers + command],env=env,capture_output=True)
    assert resume().returncode != 0 and marker.exists()
    assert "notify" not in (tmp_path/"log").read_text()
    (tmp_path / "ready").touch()
    assert resume().returncode == 0 and not marker.exists()
    assert resume().returncode == 0
    events=(tmp_path/"log").read_text().splitlines()
    assert events.count("check "+revision) == 2 and events.count("notify") == 1


def test_no_changes_and_git_add_share_archive_and_english_paths(tmp_path):
    import subprocess
    script = (Path(R.__file__).parent / "daily_publish.sh").read_text()
    paths = next(line for line in script.splitlines() if line.startswith("PUBLISH_PATHS="))
    assert 'git status --porcelain -- "${PUBLISH_PATHS[@]}"' in script
    assert 'git add -- "${PUBLISH_PATHS[@]}"' in script
    subprocess.run(["git","init","-q",str(tmp_path)],check=True)
    for name in ("analize/edition.html","en/index.html"):
        path = tmp_path / name
        path.parent.mkdir(exist_ok=True)
        path.write_text("update")
        result = subprocess.run(["bash","-c",paths+'\ngit status --porcelain -- "${PUBLISH_PATHS[@]}"'],
                                cwd=tmp_path,text=True,capture_output=True,check=True)
        assert f"?? {path.parent.name}/" in result.stdout
        path.unlink()


@pytest.mark.parametrize("changes", [{"p1x2":[None,30,30]}, {"versiune":"unsupported"}, {"familia":["","other"]}])
def test_unrenderable_reading_cannot_be_in_the_certified_local_count(changes):
    pred, source = inputs()
    source["meciuri"]["1"].update(changes)
    with pytest.raises(ValueError, match="visible report"):
        R.public_rows(pred, source, DAY)
