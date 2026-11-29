import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const require = createRequire(import.meta.url);
const {searchOrder,articleURL,memberReportURL} = require('../assets/home-ticket-search.js');
const {normalizeSearch} = require('../assets/home-dashboard.js');
const visitorSource = readFileSync(new URL('../assets/home-visitor.js',import.meta.url),'utf8');
const day = '2026-11-29', now = Date.parse(day+'T10:00:00Z');
const row = (fixture_id,hour,home_team,away_team) => ({
  fixture_id,match_date:day+'T'+hour+':00:00Z',home_team,away_team
});

test('both teams are searchable and upcoming matches precede started matches', () => {
  const early = row(1,'08','Lyon','Köln'), late = row(2,'15','Köln','Nice'), kickoff = row(3,'10','Dijon','Köln');
  assert.deepEqual(searchOrder([early,late,kickoff],'  koln ',now,normalizeSearch),[late,kickoff,early]);
  assert.deepEqual(searchOrder([early,late,kickoff],'NIce',now,normalizeSearch),[late]);
  assert.deepEqual(searchOrder([early,late,kickoff],'Madrid',now,normalizeSearch),[]);
});

test('free article requires its published language, fixture identity and matching kick-off', () => {
  const match = row(9,'14','B','L');
  const sample = {...match,day,languages:['ro','it']};
  const teaser = {...match,public_languages:[]};
  assert.equal(articleURL(match,day,'it',sample,teaser),'analize/meci/9/it.html');
  assert.equal(articleURL(match,day,'fr',sample,teaser),'');
  assert.equal(articleURL(match,day,'ro',null,teaser),'');
  assert.equal(articleURL(match,day,'ro',{...sample,fixture_id:8},teaser),'');
  assert.equal(articleURL(match,day,'ro',{...sample,match_date:day+'T17:00:00Z'},teaser),'');
  assert.equal(articleURL(match,day,'ro',null,{...teaser,public_languages:['ro']}),'analize/meci/9/ro.html');
});

test('member deep link opens only a verified current edition match and works without stored login intent', () => {
  const match = {...row(9,'14','B','L'),locked:false};
  const url = new URL(memberReportURL(match,day,'it'),'https://poseidonstats.com/');
  assert.equal(url.hash,'#meci-ales');
  function open(link,data) {
    const opened = [],replaced = [],dossiers = [];
    const document = {documentElement:{classList:{add(){},toggle(){}}},readyState:'loading',addEventListener(){},querySelector(sel){return sel.includes('button[data-dossier-fixture') ? {click:()=>dossiers.push(9)} : null;}};
    const window = {document,location:link,PoseidonDashboard:{revealMatch:(_,m)=>opened.push(m.fixture_id)},
      history:{replaceState:(_a,_b,href)=>replaced.push(href)}};
    class Clock extends Date { static now(){return now;} }
    runInNewContext(visitorSource,{window,URLSearchParams,Date:Clock});
    window.PoseidonVisitor.resumeBasicMatch(data);
    return {opened,replaced,dossiers};
  }
  assert.deepEqual(open(url,{matches:[match]}),{opened:[9],replaced:['/meciuri.html?lang=it'],dossiers:[9]});
  assert.deepEqual(open(url,{matches:[{...match,locked:true}]}).opened,[]);
  assert.deepEqual(open(url,null).opened,[]);
  assert.deepEqual(open(new URL(memberReportURL(match,'2026-11-28','it'),url),{matches:[match]}).opened,[]);
});
