import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = read('index.html');
const catalog = read('meciuri.html');

test('today’s match search and free filter precede the proof and both promotions', () => {
  const title = home.indexOf('id="today-title"');
  const proof = home.indexOf('id="comparatie-basic-pro"');
  assert.ok(title > 0 && proof > title);
  const list = home.slice(title, proof);
  assert.match(list, /id="team-query" type="search"/);
  assert.match(list, /id="free-fixtures"/);
  assert.match(list, /id="day-fixtures"/);
  for (const offer of ['id="oferta-aplicatii"', 'pro-membership-promo-home']) assert.ok(proof < home.indexOf(offer));
  const evidence = home.slice(proof, home.indexOf('id="oferta-aplicatii"'));
  for (const [a, b] of [['comparison.basic"', 'comparison.pro"'], ['comparison.pro"', 'comparison.resultTitle"']]) {
    assert.ok(evidence.indexOf(a) >= 0 && evidence.indexOf(a) < evidence.indexOf(b));
  }
  assert.match(evidence, /Schalke 04 – Borussia Dortmund[\s\S]*2026-12-06[\s\S]*54%[\s\S]*46%[\s\S]*sub 2,5 goluri/);
  assert.match(evidence, /Schalke 0–1 Dortmund[\s\S]*06:18[\s\S]*16:30/);
  assert.doesNotMatch(evidence, /Bayern|Köln|1575221|2026-11-20|07:34/);
  const scores = evidence.match(/class="comparison-scores"[^>]*>(.*?)<\/p>/)[1];
  assert.deepEqual([...scores.matchAll(/<span>([^<]+)<\/span>/g)].map(m=>m[1]),['0–0','0–0','0–1','0–2','0–0']);
  assert.match(evidence, /href="analize\/2026-12-06.html#m1575246"[^>]+data-conversion="sample"[^>]+data-conversion-source="sample"/);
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

test('the derby card is consistent in the initial document, first English paint and all six languages', () => {
  const dictionary=JSON.parse(read('assets/i18n.json'));
  const early=read('assets/home-visitor.js');
  const report=home.slice(home.indexOf('id="comparatie-basic-pro"'),home.indexOf('id="oferta-aplicatii"'));
  for (const field of ['basicText','pick','homeText','awayText','result','timing']) {
    const key='comparison.s04bvb.'+field;
    assert.ok(report.includes('data-i18n="'+key+'">'+dictionary.ro[key]),key);
    assert.ok(early.includes('"'+key+'": '+JSON.stringify(dictionary.en[key])),key);
    for(const lang of ['ro','en','es','it','fr','id']) {
      const t=dictionary[lang][key];
      assert.ok(t && !/Bayern|Köln|Cologne|Neuer|Díaz|07:34|21:30/.test(t),lang+' '+key);
      if(field==='basicText') assert.match(t,/54.*46/);
      if(field==='pick') assert.match(t,/2[.,]5/);
      if(field==='result') assert.match(t,/Schalke 0–1 Dortmund/);
      if(field==='timing') assert.match(t,/06(?:[.:]| h )18.*16(?:[.:]| h )30/);
    }
  }
});
