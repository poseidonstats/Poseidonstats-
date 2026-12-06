"""Mobile Pro sample regression. Run on a published edition with a linked public example."""
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from home_scroll import EDITION, ROOT, offline


def board_route(route):
    url = urlparse(route.request.url)
    if url.hostname == 'board.invalid' and url.path.startswith('/analize/meci/'):
        page = (ROOT / url.path.lstrip('/')).resolve()
        if ROOT in page.parents and page.is_file() and page.suffix == '.html':
            return route.fulfill(path=page)
    return offline(route)


def check(browser, lang):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True,
                            is_mobile=True, timezone_id='Europe/Bucharest', service_workers='block')
    page.set_default_timeout(6000)
    page.route('**/*', board_route)
    page.clock.install(time=EDITION['generated_at'])
    page.goto('https://board.invalid/index.html?lang='+lang)
    exercise(page, lang, EDITION['samples']['samples'][0])
    page.close()


def exercise(page, lang, sample):
    query = page.locator('#team-query')
    pro = page.locator('#pro-fixtures')
    action = page.locator('#public-pro-demo [data-visitor-sample-link]')
    pro.click()
    action.wait_for()
    assert action.get_attribute('href').endswith(f"/{sample['fixture_id']}/{lang}.html")
    query.fill('zz-no-team-999')
    assert not page.locator('#public-pro-demo').is_visible(), 'Unrelated example in empty results'
    assert page.locator('#day-fixtures .fixture-toggle').count() == 0
    for term in (sample['away_team'].lower(), ''):
        query.fill(term)
        action.wait_for()
        assert page.locator('#match-'+str(sample['fixture_id'])).is_visible()
        action.evaluate('(a)=>window.scrollBy(0,a.getBoundingClientRect().top-170)')
        page.wait_for_timeout(180)
        before = action.bounding_box()['y']
        action.tap()
        page.locator('article').first.wait_for()
        page.go_back()
        action.wait_for()
        page.wait_for_timeout(450)
        after = action.bounding_box()['y']
        print(page.context.browser.browser_type.name, lang, repr(term), before, after, flush=True)
        assert pro.get_attribute('aria-pressed') == 'true'
        assert query.input_value() == term
        assert abs(after - before) <= 2
    page.locator('#all-fixtures').click()
    assert not action.is_visible()
    page.locator('#free-fixtures').click()
    assert not action.is_visible()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for engine in (pw.webkit, pw.chromium):
            browser = engine.launch()
            for language in ('ro', 'en'):
                check(browser, language)
            browser.close()
