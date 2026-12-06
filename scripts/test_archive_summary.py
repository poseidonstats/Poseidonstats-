"""Compare the lesson against every settled row, including contextual alternatives."""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gen_pro_arhiva as archive  # noqa: E402
from archive_copy import copy  # noqa: E402
from archive_pages import LANGUAGES  # noqa: E402


@pytest.mark.parametrize(
    "values,key,ro,en",
    [
        (
            [True],
            "singleHit",
            "Selecția evaluată a fost confirmată.",
            "The settled selection was correct.",
        ),
        (
            [False],
            "singleMiss",
            "Selecția evaluată a fost ratată.",
            "The settled selection was incorrect.",
        ),
        (
            [True, True],
            "allHit",
            "Toate selecțiile evaluate au fost confirmate.",
            "All settled selections were correct.",
        ),
        (
            [False, False],
            "allMiss",
            "Toate selecțiile evaluate au fost ratate.",
            "All settled selections were incorrect.",
        ),
        (
            [True, False],
            "mixed",
            "Unele selecții evaluate au fost confirmate, altele au fost ratate.",
            "Some settled selections were correct and others were incorrect.",
        ),
        (
            [False, True],
            "mixed",
            "Unele selecții evaluate au fost confirmate, altele au fost ratate.",
            "Some settled selections were correct and others were incorrect.",
        ),
        (
            [None],
            "neev",
            "Scorul disponibil nu permite verificarea automată a selecțiilor.",
            "The available score cannot settle these selections automatically.",
        ),
        (
            [],
            "neev",
            "Scorul disponibil nu permite verificarea automată a selecțiilor.",
            "The available score cannot settle these selections automatically.",
        ),
    ],
)
def test_lesson(monkeypatch, values, key, ro, en):
    monkeypatch.setattr(archive, "contextual_pro", lambda _: True)
    picks = [
        {"tip": "Principal" if i == 0 else "Alternativă", "piata": "GG"}
        for i in range(len(values))
    ]
    monkeypatch.setattr(archive, "contextual_picks", lambda _: picks)
    outcomes = iter(values)
    monkeypatch.setattr(archive, "evalueaza_pick", lambda *_: next(outcomes))
    v = archive.verifica(
        {"match": {"home": "A", "away": "B"}, "analysis": ""}, {"gh": 1, "ga": 0}
    )
    assert [p["ok"] for p in v["picks"]] == values
    k, _, text = v["lectie_fraze"][0]
    assert k == "arhiva.lectie." + key
    assert text == copy(k, "ro") == ro
    assert copy(k, "en") == en
    assert all(copy(k, lang).strip() for lang in LANGUAGES)


def test_unsettled_rows_do_not_count():
    assert archive.summary_key([{"ok": None}, {"ok": False}]) == "singleMiss"
