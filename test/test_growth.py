from pathlib import Path
import sys
import json
from datetime import date, timedelta
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import gen_pro_arhiva as archive
import gen_seo_pages_en as seo


def test_window_excludes_today_and_never_uses_other_roles():
    now=date(2026,12,15)
    rows=[dict(zi=str(now-timedelta(days=i)),princ=[1,2],baza=[20,20]) for i in range(32)]
    rows[0]['princ']=[123,123]
    week,month=archive.rolling_primary(rows,str(now))
    assert (week['n'],week['hits'],week['misses'])==(14,7,7)
    assert (month['n'],month['hits'],month['lower'])==(60,30,archive.wilson_lo(30,60))
    assert archive.rolling_primary([],str(now))[0]['rate'] is None


def test_hub_has_only_public_english_reports():
    page=seo.report_hub()
    assert page.count('rel="canonical"')==1 and seo.REPORT_URL in page
    records=json.loads((seo.G.SITE/'data/public-pro-samples.json').read_text())['samples']
    for r in records:
        url=f'../../analize/meci/{r["fixture_id"]}/en.html'
        assert (url in page)==('en' in r['languages'])
