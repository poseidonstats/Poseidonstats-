from datetime import datetime
import json
import subprocess
from pathlib import Path
import sys

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import archive_pages as archive
import gen_seo_pages as seo


def card(i, lang):
    return f'<article class="pro-card pro-card-full"><div class="pro-card-head">Home {i} – Away · League</div><p>{lang} {i}</p></article>'


def test_chunks_fragments_fallback_and_partial_sources(tmp_path):
    day = '2026-11-21'
    groups = []
    items = []
    for i in range(1, 15):
        variants = ''.join(f'<div data-lang="{lang}">{card(i,lang)}</div>' for lang in ('ro','en'))
        groups.append(f'<div class="pro-archive-match" id="m{i}" data-lang-grup>{variants}</div>')
        items.append({'match': {'fixture_id': i}, 'analysis': 'RO', 'analysis_en': 'EN'})
    raw = '<main>' + ''.join(groups) + '\n  <p class="muted">Navigation</p></main>'
    out = tmp_path / 'analize'
    archive.package_day(out, day, raw, [])
    landing = out / (day + '.html')
    text = landing.read_text()
    assert text.count('<article ') == 12
    assert '<option value="m14" data-page="2">' in text
    assert text.count('id="m14"') == 0
    payload = out/'pagini'/day/'fr-2.json'
    assert '<div data-lang="en">' + card(14,'en') in json.loads(payload.read_text())
    stamps = [path.stat().st_mtime_ns for path in (payload,landing)]
    archive.package_day(out, day, raw, [])
    assert [path.stat().st_mtime_ns for path in (payload,landing)] == stamps
    archive.protect_history(out,[{'zi':day,'items':items}])
    for partial in ([], [{'zi':day,'items':items[:-1]}]):
        with pytest.raises(ValueError):
            archive.protect_history(out,partial)
    items[-1]['analysis_en'] = ''
    with pytest.raises(ValueError,match='Missing archived en'):
        archive.protect_history(out,[{'zi':day,'items':items}])


def test_sitemap_ignores_fresh_mtimes_and_marks_only_content_changes(tmp_path, monkeypatch):
    site = tmp_path
    monkeypatch.setattr(seo,'SITE',site)
    monkeypatch.setattr(seo,'SITEMAP',site/'sitemap.xml')
    def git(*args):
        return subprocess.run(['git','-C',str(site),*args],check=True,capture_output=True)
    git('init','-q')
    for name in ('one.html','two.html'):
        (site/name).write_text(name)
    git('add','.')
    git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','Initial fixture')
    initial = git('log','-1','--format=%cs').stdout.decode().strip()
    monkeypatch.setattr(seo,'azi',lambda: datetime(2040,1,1))
    (site/'one.html').touch()
    (site/'two.html').write_text('real change')
    entries = [(seo.BASE+'/'+name,'daily','0.5') for name in ('one.html','two.html')]
    seo.scrie_sitemap(entries)
    blocks = (site/'sitemap.xml').read_text().split('<url>')
    assert f'<lastmod>{initial}</lastmod>' in blocks[1]
    assert '<lastmod>2040-01-01</lastmod>' in blocks[2]
