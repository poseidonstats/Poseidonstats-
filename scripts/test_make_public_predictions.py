"""Teste pentru make_public_predictions.py — reducerea history.json (18 oct 2026).

Scurgerea găsită pe 18 oct: history.json publica selecțiile și procentele TUTUROR meciurilor
din azi și din următoarele 6 zile, inclusiv ale celor `locked` din predictions.json (2.740 de meciuri).
Regula aprobată de Andreea: selecția unui meci blocat devine publică abia după ce meciul s-a jucat
(WIN/LOSS); înainte de meci rămân vizibile doar cele gratuite. Track record-ul rezolvat nu se atinge.
"""
import copy
from datetime import datetime, timedelta

from make_public_predictions import RO, pick_free, reduce_history


def test_completeaza_din_calibrate_azi_fara_sa_schimbe_prioritatea_bucketului():
    today = datetime.now(RO).replace(hour=20).isoformat()
    matches = [dict(fixture_id=i, match_date=today, calibrated=True,
                    country="England", league="Premier League", prob_over_1_5=p)
               for i, p in enumerate([.814, .742, .769, .797, .662, .634], 1)]
    matches += [dict(matches[-1], fixture_id=7, calibrated=False, prob_over_1_5=.85),
                dict(matches[-1], fixture_id=8, prob_over_1_5=.86,
                     match_date=(datetime.now(RO)+timedelta(days=1)).isoformat())]
    assert pick_free(matches) == {1, 2, 3, 4, 5}


def test_nu_inventeaza_a_cincea_selectie_cand_lipsesc_datele_calibrate():
    today = datetime.now(RO).isoformat()
    matches = [dict(fixture_id=i, match_date=today, calibrated=True,
                    country="England", league="Premier League", prob_over_1_5=.8)
               for i in range(4)]
    matches.append(dict(matches[0], fixture_id=5, prob_over_1_5=None))
    assert pick_free(matches) == {0, 1, 2, 3}

HIST = {
    "generated_at": "2026-10-18T05:28:00Z",
    "note": "x",
    "cumulated_markets": [{"name": "Over 1.5", "n": 10, "wins": 8, "losses": 2, "hit_pct": 80.0, "wlo_pct": 49.0, "tier": "noise"}],
    "days": [
        {"date": "2026-10-17", "status": "resolved",
         "totals": {"picks": 2, "wins": 1, "losses": 1, "pending": 0},
         "matches": [{"fixture_id": 1, "time": "20:00", "home": "A", "away": "B", "picks": [
             {"market": "Over 1.5", "prob": 80, "outcome": "WIN"}, {"market": "BTTS Da", "prob": 66, "outcome": "LOSS"}]}]},
        {"date": "2026-10-18", "status": "in_progress",
         "totals": {"picks": 4, "wins": 1, "losses": 0, "pending": 3},
         "matches": [
             {"fixture_id": 2, "time": "13:00", "home": "C", "away": "D", "picks": [{"market": "Over 1.5", "prob": 86, "outcome": "WIN"}]},
             {"fixture_id": 3, "time": "16:00", "home": "E", "away": "F", "picks": [{"market": "Over 1.5", "prob": 84, "outcome": "PENDING"}]},
             {"fixture_id": 4, "time": "18:00", "home": "G", "away": "H", "picks": [
                 {"market": "Over 1.5", "prob": 79, "outcome": "PENDING"}, {"market": "Over 2.5", "prob": 66, "outcome": "PENDING"}]},
         ]},
        {"date": "2026-10-19", "status": "scheduled",
         "totals": {"picks": 1, "wins": 0, "losses": 0, "pending": 1},
         "matches": [{"fixture_id": 5, "time": "19:00", "home": "I", "away": "J", "picks": [{"market": "Over 2.5", "prob": 70, "outcome": "PENDING"}]}]},
    ],
}


def _hist():
    return copy.deepcopy(HIST)


def test_selectiile_pending_ale_meciurilor_blocate_dispar_iar_cele_gratuite_si_rezolvate_raman():
    out = reduce_history(_hist(), free_ids={3})
    azi = next(d for d in out["days"] if d["date"] == "2026-10-18")
    ids = [m["fixture_id"] for m in azi["matches"]]
    assert ids == [2, 3]                      # 2 = rezolvat (WIN), 3 = gratuit; 4 = blocat, doar PENDING → dispare
    assert azi["matches"][1]["picks"][0]["outcome"] == "PENDING"   # la gratuit rămâne și PENDING-ul
    ieri = next(d for d in out["days"] if d["date"] == "2026-10-17")
    assert ieri["matches"][0]["picks"] == HIST["days"][0]["matches"][0]["picks"]   # rezolvatele neatinse


def test_zilele_ramase_fara_meciuri_dispar_si_totalurile_se_recalculeaza():
    out = reduce_history(_hist(), free_ids=set())
    assert [d["date"] for d in out["days"]] == ["2026-10-17", "2026-10-18"]   # 19 oct avea doar PENDING blocat
    azi = next(d for d in out["days"] if d["date"] == "2026-10-18")
    assert azi["totals"] == {"picks": 1, "wins": 1, "losses": 0, "pending": 0, "locked_pending": 3}
    assert azi["status"] == "in_progress"


def test_antetul_si_cumulatul_raman_neatinse_si_reducerea_e_idempotenta():
    o1 = reduce_history(_hist(), free_ids={3})
    assert o1["generated_at"] == HIST["generated_at"]
    assert o1["cumulated_markets"] == HIST["cumulated_markets"]
    assert reduce_history(copy.deepcopy(o1), free_ids={3}) == o1


def test_un_meci_blocat_cu_o_selectie_rezolvata_si_una_pending_pastreaza_doar_rezolvata():
    h = _hist()
    h["days"][1]["matches"][2]["picks"][0]["outcome"] = "LOSS"
    out = reduce_history(h, free_ids=set())
    azi = next(d for d in out["days"] if d["date"] == "2026-10-18")
    m4 = next(m for m in azi["matches"] if m["fixture_id"] == 4)
    assert [p["outcome"] for p in m4["picks"]] == ["LOSS"]
    assert azi["totals"]["locked_pending"] == 2


def test_public_projection_current_calendar_day_only_and_explicit_allowlists(tmp_path):
    import sqlite3
    from make_public_predictions import FREE_KEYS, LOCKED_KEYS, OUTCOMES, public_projection

    db_file = tmp_path / "test.db"
    db = sqlite3.connect(db_file)
    db.executescript("""
        CREATE TABLE fixtures(id, timestamp, status_short, league_id, home_team_id, away_team_id);
        CREATE TABLE teams(id, name);
        CREATE TABLE leagues(id, name, country);
        INSERT INTO teams VALUES (1, 'Home'), (2, 'Away');
        INSERT INTO leagues VALUES (12, 'League', 'Country');
    """)
    # Winter: edition 2 December starts at 22:00 UTC on 1 December.
    start = datetime.fromisoformat("2026-12-01T22:00:00+00:00")
    future = start + timedelta(days=1)
    for i in range(1, 13):
        ts = future if i == 12 else start
        db.execute("INSERT INTO fixtures VALUES (?, ?, ?, 12, 1, 2)",
                   (i, int(ts.timestamp()), 'PST' if i == 10 else 'NS'))
    db.commit()
    db.close()

    def match(i):
        return dict(fixture_id=i, match_date=(future if i == 12 else start).isoformat(),
                    calibrated=i <= 5, prob_over_1_5=.83, prob_home=0, prob_draw=.4, prob_away=.6,
                    prob_btts=.68, xg_home=2.1, private_editorial={'arr': ['private-marker']})

    rows = [match(i) for i in [*range(1, 10), 12, 13]]
    rows[6]['prob_draw'] = None
    rows[7]['prob_home'] = False
    rows[8]['prob_draw'] = 1.4
    source = {'generated_at': '2026-12-02T03:00:00Z', 'matches': rows,
              'private_new_feature': {'pro': 'private-marker'}}
    pristine = copy.deepcopy(source)
    result = public_projection(source, db_file)
    assert source == pristine
    assert {r['fixture_id'] for r in result['schedule']} == set(range(1, 12))
    assert {r['fixture_id'] for r in result['schedule'] if r['status'] == 'PST'} == {10}
    assert all(set(r) == {'fixture_id', 'match_date', 'home_team', 'away_team', 'league', 'country', 'status'}
               for r in result['schedule'])
    assert set(result) == {'generated_at', 'n_matches', 'matches', 'schedule', 'schedule_as_of', 'freemium'}
    indexed = {r['fixture_id']: r for r in result['matches']}
    assert set(indexed) == {r['fixture_id'] for r in rows}
    assert {i for i, r in indexed.items() if r.get('free')} == set(range(1, 6))
    for row in rows[:5]:
        assert indexed[row['fixture_id']] == {**{k: v for k, v in row.items() if k in FREE_KEYS}, 'free': True}
    assert {k: indexed[6][k] for k in OUTCOMES} == {'prob_home': 0, 'prob_draw': .4, 'prob_away': .6}
    assert set(indexed[6]) == set(LOCKED_KEYS) | set(OUTCOMES) | {'locked'}
    for fid in [7, 8, 9, 12, 13]:  # invalid, future or rescheduled/absent from today's schedule
        assert set(indexed[fid]) == set(LOCKED_KEYS) | {'locked'}
    assert "private-marker" not in repr(result)
    assert result['freemium']['free'] == 5
