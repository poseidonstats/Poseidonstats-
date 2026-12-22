"""Editorial highlights from the public, dated match tables. Never re-score a pick."""
from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from html import escape, unescape
from pathlib import Path


@dataclass(frozen=True)
class Example:
    day: date
    time: str
    home: str
    away: str
    score: str
    picks: tuple[tuple[str, int, bool], ...]


# Only accept the four cells emitted by gen_seo_pages.pagina_zi. In particular,
# neither a pending selection nor a score alone constitutes a verified prediction.
ROW = re.compile(
    r'<tr><td>([^<]*)</td><td><strong>([^<]+)</strong>\s*–\s*<strong>([^<]+)</strong>'
    r'<br><span [^>]+>([^<]+) · ([^<]+)</span></td><td>(\d+)-(\d+)</td><td>((?:(?!</?t[dr]\b).)*)</td></tr>',
    re.DOTALL,
)
PICK = re.compile(r'<span class="pick-row(?: [^"]*)?">([✅❌]) ([^<]+?) (\d{1,3})%</span>')


def examples(folder: Path, through: date) -> dict[tuple[str, str], list[Example]]:
    """One pass, latest three distinct publicly settled fixtures per competition."""
    result = defaultdict(list)
    for path in sorted(folder.glob("????-??-??.html"), reverse=True):
        try:
            day = date.fromisoformat(path.stem)
        except ValueError:
            continue
        if day > through or day.isoformat() != path.stem or not path.is_file():
            continue
        fixtures = {}
        for match in ROW.finditer(path.read_text(encoding="utf-8")):
            clock, home, away, country, league, h, a, raw = match.groups()
            key = unescape(country), unescape(league)
            if len(result.get(key, ())) == 3:
                continue
            picks = tuple((unescape(label), int(pct), mark == "✅") for mark, label, pct in PICK.findall(raw)
                          if int(pct) <= 100)
            if not picks:
                continue
            row = Example(day, clock, unescape(home), unescape(away), f"{h}–{a}", picks)
            identity = (key, row.home, row.away)
            # If the page contradicts itself, do not choose one of the two outcomes.
            fixtures[identity] = row if fixtures.get(identity, row) == row else None
        for (key, _, _), row in sorted(fixtures.items(), key=lambda x: x[1].time if x[1] else "", reverse=True):
            if row and len(result[key]) < 3:
                result[key].append(row)
    return dict(result)


def recent_days(history: dict, today: date) -> list[dict]:
    """The public summary is limited to complete days within the declared window."""
    window = history.get("recent_journal")
    try:
        start = date.fromisoformat(window["from"]) if window is not None else date.min
        end = date.fromisoformat(window["to"]) if window is not None else date.max
    except (TypeError, KeyError, ValueError):
        return []
    available = []
    for day in history.get("days", []):
        try:
            stamp = date.fromisoformat(day["date"])
        except (TypeError, KeyError, ValueError):
            continue
        if start <= stamp <= end and stamp < today and day.get("status") != "in_progress":
            available.append(day)
    return available


def label(key: str, ro: str, en: str, english: bool) -> str:
    return escape(en) if english else f'<span data-i18n="{key}">{escape(ro)}</span>'


def window_label(days: list[dict], english: bool) -> str:
    if not days:
        return ""
    dates = sorted({date.fromisoformat(day["date"]) for day in days})
    limits = [dates[0]] if len(dates) == 1 else [dates[0], dates[-1]]
    period = " – ".join(
        f'<time datetime="{d}" data-date="{d}">{d.strftime("%d %b %Y" if english else "%d.%m.%Y")}</time>'
        for d in limits
    )
    caption = label("league.period", "Perioada verificată", "Period covered", english)
    return f'<p class="league-period">{caption} · {period}</p>'


MARKETS = {
    "Over 1.5": ("league.over15", "Peste 1,5 goluri", "Over 1.5 goals"),
    "Over 2.5": ("league.over25", "Peste 2,5 goluri", "Over 2.5 goals"),
    "Over 3.5": ("league.over35", "Peste 3,5 goluri", "Over 3.5 goals"),
    "Under 2.5": ("league.under25", "Sub 2,5 goluri", "Under 2.5 goals"),
    "Under 3.5": ("league.under35", "Sub 3,5 goluri", "Under 3.5 goals"),
    "BTTS Da": ("piata.btts", "Ambele marchează", "Both teams to score"),
    "BTTS Nu": ("league.ng", "Cel puțin o echipă nu marchează", "At least one team fails to score"),
    "1 (Home)": ("piata.home", "Victorie gazde", "Home win"),
    "2 (Away)": ("piata.away", "Victorie oaspeți", "Away win"),
    "1X": ("league.1x", "Gazde sau egal", "Home win or draw"),
    "X2": ("league.x2", "Oaspeți sau egal", "Away win or draw"),
}


def archive_panel(rows: list[Example], english: bool) -> str:
    if not rows:
        return ""
    heading = label("league.examples", "Meciuri verificate din arhivă", "Predictions checked against results", english)
    hint = label("league.hint", "Procentele sunt cele publicate înainte de start. Deschide data pentru bilanțul zilei.",
                 "Percentages are the original pre-match estimates. Open a date to see the day's results.", english)
    items = []
    for row in rows:
        url = f"../../predictii/arhiva/{row.day}.html?lang=en" if english else f"arhiva/{row.day}.html"
        stamp = row.day.strftime("%d %b %Y" if english else "%d.%m.%Y")
        selections = []
        for market, probability, hit in row.picks:
            name = label(*MARKETS[market], english) if market in MARKETS else escape(market)
            verdict = (label("league.hit", "Reușită", "Hit", english) if hit
                       else label("league.miss", "Ratată", "Miss", english))
            style = "league-hit" if hit else "league-miss"
            selections.append(f'<span class="league-pick">{name} · {probability}% '
                              f'<span class="{style}">{verdict}</span></span>')
        items.append(f'<li><a href="{url}"><time datetime="{row.day}" data-date="{row.day}">{stamp}</time></a>'
                     f'<strong>{escape(row.home)} – {escape(row.away)}</strong><b>{row.score}</b>'
                     f'<div>{"".join(selections)}</div></li>')
    return (f'<section class="league-archive"><h2>{heading}</h2><p>{hint}</p>'
            f'<ol>{"".join(items)}</ol></section>')
