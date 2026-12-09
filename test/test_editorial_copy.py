from pathlib import Path
import json
import re
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from editorial_copy import corrected_sample_text, editorial_text


@pytest.mark.parametrize(
    ("lang", "phrase"),
    [
        ("ro", "Sezonul curent"),
        ("en", "Current season"),
        ("es", "Temporada actual"),
        ("it", "Stagione in corso"),
        ("fr", "Saison en cours"),
        ("id", "Musim berjalan"),
    ],
)
def test_retains_sample_counts_in_each_language(lang, phrase):
    assert editorial_text(f"aPi–FooTball, {phrase.lower()}: 40/77.", lang) == f"{phrase}: 40/77."


def test_displays_historical_data_limit_without_attribution():
    assert editorial_text("H2H: nessun precedente nel database API-Football.", "it") == "H2H: nessun precedente."
    assert editorial_text("Le classement reçu d'API-Football appartient à une autre série.", "fr") == (
        "Le classement appartient à une autre série."
    )


def test_shipped_html_has_no_vendor_references():
    root = Path(__file__).resolve().parents[1]
    paths = [root / "index.html", root / "meciuri.html", *(root / "analize").glob("*.html")]
    provider = re.compile(r"\bapi[-‐‑–—\s]*football\b", re.IGNORECASE)
    assert not [path for path in paths if provider.search(path.read_text(encoding="utf-8"))]


@pytest.mark.parametrize("lang", ["ro", "en", "es", "it", "fr", "id"])
def test_frozen_sample_erratum_is_exact_and_idempotent(lang):
    root = Path(__file__).resolve().parents[1]
    words = json.loads((root / "assets/i18n.json").read_text())[lang]
    original_verdict = words["sampleCorrection.1635610.oldVerdict"]
    original_model = words["sampleCorrection.1635610.oldBenchmark"]
    original = f"3–5. {original_verdict}\n{original_model}\n49%"
    kickoff = "2026-12-09T20:00:00Z"
    result = corrected_sample_text(1635610, kickoff, lang, original)
    assert result.startswith("3–5.") and result.endswith("49%")
    assert result.count("43/89") == 1 and "176" not in result
    assert corrected_sample_text(1635610, kickoff, lang, result) == result
    assert corrected_sample_text(1635610, kickoff, lang, original_verdict) == original_verdict
    assert corrected_sample_text(1635610, kickoff, lang, original_model) == original_model
    assert corrected_sample_text(1635626, kickoff, lang, original) == original
    assert corrected_sample_text(1635610, "2026-12-08T20:00:00Z", lang, original) == original
    page = (root / f"analize/meci/1635610/{lang}.html").read_text()
    assert "43/89" in page and "49%" in page and "2026-12-09T03:27:38.488103+00:00" in page
