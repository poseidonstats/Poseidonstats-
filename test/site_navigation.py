"""Exercise the actual local pages without remote requests or analytics."""
from pathlib import Path
import mimetypes
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGES = ['simulator.html', 'index.html', 'metodologie.html', 'track-record.html',
         'istoric.html', 'meciuri.html', 'analize/index.html', 'predictii/index.html',
         'en/predictions/index.html', 'privacy.html', 'terms.html', 'statistici-pariuri.html']


def local(route):
    url = urlsplit(route.request.url)
    path = (ROOT / url.path.lstrip('/')).resolve()
    if url.hostname == 'site.invalid' and path.is_relative_to(ROOT) and path.is_file():
        return route.fulfill(path=path, content_type=mimetypes.guess_type(str(path))[0] or 'application/octet-stream')
    route.abort()


def check(browser, lang, pages):
    page = browser.new_page(viewport={'width': 320, 'height': 740}, service_workers='block', locale=lang)
    page.route('**/*', local)
    page.set_default_timeout(4000)
    for path in pages:
        page.goto('https://site.invalid/' + path + '?lang=' + lang, wait_until='load')
        header = page.locator('body > header').first
        header.locator('.lang-select').wait_for()
        login = header.locator('.members-login:visible, .today-account:visible').first
        menu = header.locator('nav summary')
        for width in (320, 390, 768, 1440):
            page.set_viewport_size({'width': width, 'height': 740})
            page.wait_for_timeout(45)
            if header.locator('#members-bar').count():
                login.wait_for()
                hits = login.evaluate("""n => {
                  const b=n.getBoundingClientRect();
                  return [.2,.5,.85].map(x=>document.elementFromPoint(b.x+b.width*x,b.y+b.height/2)?.closest('a')?.className)
                }""")
                assert all(x in ('members-login', 'today-account') for x in hits), (path, lang, width, hits)
            assert menu.count() == 1 and menu.inner_text().strip() in ('Meniu','Menu'), (path, lang, width)
            menu.click()
            panel = header.locator('nav details[open] > div')
            box = panel.bounding_box()
            assert box and box['x'] >= 0 and box['x']+box['width'] <= width+1, (path, width, box)
            links = panel.locator('a:visible').evaluate_all('a=>a.map(n=>new URL(n.href)).map(u=>u.pathname+u.hash)')
            for destination in ('/index.html#dashboard','/index.html#pro-fixtures','/istoric.html',
                                '/simulator.html','/meciuri.html#abonament','/track-record.html','/metodologie.html'):
                assert destination in links, (path, lang, width, links)
            assert header.evaluate('h=>h.scrollWidth<=innerWidth+1'), (path, lang, width)
            menu.focus()
            page.keyboard.press('Escape')
            assert not panel.count() and menu.evaluate('n=>n===document.activeElement')
        if path in ('index.html','simulator.html'):
            menu.click()
            header.locator('a[data-i18n="webfree.pro"]').click()
            page.wait_for_selector('#pro-fixtures[aria-pressed="true"]')
            assert page.locator('html').get_attribute('lang') == lang
        print(lang, path, 'OK', flush=True)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = getattr(pw, sys.argv[1] if len(sys.argv) > 1 else 'webkit').launch()
        for locale in ('ro', 'en'):
            check(browser, locale, sys.argv[2:] or PAGES)
        browser.close()
