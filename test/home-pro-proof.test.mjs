import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = read('index.html');
const catalog = read('meciuri.html');

test('the hero offers direct access to the free list and the archived proof before either promotion', () => {
  const title = home.indexOf('Predicții înainte de meci. Rezultate pe care le poți verifica.');
  const proof = home.indexOf('id="comparatie-basic-pro"');
  assert.ok(title > 0 && proof > title);
  const hero = home.slice(title, proof);
  assert.match(hero, /href="#dashboard"[^>]+data-conversion="predictions"/);
  assert.match(hero, /href="#comparatie-basic-pro"[^>]+data-conversion="sample"[^>]+data-conversion-source="hero"/);
  for (const offer of ['id="oferta-aplicatii"', 'pro-membership-promo-home']) assert.ok(proof < home.indexOf(offer));
  const evidence = home.slice(proof, home.indexOf('id="oferta-aplicatii"'));
  for (const [a, b] of [['comparison.basic"', 'comparison.pro"'], ['comparison.pro"', 'comparison.resultTitle"']]) {
    assert.ok(evidence.indexOf(a) >= 0 && evidence.indexOf(a) < evidence.indexOf(b));
  }
  assert.match(evidence, /1–1[\s\S]*1X s-a confirmat[\s\S]*s-au marcat două[\s\S]*07:34/);
  assert.match(evidence, /href="analize\/2026-11-20.html#m1575221"[^>]+data-conversion="sample"[^>]+data-conversion-source="sample"/);
  assert.match(evidence, /href="meciuri.html#abonament-pro"[^>]+data-conversion="plan-intent"[^>]+data-conversion-source="sample"[^>]+data-conversion-tier="pro"/);
});

test('the catalogue keeps the existing checkout for web Pro and the two app destinations separate', () => {
  const web = catalog.match(/<article class="conversion-plan conversion-plan-pro"[\s\S]*?<\/article>/)[0];
  const apps = catalog.match(/<div class="conversion-apps"[\s\S]*?<\/div>/)?.[0];
  assert.match(web, /href="https:\/\/www.patreon.com\/checkout\/PoseidonPredictions\?rid=28975836"[^>]+data-conversion="plan-outbound"[^>]+data-conversion-tier="pro"/);
  assert.doesNotMatch(web, /apps.apple.com|play.google.com/);
  assert.ok(apps);
  assert.match(apps, /data-i18n="approved.plans.scope"/);
  assert.match(apps, /href="https:\/\/apps.apple.com\/app\/poseidon-stats\/id6824537161"/);
  assert.match(apps, /href="https:\/\/play.google.com\/store\/apps\/details\?id=com.poseidonstats.app"/);
});

test('each supported language has the proof headings and the new actions', () => {
  const dictionary = JSON.parse(read('assets/i18n.json'));
  for (const lang of ['ro', 'en', 'es', 'it', 'fr', 'id']) {
    for (const key of ['visitor.home.proofTitle', 'visitor.home.proofLink', 'comparison.basic', 'comparison.pro',
      'comparison.resultTitle', 'comparison.membership', 'comparison.archive', 'comparison.webCheckout']) {
      assert.ok(dictionary[lang][key], lang + ' ' + key);
    }
  }
});
