"""Offline position regression on the published list. Run with Python + Playwright."""
import json
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EDITION = json.loads((ROOT / 'data/home-edition.json').read_text())


def offline(route):
    url = urlparse(route.request.url)
    file = (ROOT / url.path.lstrip('/')).resolve()
    if (url.hostname == 'board.invalid' and ROOT in file.parents and file.is_file()
            and (file.name == 'index.html' or file.relative_to(ROOT).parts[0] in ('assets', 'data'))):
        return route.fulfill(path=file)
    return route.abort()


def tap_at(page, row, top):
    row.evaluate('(e,y)=>scrollBy(0,e.getBoundingClientRect().top-y)', top)
    page.wait_for_timeout(100)
    box = row.bounding_box()
    point = (box['x'] + 62, box['y'] + box['height'] / 2)
    if page.viewport_size['width'] < 800:
        page.touchscreen.tap(*point)
    else:
        page.mouse.click(*point)
    page.wait_for_timeout(250)
    return box['y']


def check(engine, width):
    browser = engine.launch()
    page = browser.new_page(viewport={'width': width, 'height': 844},
                            is_mobile=width < 800, has_touch=width < 800,
                            service_workers='block', timezone_id='Europe/Bucharest')
    page.route('**/*', offline)
    page.clock.install(time=EDITION['generated_at'])
    page.goto('https://board.invalid/index.html?lang=en')
    page.locator('.fixture-toggle .free-note').first.wait_for(timeout=8000)
    rows = page.locator('#day-fixtures .fixture-toggle')
    index = rows.evaluate_all("xs=>xs.findIndex(e=>e.querySelector('.free-note'))")
    assert 0 <= index < rows.count() - 2, 'Use a full edition with a free report before other matches'
    previous, selected = rows.nth(index), rows.nth(index + 1)
    tap_at(page, previous, 175)
    panel = page.locator('#' + previous.get_attribute('aria-controls'))
    panel.locator('summary').first.click()
    panel.locator('.match-report').wait_for(timeout=5000)
    assert panel.bounding_box()['height'] > 300
    before = tap_at(page, selected, 215)
    after = selected.bounding_box()['y']
    print(engine.name, width, before, after)
    assert abs(before - after) <= 2
    details = page.locator('#' + selected.get_attribute('aria-controls'))
    assert details.is_visible() and 0 < details.bounding_box()['y'] < 740
    tap_at(page, selected, 215)
    assert not details.is_visible() and abs(selected.bounding_box()['y'] - before) <= 2
    tap_at(page, selected, 720)
    assert details.is_visible() and 0 < details.bounding_box()['y'] < 740
    browser.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for engine, width in [(pw.webkit, 390), (pw.chromium, 390), (pw.chromium, 1280)]:
            check(engine, width)
