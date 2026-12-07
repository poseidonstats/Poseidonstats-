"""Run with Python + Playwright WebKit. Only serve files from the local checkout."""
import json
from copy import deepcopy
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
source = json.loads((ROOT / "data/history.json").read_text())
day = max((d for d in source["days"] if d["status"] == "resolved"), key=lambda d:d["date"])
labels = {"ro":"Ratată","en":"Miss","fr":"Manqué","es":"Fallado","it":"Mancato","id":"Meleset"}

def local(route):
    url = urlparse(route.request.url)
    path = (ROOT / url.path.lstrip("/")).resolve()
    if url.hostname == "example.test" and ROOT in path.parents and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()

with sync_playwright() as p:
    browser = p.webkit.launch()
    page = browser.new_page(service_workers="block")
    page.route("**/*", local)
    for lang, miss in labels.items():
        page.goto("https://example.test/track-record.html?lang="+lang)
        page.wait_for_selector("#track-recent [data-fixture]",timeout=3000)
        page.wait_for_selector("html[lang="+lang+"] .lang-select")
        assert page.locator("#track-recent [data-fixture]").count()==len(day["matches"])
        for m in day["matches"]:
            card=page.locator(f'#track-recent [data-fixture="{m["fixture_id"]}"]')
            assert m["home"] in card.inner_text() and m["away"] in card.inner_text()
            assert f'{m["ft_h"]}–{m["ft_a"]}' in card.inner_text()
            assert card.locator("time").get_attribute("datetime")==m["publication"]["edition_time"]
            assert card.locator("[data-outcome]").count()==len(m["picks"])
            for i,pick in enumerate(m["picks"]):
                row=card.locator("[data-outcome]").nth(i)
                assert row.get_attribute("data-outcome")==pick["outcome"]
                assert str(pick["prob"])+"%" in row.inner_text()
                if pick["outcome"]=="LOSS":
                    assert miss in row.inner_text()
        for width in (320,390,1280):
            page.set_viewport_size({"width":width,"height":850})
            assert page.locator("#track-recent").evaluate("n=>n.scrollWidth<=n.clientWidth"),(lang,width)
        print(lang, day["date"],day["totals"])
    def check_unavailable(bad_day):
        page.route("**/data/history.json",lambda route:route.fulfill(json={"days":[bad_day]}))
        page.goto("https://example.test/track-record.html?lang=en")
        page.wait_for_selector("#track-results p")
        assert "unavailable" in page.locator("#track-results").inner_text()
        assert not page.locator("#track-recent [data-fixture]").count()
        page.unroute("**/data/history.json")

    check_unavailable(dict(day, status="in_progress"))
    duplicate=deepcopy(day)
    duplicate["matches"].append(duplicate["matches"][0])
    check_unavailable(duplicate)
    missing=deepcopy(day)
    missing["matches"][0]["ft_h"]=None
    check_unavailable(missing)
    late=deepcopy(day)
    pub=late["matches"][0]["publication"]
    pub["edition_time"]=pub["match_date"]
    check_unavailable(late)
    print("Pending, duplicate fixture, unconfirmed FT, late edition rejected")
    browser.close()
