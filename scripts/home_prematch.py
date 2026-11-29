"""Publish a small, time-spread set of verified editorial excerpts for today's home."""

from __future__ import annotations

import json
import re
from datetime import date, datetime
from hashlib import sha256
from pathlib import Path

import featured_pro
import gen_pro_sample as sample
import public_match_pages as pages


FEED = "data/home-prematch.json"
EXCLUDED = (
    "published_late",
    "recovery_kind",
    "recovery_of",
    "exclude_from_forward_test",
    "dry_run",
    "dryrun",
)


def split(value):
    if isinstance(value, dict):
        k, n = value.get("k"), value.get("n")
        if type(k) is int and type(n) is int and 0 <= k <= n and n > 0:
            return [k, n]
    return None


def project(item, published, languages):
    """A bounded projection: keep only the main market and its two observed frequencies."""
    primary = sample.contextual_picks(item) if sample.contextual_pro(item) else []
    if not primary:
        return None
    key = primary[0]["key"]
    picks = item["provenance"]["inputs"]["picks"]
    context = next(pick for pick in picks if pick["key"] == key).get("context") or {}
    home, away = split(context.get("gazda")), split(context.get("oaspete"))
    if not home or not away or context.get("split_teren") is not True:
        return None
    match = item["match"]
    row = {
        "fixture_id": match["fixture_id"],
        "home_team": match["home"],
        "away_team": match["away"],
        "league": match["league"],
        "match_date": match["match_date"],
        "published_at": published,
        "key": key,
        "market": {
            lang: sample.pro_market_label(key, lang, match)
            for lang in sample.TOTAL_MARKET
        },
        "home_split": home,
        "away_split": away,
        "public_languages": languages,
    }

    # Only report this observed failure mode when the frozen score series fully
    # accounts for both split counters. Never infer individual scores from hit counts.
    if key in sample.TOTAL_RANGES and home[0] == home[1] - 1 and away[0] == away[1] - 1:
        low, high = (int(x) for x in sample.TOTAL_RANGES[key].split("–"))
        forms = item["provenance"]["inputs"].get("context") or {}
        exceptions = []
        for field, count in (("forma_gazda", home[1]), ("forma_oaspete", away[1])):
            form = forms.get(field) or []
            parsed = [
                re.fullmatch(r"\S+ (\d+)-(\d+)", score)
                for score in form
                if isinstance(score, str)
            ]
            if len(parsed) != count or not all(parsed):
                break
            totals = [int(score[1]) + int(score[2]) for score in parsed]
            exceptions.append([total for total in totals if not low <= total <= high])
        if exceptions == [[1], [1]]:
            row["single_goal_exceptions"] = True
    return row


def build(day, site, archive):
    output = {"day": day, "matches": [], "pro_fixtures": []}
    path = archive / f"{day}.json"
    raw = path.read_bytes()
    data = json.loads(raw)
    receipt = sample.PP.citeste_livrari(path)
    if (
        data.get("date") != day
        or receipt.get("archive_sha256") != sha256(raw).hexdigest()
    ):
        raise ValueError("Arhiva și chitanța ediției nu corespund.")
    if any(data.get(flag) for flag in EXCLUDED):
        return output
    listings = json.loads((site / "data/predictions.json").read_bytes())
    generated = sample.PP.stamp(listings.get("generated_at"))
    if (
        not generated
        or generated.astimezone(sample.RO).date().isoformat() != day
        or not isinstance(listings.get("matches"), list)
    ):
        raise ValueError("Ediția publică de meciuri nu este disponibilă.")
    rows = {m["fixture_id"]: m for m in listings["matches"]}
    public = {
        r["fixture_id"]: [
            lang
            for lang in r["languages"]
            if lang in sample.TOTAL_MARKET
            and (site / pages.sample_path(r["fixture_id"], lang)).is_file()
        ]
        for r in pages.registry(site)
        if r["day"] == day
    }
    # Four slots in Bucharest time. Within a slot prioritize the official public
    # sample, then established competition/fixture prominence, never hit rate.
    by_slot = {}
    last = None
    for item in data.get("items") or []:
        match = item["match"]
        fid = match["fixture_id"]
        row = rows.get(fid)
        if (
            not row
            or not featured_pro.on_day(match, date.fromisoformat(day))
            or sample.PP.stamp(match["match_date"])
            != sample.PP.stamp(row["match_date"])
            or (row["home_team"], row["away_team"]) != (match["home"], match["away"])
            or not str(item.get("analysis") or "").strip()
        ):
            continue
        published = sample._site_delivery(item, receipt)
        if not published:
            continue
        output["pro_fixtures"].append(fid)
        priority = featured_pro.priority(match, "")
        teaser = project(item, published, public.get(fid, []))
        if teaser is None:
            continue
        kickoff = datetime.fromisoformat(match["match_date"]).astimezone(sample.RO)
        hour = kickoff.hour
        slot = sum(hour >= start for start in (15, 18, 21))
        rank = (
            bool(public.get(fid)),
            priority is not None,
            priority or (0, 0, 0, 0, -fid),
        )
        if last is None or (kickoff, rank) > last[:2]:
            last = (kickoff, rank, teaser)
        if slot not in by_slot or rank > by_slot[slot][0]:
            by_slot[slot] = (rank, teaser)
    selected = list(by_slot.values())
    # Cover the final verified kickoff as well. Displace the least prominent
    # non-public excerpt when all four slots are taken, preserving the full sample.
    if last and all(row["fixture_id"] != last[2]["fixture_id"] for _, row in selected):
        if len(selected) == 4:
            selected.remove(min(selected, key=lambda entry: entry[0]))
        selected.append(last[1:])
    output["matches"] = sorted(
        (row for _, row in selected), key=lambda row: sample.PP.stamp(row["match_date"])
    )
    output["pro_fixtures"] = sorted(set(output["pro_fixtures"]))
    return output


def write(day, site, archive):
    try:
        payload = build(day, site, archive)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        # The catalog's independent retry may run before the matching edition
        # exists. Keep the last complete file; the browser rejects other days.
        print(f"[home-prematch] Ediția {day} amânată: {exc}")
        return None
    pages.write_if_changed(
        site / FEED,
        (
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n"
        ).encode(),
    )
    return payload


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--date", type=date.fromisoformat, required=True)
    args = parser.parse_args()
    result = write(
        args.date.isoformat(), Path(__file__).resolve().parents[1], sample.ARHIVA
    )
    if result is not None:
        print(result["day"], len(result["matches"]), "fișe pentru prima pagină")
